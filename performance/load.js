// Load test: does the app stay fast with the number of people we expect at once? (USERS, default 200)
import { LIMITS } from './lib/config.js'
import { mixedUser } from './lib/journeys.js'
import { PER_ENDPOINT, report, TREND_STATS } from './lib/report.js'

const USERS = Number(__ENV.USERS || 200)

export const options = {
  summaryTrendStats: TREND_STATS,
  scenarios: {
    hospital_day: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: __ENV.RAMP || '30s', target: USERS },
        { duration: __ENV.HOLD || '2m', target: USERS },
        { duration: '10s', target: 0 },
      ],
      gracefulRampDown: '20s',
    },
  },
  thresholds: { ...PER_ENDPOINT, ...LIMITS },
}

export default function () {
  mixedUser()
}

export const handleSummary = report('load')
