import { useEffect, useState } from 'react'
import { CalendarPlus, Phone } from 'lucide-react'
import type { SceneKind } from './data'
import { addDays } from './logic'

const abroad: Partial<Record<SceneKind, { code: string; name: string }>> = {
  istanbul: { code: 'TRY', name: 'Turkish lira' },
  baku: { code: 'AZN', name: 'Azerbaijani manat' },
}
/** Rupees for one unit of a currency. Fetched once a day and kept for offline use. */
async function rate(code: string): Promise<{ value: number; day: string }> {
  const key = 'musafir:rate:' + code
  let old
  try {
    old = JSON.parse(localStorage.getItem(key) || 'null')
  } catch {
    /* no saved rate */
  }
  if (old && Date.now() < old.next) return old
  try {
    const r = await (await fetch('https://open.er-api.com/v6/latest/' + code)).json()
    if (r.result !== 'success' || !(r.rates.PKR > 0)) throw new Error('no rate')
    const fresh = {
      value: r.rates.PKR,
      next: r.time_next_update_unix * 1000,
      day: new Date(r.time_last_update_unix * 1000).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
      }),
    }
    try {
      localStorage.setItem(key, JSON.stringify(fresh))
    } catch {
      /* private mode */
    }
    return fresh
  } catch (e) {
    if (old) return old
    throw e
  }
}
export function Money({ dest }: { dest: SceneKind }) {
  const cur = abroad[dest]
  const [r, setR] = useState<{ value: number; day: string } | null>(),
    [amount, setAmount] = useState('100')
  useEffect(() => {
    let live = true
    if (cur)
      rate(cur.code).then(
        (x) => live && setR(x),
        () => live && setR(null),
      )
    return () => {
      live = false
    }
  }, [cur])
  if (!cur) return null
  return (
    <section>
      <h2>Money</h2>
      {r === null ? (
        <p className="soft">Couldn’t load today’s rate. It will try again next time you open this page.</p>
      ) : (
        <>
          <div className="money">
            <label>
              {cur.name}
              <input
                className="input"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, '').slice(0, 9))}
              />
            </label>
            <output>
              <small>Pakistani rupees</small>
              <b className="price">
                {r ? 'Rs ' + Math.round((Number(amount) || 0) * r.value).toLocaleString('en-US') : '…'}
              </b>
            </output>
          </div>
          <p className="soft small">
            {r &&
              `1 ${cur.code} = Rs ${r.value.toFixed(2)} on ${r.day}. Banks and shops charge a little more. `}
            <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">
              Rates By Exchange Rate API
            </a>
          </p>
        </>
      )}
    </section>
  )
}

const pakistan = [
  ['Rescue and ambulance', '1122'],
  ['Police', '15'],
  ['Edhi ambulance', '115'],
]
export const Emergency = ({ dest }: { dest: SceneKind }) => (
  <section>
    <h2>In an emergency</h2>
    <ul className="calls">
      {(abroad[dest] ? [['Police, fire and ambulance', '112']] : pakistan).map(([name, number]) => (
        <li key={number}>
          <a href={'tel:' + number}>
            <Phone size={18} />
            <span>{name}</span>
            <b>{number}</b>
          </a>
        </li>
      ))}
    </ul>
  </section>
)

/** A calendar file with the trip as one all-day event. */
export function calendarFile(id: string, name: string, start: string, nights: number, days: string[]) {
  const day = (s: string) => s.replaceAll('-', '')
  const safe = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n')
  // Lines longer than 75 bytes have to continue on the next line after a space.
  const fold = (line: string) => {
    const out = ['']
    for (const c of line) {
      if (new TextEncoder().encode(out[out.length - 1] + c).length > 74) out.push(' ')
      out[out.length - 1] += c
    }
    return out.join('\r\n')
  }
  return (
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Musafir//EN',
      'BEGIN:VEVENT',
      `UID:${id}@musafir`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
      `DTSTART;VALUE=DATE:${day(start)}`,
      `DTEND;VALUE=DATE:${day(addDays(start, nights + 1))}`,
      `SUMMARY:${safe(name)}`,
      `DESCRIPTION:${safe(days.map((d, i) => `Day ${i + 1}: ${d}`).join('\n'))}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ]
      .map(fold)
      .join('\r\n') + '\r\n'
  )
}
export const AddToCalendar = (p: {
  id: string
  name: string
  start: string
  nights: number
  days: string[]
}) => (
  <button
    className="btn ghost gap"
    onClick={() => {
      const url = URL.createObjectURL(
        new Blob([calendarFile(p.id, p.name, p.start, p.nights, p.days)], { type: 'text/calendar' }),
      )
      const a = document.createElement('a')
      a.href = url
      a.download = 'musafir-trip.ics'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
    }}
  >
    <CalendarPlus size={19} /> Add to calendar
  </button>
)
