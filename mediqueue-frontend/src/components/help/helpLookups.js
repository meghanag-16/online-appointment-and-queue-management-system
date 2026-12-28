import axiosInstance from '../../api/axiosInstance'
import { ENDPOINTS } from '../../api/endpoints'
import { datePart, formatDayLabel, formatSlot, formatTime, toLocalDateString } from '../../utils/dates'
import { drName, formatCurrency, formatDate, formatEnum } from '../../utils/formatters'

/**
 * Questions answered from live data, such as "when is my next appointment?". Each lookup has:
 *   roles     who may ask; the API checks again and only returns what that person may see
 *   example   offered as a suggestion
 *   personal  visitors who ask it are invited to sign in
 *   matches   does this lookup fit the question?
 *   run       fetches and answers; null means "not my question after all"
 * They only read. Nothing is booked, cancelled or paid from the chat.
 */

const get = async url => (await axiosInstance.get(url)).data
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** "How do I ..." asks for instructions, not for data. */
const INSTRUCTIONS = /\bhow (do|to|can|should|does)\b|\bwhere\b|\bwhy\b/
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

/** The day named in the question as YYYY-MM-DD (the next such weekday), or ''. */
export function dayIn(text, now = new Date()) {
  const inDays = n => toLocalDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n))
  if (/\bday after tomorrow\b/.test(text)) return inDays(2)
  if (/\btomorrow\b/.test(text)) return inDays(1)
  if (/\b(today|tonight|right now)\b/.test(text)) return inDays(0)
  const day = DAYS.findIndex(d => new RegExp(`\\b${d}s?\\b`).test(text))
  return day < 0 ? '' : inDays((day - now.getDay() + 7) % 7)
}

/** "today", "tomorrow" or "on Thu, 12 Nov" */
function onDay(date) {
  const label = formatDayLabel(date)
  return /^To/.test(label) ? label.toLowerCase() : `on ${label}`
}

// ── patients ────────────────────────────────────────────────────────────────

async function nextAppointment(user, text) {
  const day = dayIn(text)
  const upcoming = (await get(ENDPOINTS.APPOINTMENTS_BY_PATIENT(user.userId)))
    .filter(a => ['BOOKED', 'CONFIRMED', 'IN_PROGRESS'].includes(a.status) && new Date(a.endTime) > new Date())
    .filter(a => !day || datePart(a.startTime) === day)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
  if (!upcoming.length) {
    return {
      answer: `You have no upcoming appointments${day ? ` ${onDay(day)}` : ''}.`,
      links: [['/patient/book', 'Book Slot']],
    }
  }
  const [next, ...later] = upcoming
  return {
    answer: `Your ${day ? '' : 'next '}appointment is with ${drName(next.doctorName)}${next.departmentName ? ` (${next.departmentName})` : ''} on ${formatSlot(next.startTime)}. Status: ${formatEnum(next.status)}.${later.length ? ' After that:' : ''}`,
    items: later.slice(0, 3).map(a => `${drName(a.doctorName)}, ${formatSlot(a.startTime)}`),
    links: [['/patient/appointments', 'My Appointments']],
  }
}

async function amountDue(user) {
  const due = (await get(ENDPOINTS.BILL_BY_PATIENT(user.userId))).filter(b =>
    ['PENDING', 'FAILED'].includes(b.paymentStatus),
  )
  const links = [['/patient/billing', 'Billing']]
  if (!due.length) return { answer: 'You have nothing to pay at the moment.', links }
  const total = due.reduce((sum, b) => sum + Number(b.totalAmount), 0)
  return {
    answer: `You have ${plural(due.length, 'unpaid bill')}, ${formatCurrency(total)} in total. Please pay at the front desk.`,
    items: due.slice(0, 4).map(b => `Bill #${b.billId}, ${drName(b.doctorName)}: ${formatCurrency(b.totalAmount)}`),
    links,
  }
}

async function labReports(user) {
  const reports = (await get(ENDPOINTS.LAB_BY_PATIENT(user.userId))).sort((a, b) =>
    String(b.uploadTime).localeCompare(String(a.uploadTime)),
  )
  const links = [['/patient/reports', 'Lab Reports']]
  if (!reports.length) return { answer: 'No lab reports yet. You get a notification when one is ready.', links }
  return {
    answer: `You have ${plural(reports.length, 'lab report')} ready. ${reports.length > 1 ? 'The latest:' : ''}`.trim(),
    items: reports.slice(0, 3).map(r => `${r.reportType}, ${formatDate(r.uploadTime)}`),
    links,
  }
}

async function latestPrescription(user) {
  const [latest] = (await get(ENDPOINTS.PRESCRIPTIONS_BY_PATIENT(user.userId))).sort((a, b) =>
    String(b.issuedAt).localeCompare(String(a.issuedAt)),
  )
  const links = [['/patient/prescriptions', 'Prescriptions']]
  if (!latest) return { answer: 'You have no prescriptions yet.', links }
  return {
    answer: `Your latest prescription is from ${drName(latest.doctorName)}, ${formatDate(latest.issuedAt)}. Ask your doctor before changing how you take it.`,
    items: [
      latest.medicationList && `Medications: ${latest.medicationList}`,
      latest.advice && `Advice: ${latest.advice}`,
      latest.followUpDate && `Follow-up: ${formatDate(latest.followUpDate)}`,
    ].filter(Boolean),
    links,
  }
}

async function complaintStatus() {
  const complaints = await get(ENDPOINTS.COMPLAINTS_MINE)
  return {
    answer: complaints.length ? 'Here is where your complaints stand:' : 'You have not raised any complaints.',
    items: complaints.slice(0, 4).map(c => `${c.issueType || 'Complaint'}: ${formatEnum(c.status)}`),
    links: [['/patient/complaints', 'Complaints']],
  }
}

// ── doctors and opening hours ───────────────────────────────────────────────

const FIELDS = [
  [/\b(heart|cardi\w*)\b/, /cardi/i],
  [/\b(bones?|joints?|knee|spine|fractures?|ortho\w*)\b/, /ortho/i],
  [/\b(child|children|childrens|kids?|baby|infant|pa?ediatric\w*)\b/, /pa?ediatric/i],
  [/\b(skin|hair|nails?|rash|acne|derma\w*)\b/, /derma/i],
  [/\b(general (medicine|physician|doctor))\b/, /general/i],
]
const BOOK_PAGE = {
  PATIENT: ['/patient/book', 'Book Slot'],
  RECEPTIONIST: ['/receptionist/appointments', 'Appointments'],
}

/** The doctors a question names, by first or last name. */
function named(doctors, words) {
  return doctors.filter(d =>
    d.name
      .toLowerCase()
      .split(/[^\p{L}]+/u)
      .some(part => part.length > 2 && words.includes(part)),
  )
}

async function doctorInfo(user, text) {
  const all = await get(ENDPOINTS.DOCTORS_SEARCH())
  const words = text.split(/[^\p{L}]+/u)
  const day = dayIn(text)
  const links = BOOK_PAGE[user.role] ? [BOOK_PAGE[user.role]] : undefined

  const people = named(all, words)
  if (people.length === 1) {
    const [d] = people
    const slots = await get(ENDPOINTS.DOCTOR_SLOTS(d.userId, day))
    const about = `${drName(d.name)} is in ${d.departmentName || d.specialization}. The consultation fee is ${formatCurrency(d.consultationFee)}.`
    if (!slots.length)
      return { answer: `${about} There are no open times ${day ? onDay(day) : 'at the moment'}.`, links }
    if (!day) return { answer: `${about} The next open time is ${formatSlot(slots[0].startTime)}.`, links }
    const shown = slots.slice(0, 6).map(s => formatTime(s.startTime))
    const more = slots.length - shown.length
    return {
      answer: `${about} Open times ${onDay(day)}: ${shown.join(', ')}${more > 0 ? ` and ${more} more` : ''}.`,
      links,
    }
  }

  const field = FIELDS.find(([asked]) => asked.test(text))?.[1]
  const inField = d =>
    field
      ? field.test(`${d.departmentName} ${d.specialization}`)
      : d.departmentName && text.includes(d.departmentName.toLowerCase())
  const wanted = people.length ? people : all.filter(inField)
  const unknown = /\bdr\.? +(\p{L}{3,})/u.exec(text)?.[1]
  if (unknown && !wanted.length) return { answer: `I could not find an active doctor called "${unknown}".`, links }
  const wantsList = /\b(available|availability|free|list|show|all|names?|which doctors|who are)\b/.test(text)
  if (!wanted.length && !field && !wantsList) return null

  const pool = wanted.length || field ? wanted : all
  const open = day ? new Set((await get(ENDPOINTS.DOCTORS_SEARCH('', '', day))).map(d => d.userId)) : null
  const found = open ? pool.filter(d => open.has(d.userId)) : pool
  const when = day ? ` with open times ${onDay(day)}` : ''
  if (!found.length) return { answer: `I found no matching doctors${when}.`, links }
  return {
    answer: `I found ${plural(found.length, 'doctor')}${when}${found.length > 5 ? '. Here are five' : ''}:`,
    items: found
      .slice(0, 5)
      .map(d => `${drName(d.name)}, ${d.departmentName || d.specialization}, ${formatCurrency(d.consultationFee)}`),
    links,
  }
}

async function openingHours(_user, text) {
  const s = await get(ENDPOINTS.SLOT_SETTINGS)
  const time = t => formatTime(`2000-01-01T${t}`)
  const working = DAYS.map(d => d.toUpperCase()).filter(d => s.workingDays.includes(d))
  const hours = `${time(s.dayStart)} to ${time(s.dayEnd)}${s.breakStart ? `, with a break from ${time(s.breakStart)} to ${time(s.breakEnd)}` : ''}`
  const rules = `You can book up to ${plural(s.bookingWindowDays, 'day')} ahead.`
  const day = dayIn(text)
  if (day) {
    const [y, m, d] = day.split('-').map(Number)
    const name = DAYS[new Date(y, m - 1, d).getDay()].toUpperCase()
    return {
      answer: working.includes(name)
        ? `Yes, ${formatEnum(name)} is a working day. Appointments run from ${hours}.`
        : `No, there are no appointments on ${formatEnum(name)}s.`,
    }
  }
  return { answer: `Appointments run from ${hours}, on ${working.map(formatEnum).join(', ')}. ${rules}` }
}

// ── staff ───────────────────────────────────────────────────────────────────

async function doctorDay(user) {
  const queue = await get(ENDPOINTS.QUEUE(user.userId))
  const waiting = queue.filter(e => e.visitStatus === 'WAITING').sort((a, b) => a.queuePosition - b.queuePosition)
  const current = queue.find(e => ['CALLED', 'IN_CONSULTATION'].includes(e.visitStatus))
  const links = [['/doctor/queue', 'Queue']]
  if (!queue.length) return { answer: 'You have no patients in your queue today.', links }
  return {
    answer: `Today you have ${plural(queue.length, 'patient')}: ${waiting.length} waiting, ${queue.filter(e => e.visitStatus === 'FINISHED').length} finished.`,
    items: [
      current && `Now: ${current.patientName}`,
      waiting[0] && `Next: ${waiting[0].patientName}, ${formatTime(waiting[0].slotStart)}`,
    ].filter(Boolean),
    links,
  }
}

async function deskDay() {
  const s = await get(ENDPOINTS.APPOINTMENTS_STATS)
  return {
    answer: `Today there are ${plural(s.todayTotal, 'appointment')}: ${s.todayBooked} booked, ${s.todayCompleted} completed and ${s.todayCancelled} cancelled.`,
    links: [['/receptionist/appointments', 'Appointments']],
  }
}

async function hospitalNumbers(_user, text) {
  const s = await get(ENDPOINTS.ADMIN_DASHBOARD)
  const facts = [
    [
      /appointment|visit|booking/,
      `${plural(s.todaysAppointments, 'appointment')} today, ${s.activeAppointments} upcoming`,
    ],
    [/complaint/, `${plural(s.openComplaints, 'complaint')} open or under review`],
    [/bill|unpaid|owed|outstanding|due/, `${plural(s.unpaidBills, 'unpaid bill')}, ${formatCurrency(s.unpaidAmount)}`],
    [/collected|revenue|income|earn|money/, `${formatCurrency(s.collectedAmount)} collected`],
    [/doctor/, `${plural(s.totalDoctors, 'active doctor')}`],
    [/patient/, `${plural(s.activePatients, 'active patient')}`],
    [/user|account|staff/, `${plural(s.activeUsers, 'active user')}, ${s.inactiveUsers} suspended or deactivated`],
  ]
  const asked = facts.filter(([topic]) => topic.test(text))
  return {
    answer: 'Here are the current numbers:',
    items: (asked.length ? asked : facts).map(([, fact]) => fact),
    links: [['/admin/dashboard', 'Dashboard']],
  }
}

async function unreadNotifications() {
  const inbox = await get(ENDPOINTS.NOTIFICATIONS_MINE(20))
  const unread = inbox.items.filter(n => !n.read)
  return {
    answer: inbox.unreadCount
      ? `You have ${plural(inbox.unreadCount, 'unread notification')}. Press the bell at the top to read them all.`
      : 'You have no unread notifications.',
    items: unread.slice(0, 3).map(n => n.message),
  }
}

// ── which question is it? ───────────────────────────────────────────────────

const CHANGES =
  /\b(cancel(ling|ing)?|reschedul\w*|move|change|edit|update|add|create|delete|remove|set|raise|record|send|upload|reset)\b/
const ask = (pattern, except) => t => pattern.test(t) && !INSTRUCTIONS.test(t) && !CHANGES.test(t) && !except?.test(t)

export const LOOKUPS = [
  {
    id: 'my-next',
    roles: ['PATIENT'],
    personal: true,
    example: 'When is my next appointment?',
    matches: ask(
      /\b(when|what time|next|upcoming|do i have|have i|any|today|tomorrow|show|list|check|details|status|my)\b.*\b(appointments?|visits?|bookings?)\b|\bwho is my (dr|doctor)\b/,
      /\b(book|with|miss\w*|late|bring|cost|fees?|charg\w*|refund|available|free|pay|bills?|prepare|need|complain\w*|for my)\b/,
    ),
    run: nextAppointment,
  },
  {
    id: 'my-dues',
    roles: ['PATIENT'],
    personal: true,
    example: 'How much do I owe?',
    matches: ask(
      /\b(how much|total|amount)\b.*\b(owe|due|pay|bills?|pending)\b|\b(do i|have i|any|show|check|what)\b.*\b(owe|dues?|unpaid|pending|outstanding|my bills?)\b|\bmy (bills?|dues?)( amount| total)?$/,
      /\b(refund|visit cost|consultation|dr|doctors?|online)\b/,
    ),
    run: amountDue,
  },
  {
    id: 'my-reports',
    roles: ['PATIENT'],
    personal: true,
    example: 'Are my lab reports ready?',
    matches: ask(
      /\b(is|are|has|have|do|any|new|latest|show|check|ready)\b.*\b(reports?|results?)\b/,
      /\b(download|problem)\b/,
    ),
    run: labReports,
  },
  {
    id: 'my-prescription',
    roles: ['PATIENT'],
    personal: true,
    example: 'What is my latest prescription?',
    matches: ask(
      /\b(latest|last|what|which|show|current|recent)\b.*\b(prescriptions?|medicines?|medications?|tablets?|prescribed?)\b/,
      /\b(should|can i|for)\b/,
    ),
    run: latestPrescription,
  },
  {
    id: 'my-complaints',
    roles: ['PATIENT'],
    personal: true,
    example: 'What is the status of my complaint?',
    matches: ask(
      /\b(status|resolved|progress|happen\w*|reply|any)\b.*\bcomplaints?\b|\bcomplaints?\b.*\b(status|resolved|progress|reply)\b|^my complaints?$/,
    ),
    run: complaintStatus,
  },
  {
    id: 'hospital-numbers',
    roles: ['ADMINISTRATOR'],
    example: "What are today's numbers?",
    matches: ask(
      /\b(how many|how much|number of|numbers|total|count|summary|overview|statistics|stats)\b|\b(any|today\w*|open|unpaid|show)\b.*\b(appointments?|complaints?|bills?)\b/,
      /\b(cost|fees?|charg\w*|available|file|how much does)\b/,
    ),
    run: hospitalNumbers,
  },
  {
    id: 'doctor-day',
    roles: ['DOCTOR'],
    example: 'Who is my next patient?',
    matches: ask(
      /\b(patients?|appointments?|visits?)\b.*\btoday\b|\b(who|how many|any|today\w*|next|waiting|left|remaining|show)\b.*\b(patients?|appointments?|queue|visits?|next)\b/,
      /\b(history|records?|absent|did not|call|prescri\w*)\b/,
    ),
    run: doctorDay,
  },
  {
    id: 'desk-day',
    roles: ['RECEPTIONIST'],
    example: 'How many appointments are there today?',
    matches: ask(
      /\b(how many|number of|total|count|today\w*)\b.*\b(appointments?|bookings?|patients?|visits?|completed|cancelled)\b|\bhow many\b/,
      /\b(book|doctors?|dr)\b/,
    ),
    run: deskDay,
  },
  {
    id: 'hours',
    roles: ['PATIENT', 'DOCTOR', 'LAB_TECHNICIAN', 'RECEPTIONIST', 'ADMINISTRATOR'],
    example: 'What are the working hours?',
    matches: ask(
      /\b(working|opening|open|hospital|clinic|visiting|consult\w*|appointment) (hours?|days?|timings?)\b|\btimings?\b|\b(open|closed|close|working)\b.*\b(today|tomorrow|\w+days?)\b|\bwhen\b.*\b(open|close)\b|\bbreak time\b/,
      /\b(dr|doctors?|complaints?|bills?|accounts?)\b/,
    ),
    run: openingHours,
  },
  {
    id: 'doctors',
    roles: ['PATIENT', 'RECEPTIONIST', 'ADMINISTRATOR'],
    example: 'Which doctors are available tomorrow?',
    matches: t =>
      /\b(dr|doctors?|specialists?|\w+ologists?|pa?ediatricians?|surgeons?|physicians?|department)\b/.test(t) &&
      !/\bhow (do|to|can)\b.*\b(add|find|edit|onboard)\b|\bwhere\b|\bwhy\b/.test(t) &&
      !CHANGES.test(t),
    run: doctorInfo,
  },
  {
    id: 'unread',
    roles: ['PATIENT', 'DOCTOR', 'LAB_TECHNICIAN', 'RECEPTIONIST', 'ADMINISTRATOR'],
    example: 'Do I have new notifications?',
    matches: ask(/\b(unread|new|any|latest|show|check)\b.*\b(notifications?|messages?|alerts?)\b/),
    run: unreadNotifications,
  },
]
