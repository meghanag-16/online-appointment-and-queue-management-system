import http from 'k6/http'
import { check } from 'k6'
import { API, ADMIN_PASSWORD, PASSWORD } from './config.js'

const JSON_HEADERS = { 'Content-Type': 'application/json' }

function params(session, name, kind, expected) {
  const headers = session ? { ...JSON_HEADERS, Authorization: `Bearer ${session.token}` } : JSON_HEADERS
  return { headers, tags: { name, kind }, responseCallback: http.expectedStatuses(...expected) }
}

/** `name` groups URLs that differ only by an ID into one line of the report. */
export function read(session, name, path) {
  const res = http.get(`${API}${path}`, params(session, name, 'read', [200]))
  check(res, { 'read answers 200': r => r.status === 200 })
  return res
}

/** `expected` lists every status that is a correct answer, e.g. 409 when somebody else took the slot. */
export function write(session, method, name, path, body, expected) {
  const res = http.request(
    method,
    `${API}${path}`,
    body ? JSON.stringify(body) : null,
    params(session, name, 'write', expected),
  )
  check(res, { 'write gives an expected answer': r => expected.includes(r.status) })
  return res
}

export function login(username) {
  const password = username === 'admin' ? ADMIN_PASSWORD : PASSWORD
  const res = http.post(
    `${API}/auth/login`,
    JSON.stringify({ username, password }),
    params(null, 'POST /auth/login', 'login', [200]),
  )
  check(res, { 'login answers 200': r => r.status === 200 })
  return res.status === 200 ? { token: res.json('token'), userId: res.json('userId') } : null
}

const sessions = {}

/** Signs in once per virtual user and account, as a browser does, then reuses the token. */
export function sessionFor(username) {
  if (!sessions[username]) sessions[username] = login(username)
  return sessions[username]
}
