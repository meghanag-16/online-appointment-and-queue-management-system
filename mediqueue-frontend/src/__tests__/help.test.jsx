import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import fs from 'fs'
import path from 'path'

let mockUser = null
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, isAuthenticated: !!mockUser }) }))

jest.mock('../api/axiosInstance', () => ({ __esModule: true, default: { get: jest.fn() } }))

import axiosInstance from '../api/axiosInstance'
import HelpChat from '../components/help/HelpChat'
import { NO_MORE, openingQuestions, respond } from '../components/help/helpAssistant'
import { answerFor, topicsFor } from '../components/help/helpEngine'
import { dayIn, LOOKUPS } from '../components/help/helpLookups'
import { TOPICS } from '../components/help/helpTopics'

describe('help answers', () => {
  // How people really type: short, long, misspelt, without question marks.
  test.each([
    ['PATIENT', 'how to book appointment', 'book'],
    ['PATIENT', 'i want to see a doctor', 'book'],
    ['PATIENT', 'how can i book an apointment', 'book'],
    ['PATIENT', 'cancel my booking', 'change'],
    ['PATIENT', 'can i reschedule my appointment to tomorrow', 'change'],
    ['PATIENT', 'where can i see my blood test results', 'reports'],
    ['PATIENT', 'can i pay online', 'pay'],
    ['PATIENT', 'how do i pay my bills', 'pay'],
    ['PATIENT', 'what is the consultation fee', 'fees'],
    ['PATIENT', 'how long do i have to wait', 'turn'],
    ['PATIENT', 'what is my position in the queue', 'turn'],
    ['PATIENT', 'change password', 'password'],
    ['PATIENT', 'forgot password', 'forgot'],
    ['PATIENT', 'update my phone number', 'profile'],
    ['PATIENT', 'i want to complain about staff', 'complain'],
    ['PATIENT', 'which department for skin rash', 'departments'],
    ['PATIENT', 'how do i logout', 'logout'],
    ['PATIENT', 'why was i charged more', 'fees'],
    ['PATIENT', 'i missed my appointment', 'missed'],
    ['PATIENT', 'book for my mother', 'family'],
    ['PATIENT', 'how to delete my account', 'close-account'],
    ['PATIENT', 'what is mediqueue', 'what-is'],
    ['RECEPTIONIST', 'register new patient', 'desk-new-patient'],
    ['DOCTOR', 'patient did not come', 'doctor-queue'],
    ['ADMINISTRATOR', 'change doctor fee', 'admin-doctors'],
    ['VISITOR', 'sign up', 'register'],
    ['VISITOR', 'how to log in', 'login'],
    ['VISITOR', 'cannot reach the server', 'trouble'],
    ['VISITOR', 'what are your opening hours', 'contact'],
    ['DOCTOR', 'call the next patient', 'doctor-queue'],
    ['DOCTOR', 'write prescription', 'doctor-prescribe'],
    ['DOCTOR', 'patient medical history', 'doctor-history'],
    ['LAB_TECHNICIAN', 'upload report', 'lab-upload'],
    ['LAB_TECHNICIAN', 'max file size', 'lab-files'],
    ['RECEPTIONIST', 'book for a walk-in patient', 'desk-book'],
    ['RECEPTIONIST', 'mark a bill as paid', 'desk-payment'],
    ['RECEPTIONIST', 'emergency', 'desk-priority'],
    ['ADMINISTRATOR', 'create a new user', 'admin-staff'],
    ['ADMINISTRATOR', 'change slot length', 'admin-slots'],
    ['ADMINISTRATOR', 'reset password', 'admin-reset'],
    ['ADMINISTRATOR', 'add new doctor', 'admin-doctors'],
    ['ADMINISTRATOR', 'who cancelled this appointment', 'admin-audit'],
  ])('%s asking "%s" gets the "%s" answer', (role, question, topicId) => {
    expect(answerFor(question, role).topicId).toBe(topicId)
  })

  test('every suggested question leads to its own answer', () => {
    for (const role of ['VISITOR', 'PATIENT', 'DOCTOR', 'LAB_TECHNICIAN', 'RECEPTIONIST', 'ADMINISTRATOR']) {
      expect(openingQuestions(role)).toHaveLength(4)
      topicsFor(role).forEach(t => expect(answerFor(t.question, role).topicId).toBe(t.id))
    }
  })

  test('urgent messages are sent to emergency care, never to an appointment page', () => {
    for (const text of ['I have chest pain', 'he can’t breathe', 'emergency!', 'severe bleeding, book appointment']) {
      expect(answerFor(text, 'PATIENT')).toMatchObject({ urgent: true, answer: expect.stringContaining('112') })
    }
    expect(answerFor('emergency rate', 'PATIENT').topicId).toBe('fees')
  })

  test('gives no medical advice', () => {
    expect(answerFor('what tablet should i take for fever', 'PATIENT').answer).toMatch(/cannot give medical advice/)
  })

  test('greets, thanks, says what it is, and admits what it does not know', () => {
    expect(answerFor('hello', 'PATIENT').answer).toMatch(/^Hello/)
    expect(answerFor('thank you', 'PATIENT').answer).toMatch(/welcome/)
    expect(answerFor('are you a robot?', 'PATIENT').answer).toMatch(/not a person/)
    const unknown = answerFor('who won the cricket match', 'PATIENT')
    expect(unknown.answer).toMatch(/do not know/)
    expect(unknown.suggestions.length).toBeGreaterThan(0)
    expect(answerFor('???', 'PATIENT').answer).toMatch(/do not know/)
  })

  test('links only lead to pages that exist and that the role may open', () => {
    const router = fs.readFileSync(path.join(__dirname, '../routes/AppRouter.jsx'), 'utf8')
    const area = {
      PATIENT: '/patient',
      DOCTOR: '/doctor',
      LAB_TECHNICIAN: '/lab',
      RECEPTIONIST: '/receptionist',
      ADMINISTRATOR: '/admin',
    }
    const links = TOPICS.flatMap(t =>
      t.roles.flatMap(role => (answerFor(t.question, role).links || []).map(([to]) => ({ role, to }))),
    )
    const missing = links.filter(l => !router.includes(`path="${l.to}"`))
    const forbidden = links.filter(({ role, to }) =>
      role === 'VISITOR' ? !['/login', '/register'].includes(to) : to !== '/profile' && !to.startsWith(area[role]),
    )
    expect(missing).toEqual([])
    expect(forbidden).toEqual([])
  })
})

describe('answers from live data', () => {
  const patient = { userId: 'P-1', name: 'Riya Nair', role: 'PATIENT' }
  const doctors = [
    {
      userId: 'D-1',
      name: 'Dr. Arjun Mehta',
      departmentName: 'Cardiology',
      specialization: 'Cardiologist',
      consultationFee: 800,
    },
    {
      userId: 'D-2',
      name: 'Dr. Sara Khan',
      departmentName: 'Dermatology',
      specialization: 'Dermatologist',
      consultationFee: 600,
    },
  ]
  const visit = (doctorName, startTime, status = 'BOOKED') => ({ doctorName, startTime, endTime: startTime, status })
  const data = {
    '/appointments/patient/P-1': [
      visit('Dr. Later', '2099-03-02T10:00:00'),
      visit('Dr. Arjun Mehta', '2099-01-05T09:30:00'),
      visit('Dr. Past', '2020-01-05T09:30:00', 'COMPLETED'),
      visit('Dr. Gone', '2099-01-01T09:30:00', 'CANCELLED'),
    ],
    '/billing/patient/P-1': [
      { billId: 1, doctorName: 'Dr. Arjun Mehta', totalAmount: 800, paymentStatus: 'PENDING' },
      { billId: 2, doctorName: 'Dr. Sara Khan', totalAmount: 300, paymentStatus: 'FAILED' },
      { billId: 3, doctorName: 'Dr. Sara Khan', totalAmount: 900, paymentStatus: 'PAID' },
    ],
    '/doctors/search': doctors,
    '/doctors/D-1/slots': [{ startTime: '2099-01-06T11:00:00' }],
    '/settings/slots': {
      dayStart: '09:00',
      dayEnd: '17:00',
      bookingWindowDays: 7,
      workingDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
    },
    '/admin/dashboard': {
      totalDoctors: 10,
      activePatients: 5,
      activeUsers: 18,
      inactiveUsers: 2,
      todaysAppointments: 4,
      activeAppointments: 9,
      openComplaints: 3,
      unpaidBills: 6,
      unpaidAmount: 4200,
      collectedAmount: 9000,
    },
  }
  beforeEach(() => {
    axiosInstance.get.mockReset()
    axiosInstance.get.mockImplementation(url =>
      url in data ? Promise.resolve({ data: data[url] }) : Promise.reject(new Error(`unexpected ${url}`)),
    )
  })
  const first = async (text, user = patient) => (await respond(text, user))[0]

  test('finds the next appointment, ignoring past and cancelled ones, even with a typo', async () => {
    const { answer, items } = await first('when is my next apointment')
    expect(answer).toMatch(/next appointment is with Dr. Arjun Mehta on Mon, 05 Jan,? 2099/)
    expect(items).toHaveLength(1)
  })

  test('adds up what is owed', async () => {
    expect((await first('how much do i have to pay')).answer).toMatch(/2 unpaid bills, ₹1,100/)
  })

  test('answers about a doctor by name, by field, and when there is no such doctor', async () => {
    expect((await first('is dr mehta available?')).answer).toMatch(
      /Cardiology.*₹800.*next open time is Tue, 06 Jan,? 2099/,
    )
    expect((await first('i need a skin specialist')).items).toEqual([expect.stringContaining('Sara Khan')])
    expect((await first('is dr strange available')).answer).toMatch(/could not find an active doctor called "strange"/)
  })

  test('knows the working days', async () => {
    expect((await first('are you open on sunday?')).answer).toMatch(/no appointments on Sundays/)
    expect((await first('working hours')).answer).toMatch(/09:00 am to 05:00 pm/i)
  })

  test('gives administrators only the numbers they ask about', async () => {
    const admin = { userId: 'A-1', role: 'ADMINISTRATOR' }
    expect((await first('how many open complaints are there', admin)).items).toEqual([
      '3 complaints open or under review',
    ])
    expect((await first("What are today's numbers?", admin)).items).toHaveLength(7)
  })

  test('how-to questions are not mistaken for data questions', async () => {
    for (const [text, id] of [
      ['how do i cancel my appointment', 'change'],
      ['how do i pay my bill', 'pay'],
      ['where are my lab reports', 'reports'],
      ['book an appointment', 'book'],
    ]) {
      expect((await first(text)).topicId).toBe(id)
    }
    expect(axiosInstance.get).not.toHaveBeenCalled()
  })

  test('recognises everyday wording', () => {
    const lookup = (role, text) => LOOKUPS.find(l => l.roles.includes(role) && l.matches(text))?.id
    expect(lookup('PATIENT', 'do i have any appointments tomorrow')).toBe('my-next')
    expect(lookup('PATIENT', 'who is my doctor')).toBe('my-next')
    expect(lookup('PATIENT', 'my bill amount')).toBe('my-dues')
    expect(lookup('PATIENT', 'did my complaint get resolved')).toBe('my-complaints')
    expect(lookup('DOCTOR', 'my appointments today')).toBe('doctor-day')
    expect(lookup('RECEPTIONIST', 'how many cancelled today')).toBe('desk-day')
    expect(lookup('PATIENT', 'book for my mother')).toBeUndefined()
    expect(answerFor('is parking available', 'PATIENT').topicId).toBeUndefined()
  })

  test('visitors are asked to sign in, and nothing is fetched', async () => {
    expect((await first('when is my next appointment', null)).answer).toMatch(/once you are signed in/)
    expect(axiosInstance.get).not.toHaveBeenCalled()
  })

  test('says so when the server cannot be reached', async () => {
    axiosInstance.get.mockRejectedValue(new Error('down'))
    expect((await first('how much do i owe')).answer).toMatch(/could not look that up/)
  })

  test('every example is recognised by its own lookup, for every role', () => {
    const wrong = LOOKUPS.flatMap(l =>
      l.roles
        .map(role => LOOKUPS.find(x => x.roles.includes(role) && x.matches(l.example.toLowerCase().replace(/'/g, ''))))
        .filter(hit => hit !== l)
        .map(() => l.id),
    )
    expect(wrong).toEqual([])
  })

  test('understands days', () => {
    const monday = new Date(2026, 11, 28)
    expect(dayIn('tomorrow', monday)).toBe('2026-12-29')
    expect(dayIn('on friday', monday)).toBe('2027-01-01')
    expect(dayIn('any time', monday)).toBe('')
  })
})

describe('the conversation goes on', () => {
  const patient = { userId: 'P-1', name: 'Riya Nair', role: 'PATIENT' }

  test('an answered question is followed by "anything else?" with new options', async () => {
    const replies = await respond('how do i pay my bill', patient)
    expect(replies).toHaveLength(2)
    expect(replies[1].answer).toMatch(/anything else/)
    expect(replies[1].suggestions).toContain(NO_MORE)
    expect(replies[1].suggestions).not.toContain('How do I pay my bill?')
  })

  test.each(['No, thank you', 'no', 'nothing else', "that's all, thanks", 'bye'])(
    '"%s" ends with a thank you',
    async text => {
      expect(await respond(text, patient)).toEqual([
        expect.objectContaining({ answer: expect.stringMatching(/^Thank you for using MediQueue, Riya Nair!/) }),
      ])
    },
  )

  test('people are offered questions about their own work first', async () => {
    expect(openingQuestions('ADMINISTRATOR')).toContain('How do I add a staff member?')
    const [, next] = await respond('How do I change working hours and slots?', { userId: 'A', role: 'ADMINISTRATOR' })
    expect(next.suggestions).toContain('How do I add a staff member?')
    expect(next.suggestions).not.toContain('The page is not loading')
  })

  test('"yes" and "thank you" keep it open; an emergency gets no small talk', async () => {
    expect((await respond('yes', patient))[0].answer).toMatch(/What would you like to know/)
    expect((await respond('thank you', patient))[1].answer).toMatch(/anything else/)
    expect(await respond('no, he is unconscious', patient)).toEqual([expect.objectContaining({ urgent: true })])
    expect((await respond('no slots available', patient))[0].topicId).toBe('slots')
  })
})

describe('help chat', () => {
  const open = () => {
    render(
      <MemoryRouter>
        <HelpChat />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByTestId('help-toggle'))
  }

  test('greets a signed-in person by name and answers a typed question with a link', async () => {
    mockUser = { userId: 'P-1', name: 'Riya Nair', role: 'PATIENT' }
    open()
    expect(screen.getByText(/, Riya Nair! Welcome to MediQueue/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Your question'), { target: { value: 'where are my bills' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByRole('link', { name: 'Billing' })).toHaveAttribute('href', '/patient/billing')
    expect(screen.getByLabelText('Your question')).toHaveValue('')
  })

  test('after an answer, "No, thank you" says goodbye', async () => {
    mockUser = { userId: 'P-1', name: 'Riya Nair', role: 'PATIENT' }
    open()
    fireEvent.click(screen.getByRole('button', { name: 'How do I book an appointment?' }))
    fireEvent.click(await screen.findByRole('button', { name: NO_MORE }))
    expect(await screen.findByText(/Thank you for using MediQueue, Riya Nair/)).toBeInTheDocument()
  })

  test('visitors get suggestions, and Escape closes it and returns focus to the button', async () => {
    mockUser = null
    open()
    fireEvent.click(screen.getByRole('button', { name: 'How do I create an account?' }))
    expect(await screen.findByRole('link', { name: 'Register' })).toHaveAttribute('href', '/register')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('help-panel')).not.toBeInTheDocument()
    expect(screen.getByTestId('help-toggle')).toHaveFocus()
  })
})
