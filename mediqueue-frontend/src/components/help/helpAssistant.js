import { askAi } from './helpAiClient'
import { answerFor, correctTypos, isUrgent, nextTopics, topicsFor } from './helpEngine'
import { LOOKUPS } from './helpLookups'

/** Decides how to answer: live data first (helpLookups.js), then the written help
 * (helpTopics.js), then AI when it is set up (helpAiClient.js). */

export const NO_MORE = 'No, thank you'
export const ASK_MORE = 'Ask another question'

export const OFF_TOPIC = 'I can only help with MediQueue. Here are some things you can ask me:'

const NO =
  /^\W*(no+|nope|nah|not now|nothing( else| more)?|none)\W*((thanks?|thank you|that'?s all|that is all)\W*)*$|\b(that'?s (all|it)|that is (all|it)|i'?m (good|done)|i am (good|done)|all good|no more questions?|no,? thank(s| you))\b/i
const YES =
  /^\W*(yes|yeah|yep|yup|sure|of course|ask another question|(i have )?(one|another|more) (more )?questions?)\W*(please)?\W*$/i
const BYE = /^\W*(bye+|goodbye|see you|good night)\b/i

const lookupsFor = role => LOOKUPS.filter(l => l.roles.includes(role))

/** The first questions offered: two answered from live data, then the most common how-to ones. */
export function openingQuestions(role) {
  const live = lookupsFor(role)
    .slice(0, 2)
    .map(l => l.example)
  return [...live, ...topicsFor(role).map(t => t.question)].slice(0, 4)
}

/** What to offer once a question is answered: things not asked yet, closest to the last question first. */
function followUp(text, role, asked) {
  const done = new Set(asked.map(q => q.toLowerCase()))
  const fresh = list => list.filter(q => !done.has(q.toLowerCase()))
  const topics = fresh(nextTopics(text, role)).slice(0, 2)
  const live = fresh(lookupsFor(role).map(l => l.example)).slice(0, 3 - topics.length)
  return { answer: 'Is there anything else you would like to ask?', suggestions: [...topics, ...live, NO_MORE] }
}

function goodbye(user) {
  const name = user?.name || user?.username
  return {
    answer: `Thank you for using MediQueue${name ? `, ${name}` : ''}! Take care. I am here whenever you need help.`,
    suggestions: [ASK_MORE],
  }
}

async function lookUp(text, user) {
  const corrected = correctTypos(text.toLowerCase().replace(/[’']/g, ''))
  const role = user?.role
  if (!role) {
    const personal = LOOKUPS.some(l => l.personal && l.matches(corrected))
    return personal
      ? {
          answer: 'I can look that up once you are signed in. Please sign in, then ask me again.',
          links: [
            ['/login', 'Sign in'],
            ['/register', 'Register'],
          ],
        }
      : null
  }
  for (const lookup of lookupsFor(role).filter(l => l.matches(corrected))) {
    try {
      const found = await lookup.run(user, corrected)
      if (found) return { ...found, question: lookup.example }
    } catch {
      return { answer: 'Sorry, I could not look that up just now. Please try again in a moment.', failed: true }
    }
  }
  return null
}

/**
 * The replies to a question, in order: the answer, then "anything else?" when it was answered.
 * `asked` holds the questions already dealt with, so they are not offered again;
 * `history` holds the earlier AI answers, so that a follow-up question makes sense to it.
 */
export async function respond(text, user, asked = [], history = []) {
  const role = user?.role || 'VISITOR'
  if (!isUrgent(text, role)) {
    if (NO.test(text) || BYE.test(text)) return [goodbye(user)]
    if (YES.test(text))
      return [{ answer: 'Of course. What would you like to know?', suggestions: openingQuestions(role) }]
  }

  const written = answerFor(text, role)
  // A suggestion that was clicked, or an emergency, needs no guessing about live data.
  const live = written.urgent || written.exact ? null : await lookUp(text, user)
  if (!live && written.unsure) {
    const ai = await askAi(text, history)
    if (ai?.offTopic) return [{ answer: OFF_TOPIC, suggestions: openingQuestions(role) }]
    if (ai) return [{ answer: ai.answer, ai: true }, followUp(text, role, [...asked, text])]
  }
  const answer = live || written
  if (answer.urgent || answer.suggestions || answer.failed) return [answer]
  return [answer, followUp(text, role, [...asked, text, answer.question].filter(Boolean))]
}
