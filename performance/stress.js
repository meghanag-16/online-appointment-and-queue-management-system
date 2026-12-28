// Stress test: where is the limit, and does the app survive going past it? Requests arrive at a rising
// rate whether or not the server keeps up, then the rate drops so recovery can be seen.
import exec from 'k6/execution'
import { mixedUser } from './lib/journeys.js'
import { PER_ENDPOINT, report, TREND_STATS } from './lib/report.js'

const PEAK = Number(__ENV.PEAK || 100) // user visits started per second; one visit is about 5 requests
const STEP = __ENV.STEP || '30s'

export const options = {
  summaryTrendStats: TREND_STATS,
  scenarios: {
    rising: {
      executor: 'ramping-arrival-rate',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 100,
      maxVUs: Number(__ENV.MAX_USERS || 1000),
      stages: [
        { duration: STEP, target: Math.ceil(PEAK * 0.25) },
        { duration: STEP, target: Math.ceil(PEAK * 0.5) },
        { duration: STEP, target: PEAK },
        { duration: STEP, target: PEAK },
        { duration: '10s', target: 1 },
        { duration: '20s', target: 1 },
      ],
      gracefulStop: '30s',
    },
  },
  thresholds: {
    ...PER_ENDPOINT,
    // Being slow past the limit is fine. Failing, or turning visits away, is not.
    http_req_failed: ['rate<0.05'],
    checks: ['rate>0.95'],
    dropped_iterations: ['count<1'],
  },
}

export default function () {
  exec.vu.tags.phase = 'stress'
  mixedUser(() => {})
}

export const handleSummary = report('stress')
