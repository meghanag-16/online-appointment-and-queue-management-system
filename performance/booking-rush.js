// Booking rush: many patients go for the same doctor at the same moment, half of them for the very same
// slot. Checks correctness under load: every slot is sold once, the
// queue keeps one place per patient, and nobody gets a server error.
import { check } from 'k6'
import { Counter } from 'k6/metrics'
import { login, read, write } from './lib/api.js'
import { randomIntBetween } from './lib/random.js'
import { report, TREND_STATS } from './lib/report.js'

const RUSH = Number(__ENV.RUSH || 100)
const soldTwice = new Counter('slots_sold_twice')

export const options = {
  summaryTrendStats: TREND_STATS,
  setupTimeout: '2m',
  scenarios: { rush: { executor: 'per-vu-iterations', vus: RUSH, iterations: 1, maxDuration: '1m' } },
  thresholds: {
    checks: ['rate==1'],
    slots_sold_twice: ['count<1'],
    'http_req_duration{kind:write}': ['p(95)<5000'],
  },
}

export function setup() {
  const patients = []
  const first = randomIntBetween(1, 4000)
  for (let i = 0; i < RUSH; i++) patients.push(login(`load.p${first + i}`))
  const doctorId = `LOAD-D-${randomIntBetween(1, 100)}`
  const slots = read(patients[0], 'GET /doctors/slots', `/doctors/${doctorId}/slots`).json()
  // all on one day, so every booking also changes the same queue
  const day = slots[slots.length - 1].startTime.slice(0, 10)
  return { patients, doctorId, day, slots: slots.filter(s => s.startTime.startsWith(day)).map(s => s.slotId) }
}

export default function ({ patients, doctorId, slots }) {
  const me = patients[__VU - 1]
  const slotId = __VU % 2 ? slots[0] : slots[__VU % slots.length]
  write(me, 'POST', 'POST /appointments', '/appointments', { doctorId, slotId }, [201, 409])
}

export function teardown({ patients, doctorId, day, slots }) {
  // The queue of that day must be numbered 1, 2, 3 ... with nobody sharing or missing a place.
  const desk = login('reception')
  const queue = read(desk, 'GET /queue/doctor', `/queue/doctor/${doctorId}?date=${day}`).json()
  const places = queue.map(e => e.queuePosition).sort((a, b) => a - b)
  check(places, { 'queue places are 1, 2, 3 ...': p => p.length > 0 && p.every((n, i) => n === i + 1) })

  const sold = {}
  for (const p of patients) {
    const mine = read(p, 'GET /appointments/patient', `/appointments/patient/${p.userId}`).json()
    for (const a of mine) {
      if (a.doctorId !== doctorId || a.status !== 'BOOKED' || !slots.includes(a.slotId)) continue
      if (sold[a.slotId]) soldTwice.add(1)
      sold[a.slotId] = true
      write(p, 'PATCH', 'PATCH /appointments/cancel', `/appointments/${a.appointmentId}/cancel`, null, [200])
    }
  }
  check(sold, { 'the contested slot was sold': d => d[slots[0]] === true })
}

export const handleSummary = report('booking-rush')
