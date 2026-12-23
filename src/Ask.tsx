import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Send } from 'lucide-react'
import { ask, withDetails, type Message } from './assistant'
import { getDest, getPkg } from './data'
import { plural, rs } from './logic'
import { Cover } from './Photo'
import { get, set } from './store'
import { Header, Rating } from './ui'

const ideas = [
  '4 friends, 50k each, we want snow',
  'Quiet beach for a weekend',
  'Hunza kab jana chahiye?',
  'First trip abroad with family',
]
let kept: Message[] = [] // the chat stays while the app is open and is not saved

export function Ask() {
  const [list, setList] = useState(kept),
    [text, setText] = useState(''),
    [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (list.length) end.current?.scrollIntoView({ block: 'end' })
  }, [list, busy])
  const add = (m: Message) => {
    kept = [...kept, m]
    setList(kept)
  }
  const send = async (question: string) => {
    if (!question.trim() || busy) return
    add({ role: 'user', content: question.trim() })
    setText('')
    setBusy(true)
    const answer = await ask(kept, get().search)
    add({ role: 'assistant', content: answer.reply, answer })
    setBusy(false)
  }
  return (
    <>
      <Header title="Ask Musafir" sub="Say what you want. English, Urdu or Roman Urdu." />
      <main className="page chat">
        {!list.length && (
          <div className="ideas">
            <h2>Try one of these</h2>
            {ideas.map((x) => (
              <button key={x} onClick={() => send(x)}>
                {x}
                <ChevronRight size={18} />
              </button>
            ))}
          </div>
        )}
        <div role="log" aria-live="polite">
          {list.map((m, i) => (
            <div key={i} className={'msg ' + m.role}>
              <p dir="auto">{m.content}</p>
              {m.answer?.packages.map((id) => {
                const p = getPkg(id)
                return (
                  p && (
                    <a
                      key={id}
                      className="pick"
                      href={'#/package/' + id}
                      onClick={() => set((s) => ({ search: withDetails(s.search, m.answer!.search) }))}
                    >
                      <span className="thumb">
                        <Cover dest={p.dest} sizes="160px" />
                      </span>
                      <span>
                        <strong>{p.title}</strong>
                        <span className="soft">
                          {getDest(p.dest)!.name}, {plural(p.nights, 'night')}
                        </span>
                        <span>
                          <b>{rs(p.price)}</b> <Rating n={p.rating} />
                        </span>
                      </span>
                    </a>
                  )
                )
              })}
              {m.answer && !m.answer.ai && <small>Matched from the package list, without AI.</small>}
            </div>
          ))}
          {busy && <p className="soft">Looking through the trips…</p>}
        </div>
        <p className="note">
          AI can make mistakes. Check roads and weather before you leave. Questions are sent to an AI service,
          so don’t share private details.
        </p>
        <div ref={end} />
      </main>
      <form
        className="bar say"
        onSubmit={(e) => {
          e.preventDefault()
          void send(text)
        }}
      >
        <input
          className="input"
          aria-label="Your question"
          placeholder="Where do you want to go?"
          value={text}
          maxLength={500}
          dir="auto"
          onChange={(e) => setText(e.target.value)}
        />
        <button className="btn" disabled={busy || !text.trim()} aria-label="Send">
          <Send size={20} />
        </button>
      </form>
    </>
  )
}
