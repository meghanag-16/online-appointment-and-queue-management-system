import { sleep } from 'k6'
import exec from 'k6/execution'
import { randomIntBetween, randomItem } from './random.js'
import { read, sessionFor, write } from './api.js'
import { DOCTORS, PATIENTS } from './config.js'

// What each kind of user does, taken from the requests the pages make. `pause` is the thinking time
// between steps; the stress test passes a function that does nothing.
const think = () => sleep(randomIntBetween(1, 3))

const patientName = () => `load.p${1 + ((exec.vu.idInTest * 37) % PATIENTS)}`
const doctorName = () => `load.d${1 + (exec.vu.idInTest % DOCTORS)}`

/** Dashboard, notifications, own appointments, doctor search and open times. */
export function patientBrowses(pause = think) {
  const me = sessionFor(patientName())
  if (!me) return pause()
  read(me, 'GET /patient/dashboard', `/patient/dashboard/${me.userId}`)
  read(me, 'GET /notifications/mine', '/notifications/mine')
  pause()
  read(me, 'GET /appointments/patient', `/appointments/patient/${me.userId}`)
  pause()
  read(me, 'GET /doctors/search', '/doctors/search?q=cardio')
  pause()
  read(me, 'GET /doctors/slots', `/doctors/LOAD-D-${randomIntBetween(1, DOCTORS)}/slots`)
  pause()
  read(me, 'GET /billing/patient', `/billing/patient/${me.userId}`)
  pause()
}

/** Books an open time and cancels it again, so long runs do not use up the slots. */
export function patientBooks(pause = think) {
  const me = sessionFor(patientName())
  if (!me) return pause()
  const doctorId = `LOAD-D-${randomIntBetween(1, DOCTORS)}`
  const slots = read(me, 'GET /doctors/slots', `/doctors/${doctorId}/slots`)
  const open = slots.status === 200 ? slots.json() : []
  if (open.length === 0) return pause()
  // Leave out the first day: patients cannot cancel shortly before the visit.
  const slot = randomItem(open.slice(Math.min(14, open.length - 1)))
  pause()
  const booked = write(
    me,
    'POST',
    'POST /appointments',
    '/appointments',
    { doctorId, slotId: slot.slotId, reasonForVisit: 'Performance test' },
    [201, 409], // 409: somebody else was faster, or this patient is busy then
  )
  pause()
  if (booked.status === 201) {
    const id = booked.json('appointmentId')
    write(me, 'PATCH', 'PATCH /appointments/cancel', `/appointments/${id}/cancel`, null, [200])
  }
  pause()
}

/** The doctor's queue page, which refreshes every 5 seconds. */
export function doctorWatchesQueue(pause = () => sleep(5)) {
  const me = sessionFor(doctorName())
  if (!me) return pause()
  read(me, 'GET /doctor/dashboard', `/doctor/dashboard/${me.userId}`)
  for (let i = 0; i < 3; i++) {
    read(me, 'GET /queue/doctor', `/queue/doctor/${me.userId}`)
    pause()
  }
}

/** Front desk: today's visits, patient search and unpaid bills. */
export function receptionWorks(pause = think) {
  const me = sessionFor('reception')
  if (!me) return pause()
  const today = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10) // hospital time (IST)
  read(me, 'GET /appointments/all?date', `/appointments/all?date=${today}`)
  pause()
  read(me, 'GET /patient/search', `/patient/search?q=patient%20${randomIntBetween(1, PATIENTS)}`)
  pause()
  read(me, 'GET /billing/all', '/billing/all?status=PENDING')
  pause()
  read(me, 'GET /appointments/all', '/appointments/all')
  pause()
}

export function adminChecks(pause = think) {
  const me = sessionFor('admin')
  if (!me) return pause()
  read(me, 'GET /admin/dashboard', '/admin/dashboard')
  pause()
  read(me, 'GET /admin/audit', '/admin/audit?limit=100')
  pause()
}

/** One step of the usual mix: mostly patients, some doctors, a few staff. */
export function mixedUser(pause) {
  const dice = Math.random()
  if (dice < 0.55) patientBrowses(pause)
  else if (dice < 0.7) patientBooks(pause)
  else if (dice < 0.92) doctorWatchesQueue(pause)
  else if (dice < 0.98) receptionWorks(pause)
  else adminChecks(pause)
}
