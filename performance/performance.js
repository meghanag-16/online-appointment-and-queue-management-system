// Performance test: how fast is each endpoint when the server is not busy? (5 users, 1 minute)
import { sleep } from 'k6'
import { LIMITS } from './lib/config.js'
import { adminChecks, doctorWatchesQueue, patientBooks, patientBrowses, receptionWorks } from './lib/journeys.js'
import { PER_ENDPOINT, report, TREND_STATS } from './lib/report.js'

export const options = {
  summaryTrendStats: TREND_STATS,
  scenarios: { every_page: { executor: 'constant-vus', vus: 5, duration: __ENV.DURATION || '1m' } },
  thresholds: { ...PER_ENDPOINT, ...LIMITS, 'http_req_duration{kind:read}': ['p(95)<300'] },
}

const pause = () => sleep(0.2)

export default function () {
  patientBrowses(pause)
  patientBooks(pause)
  doctorWatchesQueue(pause)
  receptionWorks(pause)
  adminChecks(pause)
}

export const handleSummary = report('performance')
