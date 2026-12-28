import { TOPICS } from './helpTopics'

/** Finds the best answer to a typed question by matching its words with the topics. Runs in the browser. */

const STOP_WORDS = new Set(
  (
    'a an and any are as at be been being by can could did do does for from get give had has have he her here him his how i ' +
    'if in is it its just know like may me might mine my need of on or our please say she should show so some tell than ' +
    'that the their them then there these they this to us want was we were what when where which who why will with would you your'
  ).split(' '),
)

/** Words people use for the same thing, reduced to one. */
const SAME = {
  appt: 'appointment',
  booking: 'book',
  login: 'signin',
  logout: 'signout',
  medication: 'medicine',
  tablet: 'medicine',
  physician: 'doctor',
  dr: 'doctor',
  money: 'pay',
  payment: 'pay',
  paid: 'pay',
  invoice: 'bill',
  billing: 'bill',
  cost: 'fee',
  price: 'fee',
  charge: 'fee',
  result: 'report',
  postpone: 'reschedule',
  resched: 'reschedule',
  telephone: 'phone',
  mobile: 'phone',
  register: 'signup',
  pwd: 'password',
  passcode: 'password',
}

function stem(word) {
  const w = word.length > 4 ? word.replace(/ies$/, 'y').replace(/(?<=[^s])s$/, '') : word
  return SAME[w] || w
}

export function wordsOf(text) {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/\b(log|sign)(ging|ing)?[ -]?in\b/g, 'signin')
    .replace(/\b(log|sign)(ging|ing)?[ -]?out\b/g, 'signout')
    .replace(/\bsign(ing)?[ -]?up\b/g, 'signup')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(w => w && !STOP_WORDS.has(w))
    .map(stem)
}

/** True when two words differ by one typo: a letter added, missing, changed, or two swapped. */
function oneTypoApart(a, b) {
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const restA = a.slice(i)
  const restB = b.slice(i)
  return (
    restA.slice(1) === restB.slice(1) ||
    restA.slice(1) === restB ||
    restA === restB.slice(1) ||
    (restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2))
  )
}

const INDEX = TOPICS.map(topic => ({
  topic,
  phrases: [topic.question, ...topic.phrases].map(p => [...new Set(wordsOf(p))]).filter(p => p.length),
}))

/** Rare words say more about a topic than common ones such as "appointment". */
const weightCache = new Map()
function weight(word) {
  if (!weightCache.has(word)) {
    const topics = INDEX.filter(t => t.phrases.some(p => p.includes(word))).length
    // A word no topic knows ("parking") is likely what the question is really about.
    weightCache.set(word, topics ? Math.log(1 + INDEX.length / topics) : 2 * Math.log(1 + INDEX.length))
  }
  return weightCache.get(word)
}
const VOCABULARY = [...new Set(INDEX.flatMap(t => t.phrases.flat()))]
const sum = words => words.reduce((total, w) => total + weight(w), 0)

/** 0 to 1: how well one phrase and the question cover each other. */
function similarity(asked, phrase) {
  const shared = phrase.filter(w => asked.includes(w))
  if (!shared.length) return 0
  const s = sum(shared)
  return (2 * s) / (sum(phrase) + sum(asked))
}

const CERTAIN = 0.45
const POSSIBLE = 0.2

const GREETING = /^(hi+|hey+|hello+|namaste|good (morning|afternoon|evening)|greetings)\b/i
const THANKS = /\b(thanks?|thank you|thx|great|perfect|got it|ok|okay)\b/i
const WHO = /\b(are you (a |an )?(ai|bot|robot|human|real|person)|who are you|your name|what can you (do|help))\b/i
const URGENT =
  /\b(chest pain|heart attack|stroke|can'?t breathe|cannot breathe|not breathing|trouble breathing|unconscious|bleeding|overdose|poison(ed|ing)?|suicid\w*|kill myself|seizure|ambulance|dying)\b|^\W*(it'?s |this is )?(an )?emergency\W*$/i
const MEDICAL =
  /\b(symptoms?|fever|cough|headache|vomiting|dosage|dose|diagnose|cure|pregnan\w*|infection|side effects?|pain|dizzy|what (medicine|medication|tablet)|should i take)\b/i

const OVERVIEW =
  /^\W*(so )?(what (can|could|do|should) i (do|use)|what (does|is|can)|how (do|can|should) i use|how does|tell me about|explain)( (with|in|on|here|this|the|it|your|do|work|for|about|mediqueue|hospital|platform|app|application|web ?site|site|system|portal|page))*\W*$/i

export const URGENT_ANSWER = {
  answer:
    'If this may be an emergency, call 112 now or go to the nearest emergency department. Please do not wait for an online appointment.',
  urgent: true,
}

/** Topics for this role ('VISITOR' when not signed in), its own first, then those shared by many roles. */
export function topicsFor(role) {
  const shared = t => Number(t.roles.length > 2)
  return TOPICS.filter(t => t.roles.includes(role)).sort((a, b) => shared(a) - shared(b))
}

/** Common questions for this role. */
function suggestionsFor(role) {
  return topicsFor(role)
    .slice(0, 4)
    .map(t => t.question)
}

/** The other questions for this role, those closest to the text first. */
export function nextTopics(text, role) {
  const asked = wordsOf(text)
  const closeness = topic => {
    const { phrases } = INDEX.find(entry => entry.topic === topic)
    const score = Math.max(...phrases.map(p => similarity(asked, p)))
    return score >= CERTAIN ? score : 0 // a word in common is not enough to call it related
  }
  return topicsFor(role)
    .map(topic => ({ question: topic.question, score: closeness(topic) }))
    .sort((a, b) => b.score - a.score)
    .map(r => r.question)
}

/** The text with misspelt words replaced by the words the assistant knows. */
export function correctTypos(text) {
  return text.replace(/[\p{L}]+/gu, word => {
    if (STOP_WORDS.has(word) || VOCABULARY.includes(stem(word))) return word
    return VOCABULARY.find(known => oneTypoApart(word, known)) || word
  })
}

export function isUrgent(text, role) {
  return (role === 'PATIENT' || role === 'VISITOR') && URGENT.test(text.replace(/’/g, "'"))
}

/** A topic as a chat reply. Visitors are sent to sign in first for pages that need an account. */
function reply(topic, role) {
  const { answer, steps } = topic
  const needsAccount = role === 'VISITOR' && topic.links?.some(([path]) => path.startsWith('/patient'))
  return {
    topicId: topic.id,
    question: topic.question,
    answer: needsAccount ? `Sign in to your patient account first. ${answer}` : answer,
    steps,
    links: needsAccount
      ? [
          ['/login', 'Sign in'],
          ['/register', 'Register'],
        ]
      : topic.links,
  }
}

export function answerFor(text, role) {
  const careSeeker = role === 'PATIENT' || role === 'VISITOR'
  if (isUrgent(text, role)) return URGENT_ANSWER

  const exact = topicsFor(role).find(t => t.question.toLowerCase() === text.trim().toLowerCase())
  if (exact) return { ...reply(exact, role), exact: true }

  // "What can I do here?" has no word that names a topic, so it is recognised as a whole.
  const overview = OVERVIEW.test(text) && topicsFor(role).find(t => t.overview)
  if (overview) return reply(overview, role)

  const asked = [...new Set(wordsOf(text))].map(w =>
    VOCABULARY.includes(w) ? w : VOCABULARY.find(known => oneTypoApart(w, known)) || w,
  )
  const ranked = INDEX.filter(({ topic }) => topic.roles.includes(role))
    .map(({ topic, phrases }) => ({ topic, score: Math.max(...phrases.map(p => similarity(asked, p))) }))
    .filter(r => r.score >= POSSIBLE)
    .sort((a, b) => b.score - a.score)

  if (ranked[0]?.score >= CERTAIN) return reply(ranked[0].topic, role)
  if (careSeeker && MEDICAL.test(text)) {
    return {
      answer:
        'I cannot give medical advice, but a doctor can help. General Medicine is a good first stop. If it feels serious or sudden, call 112 or go to the nearest emergency department.',
      links: role === 'PATIENT' ? [['/patient/book', 'Book a doctor']] : [['/login', 'Sign in to book']],
    }
  }
  if (WHO.test(text)) {
    return {
      answer:
        'I am the MediQueue help assistant: an automated guide, not a person. I can explain how things work here, look up your details once you are signed in, and take you to the right page.',
      suggestions: suggestionsFor(role),
    }
  }
  if (GREETING.test(text.trim()))
    return { answer: 'Hello! What would you like to do?', suggestions: suggestionsFor(role) }
  if (!ranked.length && THANKS.test(text)) return { answer: 'You are welcome!' }
  if (ranked.length) {
    return {
      unsure: true,
      answer: 'Did you mean one of these?',
      suggestions: ranked.slice(0, 3).map(r => r.topic.question),
    }
  }
  return {
    unsure: true,
    answer:
      'Sorry, I do not know that one. Try asking in other words, or contact the front desk. These are things I can help with:',
    suggestions: [...suggestionsFor(role).slice(0, 3), 'How do I contact the hospital?'],
  }
}
