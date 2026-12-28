export const BASE_URL = (__ENV.BASE_URL || 'http://localhost:8080').replace(/\/+$/, '')
export const API = `${BASE_URL}/api/v1`

// Demo passwords; must match APP_SEED_DEFAULT_PASSWORD / APP_SEED_ADMIN_PASSWORD of the target.
export const PASSWORD = __ENV.PASSWORD || 'Welcome@123'
export const ADMIN_PASSWORD = __ENV.ADMIN_PASSWORD || 'Admin@123'

export const PATIENTS = 5000
export const DOCTORS = 100

// These tests create bookings and can overload a server, so they refuse to run anywhere but this
// computer unless that is asked for on purpose. Never point them at the live site.
const local = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|host\.docker\.internal)(:\d+)?$/.test(BASE_URL)
if (!local && __ENV.ALLOW_REMOTE !== 'true') {
  throw new Error(`${BASE_URL} is not this computer. Set ALLOW_REMOTE=true only for a test server you own.`)
}

/** Response-time and error limits (95% of requests, ms) shared by the load and performance tests. */
export const LIMITS = {
  checks: ['rate>0.99'],
  http_req_failed: ['rate<0.01'],
  'http_req_duration{kind:read}': ['p(95)<500', 'p(99)<1000'],
  'http_req_duration{kind:write}': ['p(95)<1000'],
  'http_req_duration{kind:login}': ['p(95)<1500'],
}
