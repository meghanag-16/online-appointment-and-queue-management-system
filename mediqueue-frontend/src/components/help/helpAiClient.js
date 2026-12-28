import axiosInstance from '../../api/axiosInstance'
import { ENDPOINTS } from '../../api/endpoints'

/**
 * Asks the AI through the backend, which holds the key: { answer }, { offTopic: true }, or null when it
 * is switched off, busy or failing. `history` holds earlier AI answers only, never anything looked up in
 * an account.
 */
export async function askAi(question, history) {
  try {
    const { data } = await axiosInstance.post(
      ENDPOINTS.ASSISTANT_ASK,
      { question, history: history.map(t => ({ ...t, answer: t.answer.slice(0, 1500) })) },
      { timeout: 45_000 },
    )
    return data?.offTopic || data?.answer ? data : null
  } catch {
    return null
  }
}
