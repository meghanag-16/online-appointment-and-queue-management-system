import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useEscapeKey } from '../../hooks/useEscapeKey'
import Button from '../ui/Button'
import Icon from '../ui/Icon'
import { openingQuestions, respond } from './helpAssistant'
import './help.css'

function greeting(user) {
  const hour = new Date().getHours()
  const time = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const name = user?.name || user?.username
  return `${time}${name ? `, ${name}` : ''}! Welcome to MediQueue. Ask me anything about using it${user ? ', or about your own details' : ''}. What would you like to know?`
}

/** The help assistant: a button on every page that opens a small chat. See helpAssistant.js. */
export default function HelpChat() {
  const { user } = useAuth()
  const role = user?.role || 'VISITOR'
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [messages, setMessages] = useState(() => [
    { id: 0, from: 'bot', answer: greeting(user), suggestions: openingQuestions(role) },
  ])
  const inputRef = useRef(null)
  const toggleRef = useRef(null)
  const logRef = useRef(null)
  const questionRef = useRef(null)
  const answered = useRef([])
  const aiTurns = useRef([])
  const [busy, setBusy] = useState(false)

  function close() {
    setOpen(false)
    toggleRef.current?.focus()
  }
  /** On a phone the chat covers the page, so get out of the way of the page just opened. */
  function showPage() {
    if (window.matchMedia?.('(max-width: 800px)').matches) setOpen(false)
  }
  useEscapeKey(() => open && close())

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])
  useEffect(() => {
    // Keep the latest question at the top, so its answer is read from the first line.
    if (open && questionRef.current) logRef.current.scrollTop = questionRef.current.offsetTop - 16
  }, [messages, open])

  async function ask(question) {
    const asked = question.trim()
    if (!asked || busy) return
    const add = (from, items) =>
      setMessages(list => [...list, ...items.map((m, i) => ({ ...m, id: list.length + i, from }))])
    setText('')
    setBusy(true)
    add('user', [{ answer: asked }])
    inputRef.current?.focus()
    const replies = await respond(asked, user, answered.current, aiTurns.current)
    const ai = replies.find(r => r.ai)
    if (ai) aiTurns.current = [...aiTurns.current, { question: asked, answer: ai.answer }].slice(-3)
    answered.current.push(asked, ...replies.map(r => r.question).filter(Boolean))
    add('bot', replies)
    setBusy(false)
  }

  const lastId = messages[messages.length - 1].id
  const questionId = messages.filter(m => m.from === 'user').pop()?.id
  return (
    <div className="help">
      {open && (
        <section className="help-panel" role="dialog" aria-label="Help assistant" data-testid="help-panel">
          <header className="help-head">
            <span className="help-avatar">
              <Icon name="robot" size={24} />
            </span>
            <div>
              <h2>Help assistant</h2>
              <p>Automated answers about using MediQueue</p>
            </div>
            <button type="button" className="help-close" aria-label="Close help" onClick={close}>
              <Icon name="close" size={18} />
            </button>
          </header>

          <div ref={logRef} className="help-log" role="log" aria-live="polite" aria-label="Conversation">
            {messages.map(m => (
              <div key={m.id} ref={m.id === questionId ? questionRef : undefined} className={`help-row is-${m.from}`}>
                <div className={`help-bubble ${m.urgent ? 'is-urgent' : ''}`}>
                  <span className="sr-only">{m.from === 'bot' ? 'Assistant: ' : 'You: '}</span>
                  {m.answer}
                  {m.steps && (
                    <ol>
                      {m.steps.map(step => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  )}
                  {m.items?.length > 0 && (
                    <ul>
                      {m.items.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  )}
                  {m.links && (
                    <span className="help-links">
                      {m.links.map(([to, label]) => (
                        <Link key={to} to={to} className="btn btn-outline btn-sm" onClick={showPage}>
                          {label}
                          <Icon name="arrow-right" size={14} />
                        </Link>
                      ))}
                    </span>
                  )}
                </div>
                {m.id === lastId && m.suggestions && (
                  <div className="help-suggestions" role="group" aria-label="Suggested questions">
                    {m.suggestions.map(s => (
                      <button key={s} type="button" className="help-chip" onClick={() => ask(s)}>
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {busy && <p className="help-busy">Looking that up…</p>}
          </div>

          <p className="help-note">Please do not share your personal data here.</p>
          <form
            className="help-form"
            onSubmit={e => {
              e.preventDefault()
              ask(text)
            }}
          >
            <input
              ref={inputRef}
              className="form-control"
              aria-label="Your question"
              placeholder="Type your question"
              maxLength={300}
              autoComplete="off"
              value={text}
              onChange={e => setText(e.target.value)}
            />
            <Button type="submit" disabled={!text.trim() || busy}>
              Send
            </Button>
          </form>
        </section>
      )}
      <button
        ref={toggleRef}
        type="button"
        className="help-toggle"
        aria-label={open ? 'Close help' : 'Help'}
        title={open ? 'Close' : 'Ask the help assistant'}
        aria-expanded={open}
        data-testid="help-toggle"
        onClick={() => (open ? close() : setOpen(true))}
      >
        <Icon name={open ? 'close' : 'robot'} size={open ? 24 : 32} />
      </button>
    </div>
  )
}
