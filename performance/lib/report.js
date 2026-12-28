/** Prints a short table and saves the full numbers to results/<test>.json. */
export function report(test) {
  return data => {
    const m = data.metrics
    const ms = v => (v === undefined ? '-' : `${v.toFixed(0)} ms`).padStart(10)
    const lines = ['', `=== ${test} ===`]
    const d = m.http_req_duration?.values || {}
    lines.push(
      `requests: ${m.http_reqs?.values.count ?? 0} (${(m.http_reqs?.values.rate ?? 0).toFixed(1)}/s)`,
      `errors:   ${((m.http_req_failed?.values.rate ?? 0) * 100).toFixed(2)} %`,
      `response: median ${ms(d.med)}  95% ${ms(d['p(95)'])}  99% ${ms(d['p(99)'])}  max ${ms(d.max)}`,
      '',
    )
    const byName = Object.entries(m).filter(([k]) => k.startsWith('http_req_duration{name:'))
    byName
      .sort((a, b) => (b[1].values['p(95)'] ?? 0) - (a[1].values['p(95)'] ?? 0))
      .forEach(([k, v]) => {
        if (v.values.max) lines.push(`${k.slice(23, -1).padEnd(34)} 95% ${ms(v.values['p(95)'])}  max ${ms(v.values.max)}`)
      })
    lines.push('')
    let failed = 0
    for (const [metric, value] of Object.entries(m)) {
      for (const [rule, result] of Object.entries(value.thresholds || {})) {
        if (rule === 'max>=0') continue // only there to list the endpoint
        if (!result.ok) failed++
        lines.push(`${result.ok ? 'PASS' : 'FAIL'}  ${metric}  ${rule}`)
      }
    }
    lines.push(failed ? `\n${failed} limit(s) missed` : '\nAll limits met', '')
    return { stdout: lines.join('\n'), [`results/${test}.json`]: JSON.stringify(data, null, 2) }
  }
}

const ENDPOINTS = [
  'POST /auth/login',
  'GET /patient/dashboard',
  'GET /notifications/mine',
  'GET /appointments/patient',
  'GET /doctors/search',
  'GET /doctors/slots',
  'GET /billing/patient',
  'POST /appointments',
  'PATCH /appointments/cancel',
  'GET /doctor/dashboard',
  'GET /queue/doctor',
  'GET /appointments/all?date',
  'GET /patient/search',
  'GET /billing/all',
  'GET /appointments/all',
  'GET /admin/dashboard',
  'GET /admin/audit',
]

/** k6 reports a tag separately only when a threshold names it; this rule always passes. */
export const PER_ENDPOINT = Object.fromEntries(
  ENDPOINTS.map(name => [`http_req_duration{name:${name}}`, ['max>=0']]),
)
export const TREND_STATS = ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)']
