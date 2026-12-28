/** The AI fallback of the help assistant. No real AI service is called. */
jest.mock('../api/axiosInstance', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))

import fs from 'fs'
import path from 'path'
import axiosInstance from '../api/axiosInstance'
import { OFF_TOPIC, respond } from '../components/help/helpAssistant'
import { answerFor } from '../components/help/helpEngine'
import { TOPICS } from '../components/help/helpTopics'

const { post } = axiosInstance
const patient = { userId: 'P1', name: 'Asha Secretname', role: 'PATIENT' }
const UNKNOWN = 'is there wheelchair parking'

beforeEach(() => post.mockReset())

describe('questions about the platform as a whole', () => {
  test.each(['PATIENT', 'VISITOR', 'DOCTOR', 'LAB_TECHNICIAN', 'RECEPTIONIST', 'ADMINISTRATOR'])(
    'are answered for a %s without AI',
    role => {
      for (const q of [
        'what can i do with this platform?',
        'what can i do here',
        'what can i do',
        'what is this app',
        'what does this website do',
        'how does this work',
        'how do i use this system',
      ]) {
        expect([q, answerFor(q, role).topicId]).toEqual([q, expect.stringMatching(/^what-is/)])
      }
    },
  )
  test('do not swallow more specific questions', () => {
    expect(answerFor('what can i do if i miss my appointment', 'PATIENT').topicId).toBe('missed')
    expect(answerFor('how does the refund work', 'PATIENT').topicId).toBe('refund')
  })
})

describe('when the AI is asked', () => {
  test('only for what the built-in help cannot answer, and never with the name', async () => {
    post.mockResolvedValue({ data: { answer: 'Please ask the front desk.', offTopic: false } })
    await respond('how do i pay my bill', patient)
    await respond('i have chest pain', patient)
    await respond('what medicine for fever', patient)
    expect(post).not.toHaveBeenCalled()

    const history = [{ question: 'a', answer: 'b' }]
    const [answer, next] = await respond(UNKNOWN, patient, [], history)
    expect(answer).toEqual({ answer: 'Please ask the front desk.', ai: true })
    expect(next.answer).toMatch(/anything else/)
    expect(post.mock.calls[0].slice(0, 2)).toEqual(['/assistant/ask', { question: UNKNOWN, history }])
  })

  test('questions about other things are declined with MediQueue suggestions', async () => {
    post.mockResolvedValue({ data: { answer: null, offTopic: true } })
    const [answer] = await respond('who won the world cup', patient)
    expect(answer.answer).toBe(OFF_TOPIC)
    expect(answer.suggestions.length).toBeGreaterThan(0)
  })

  test('the built-in reply is used when the AI fails or is off', async () => {
    post.mockRejectedValueOnce(new Error('429')).mockResolvedValueOnce({ status: 204, data: '' })
    expect((await respond(UNKNOWN, patient))[0].answer).toMatch(/Sorry/)
    expect((await respond(UNKNOWN, patient))[0].answer).toMatch(/Sorry/)
  })
})

test('the backend has the same help text (after a change: npm run export-help)', () => {
  const file = path.resolve(__dirname, '../../../mediqueue-backend/src/main/resources/assistant-help.json')
  const help = TOPICS.map(t => ({
    roles: t.roles,
    text: [`Q: ${t.question}`, `A: ${t.answer}`, ...(t.steps || []).map((s, i) => `${i + 1}. ${s}`)].join('\n'),
  }))
  if (process.env.npm_lifecycle_event === 'export-help') {
    fs.writeFileSync(file, `${JSON.stringify(help, null, 2)}\n`)
  }
  expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toEqual(help)
})
