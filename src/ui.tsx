import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, Star, X, Minus, Plus } from 'lucide-react'

import type { SceneKind } from './data'
import { Cover } from './Photo'
export const go = (path: string, replace = false) => {
  if (replace) location.replace('#' + path)
  else location.hash = path
}
export function useRoute() {
  const read = () => location.hash.replace(/^#/, '') || '/'
  const [r, setR] = useState(read)
  useEffect(() => {
    const f = () => {
      setR(read())
      window.scrollTo(0, 0)
    }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return r.split('/').slice(1)
}
let say: (m: string) => void = () => {}
export const toast = (m: string) => say(m)
export function Toaster() {
  const [m, setM] = useState<{ t: string; n: number } | null>(null)
  useEffect(() => {
    say = (t) => setM({ t, n: Date.now() })
  }, [])
  useEffect(() => {
    if (m) {
      const t = setTimeout(() => setM(null), 3200)
      return () => clearTimeout(t)
    }
  }, [m])
  return (
    <div className="toast-slot" role="status">
      {m && (
        <div className="toast" key={m.n}>
          {m.t}
        </div>
      )}
    </div>
  )
}
export function Header({
  title,
  sub,
  back,
  photo,
  tall,
  children,
}: {
  title: string
  photo?: SceneKind
  tall?: boolean
  sub?: ReactNode
  back?: string
  children?: ReactNode
}) {
  return (
    <header className={'head' + (photo ? ' pic' : '') + (tall ? ' tall' : '')}>
      {photo && <Cover dest={photo} sizes="(max-width: 480px) 160vw, 760px" eager />}
      <div className="head-in">
        <div className="head-row">
          {back && (
            <a className="round" href={'#' + back} aria-label="Back">
              <ArrowLeft size={22} />
            </a>
          )}
          <div>
            <h1>{title}</h1>
            {sub && <p>{sub}</p>}
          </div>
        </div>
        {children}
      </div>
    </header>
  )
}
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="sheet-in">
        <div className="sheet-top">
          <h2>{title}</h2>
          <button className="round plain" onClick={onClose} aria-label="Close">
            <X size={22} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export const Rating = ({ n, count }: { n: number; count?: number }) => (
  <span className="rating">
    <Star size={15} fill="currentColor" strokeWidth={0} aria-hidden /> <b>{n.toFixed(1)}</b>
    {count !== undefined && <span className="soft"> ({count})</span>}
  </span>
)
const tones = ['#D6246E', '#005A63', '#5B4BA8', '#B3470B', '#1B6F52', '#1D1F5A']
export const Avatar = ({ name, id, size = 32 }: { name: string; id: string; size?: number }) => (
  <span
    className="avatar"
    title={name}
    style={{
      width: size,
      height: size,
      fontSize: size * 0.42,
      background: tones[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % tones.length],
    }}
    aria-hidden
  >
    {[...name.trim()][0]?.toUpperCase()}
  </span>
)
export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
}: {
  value: number
  min: number
  max: number
  onChange: (n: number) => void
  label: string
}) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button
        type="button"
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
        aria-label="One fewer"
      >
        <Minus size={18} />
      </button>
      <output>{value}</output>
      <button type="button" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="One more">
        <Plus size={18} />
      </button>
    </div>
  )
}
export const Empty = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <div className="empty">
    <h2>{title}</h2>
    <p>{text}</p>
    {children}
  </div>
)
