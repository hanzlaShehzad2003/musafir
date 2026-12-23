import { useState, type FormEvent } from 'react'
import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { logIn, signUp } from './account'
import { Photo, photos } from './Photo'
import { set, uid } from './store'

export type AuthMode = 'signup' | 'login'

/** The sign-up and log-in form, used on the first screen and in the You tab. */
export function AuthForm({
  mode,
  onMode,
  onDone,
}: {
  mode: AuthMode
  onMode: (m: AuthMode) => void
  onDone?: () => void
}) {
  const [name, setName] = useState(''),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const isNew = mode === 'signup'
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const problem = isNew ? await signUp(name, email, password) : await logIn(email, password)
    setBusy(false)
    if (problem) setError(problem)
    else onDone?.()
  }
  return (
    <form className="auth" onSubmit={submit}>
      {isNew && (
        <label>
          Your name
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            autoComplete="given-name"
            required
          />
        </label>
      )}
      <label>
        Email
        <input
          className="input"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          maxLength={120}
          autoComplete="email"
          autoCapitalize="none"
          required
        />
      </label>
      <Password
        label="Password"
        value={password}
        onChange={setPassword}
        show={show}
        setShow={setShow}
        isNew={isNew}
      />
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      <button className="btn" disabled={busy}>
        {busy ? 'One moment…' : isNew ? 'Create account' : 'Log in'}
      </button>
      <button
        type="button"
        className="link"
        onClick={() => {
          setError('')
          onMode(isNew ? 'login' : 'signup')
        }}
      >
        {isNew ? 'I already have an account' : 'Create a new account'}
      </button>
    </form>
  )
}

export function Password({
  label,
  value,
  onChange,
  show,
  setShow,
  isNew,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  show: boolean
  setShow: (v: boolean) => void
  isNew: boolean
}) {
  return (
    <div className="password">
      <label>
        {label}
        <input
          className="input"
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          minLength={isNew ? 8 : undefined}
          maxLength={200}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          placeholder={isNew ? 'At least 8 characters' : undefined}
          required
        />
      </label>
      <button
        type="button"
        onClick={() => setShow(!show)}
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff size={21} /> : <Eye size={21} />}
      </button>
    </div>
  )
}

export function Welcome({ joining }: { joining: boolean }) {
  const [step, setStep] = useState<'start' | 'guest' | AuthMode>('start'),
    [name, setName] = useState('')
  return (
    <main className={'welcome' + (step === 'start' ? '' : ' filling')}>
      <Photo photo={photos[0]} sizes="(max-width: 480px) 240vw, 1200px" eager />
      {step !== 'start' && (
        <button className="round" onClick={() => setStep('start')} aria-label="Back">
          <ArrowLeft size={22} />
        </button>
      )}
      <div className="mark">
        <span lang="ur" dir="rtl">
          مسافر
        </span>
        <h1>Musafir</h1>
        <p>
          {joining
            ? 'Your group is waiting. Log in or join as a guest.'
            : 'Pick a trip together, book it, and split the cost.'}
        </p>
      </div>
      <div className="panel">
        {step === 'start' ? (
          <>
            <button className="btn" onClick={() => setStep('signup')}>
              Create account
            </button>
            <button className="btn clear" onClick={() => setStep('login')}>
              Log in
            </button>
            <button className="link" onClick={() => setStep('guest')}>
              Continue as guest
            </button>
          </>
        ) : step === 'guest' ? (
          <form
            className="auth"
            onSubmit={(e) => {
              e.preventDefault()
              if (name.trim()) set(() => ({ me: { id: uid(), name: name.trim() } }))
            }}
          >
            <label>
              Your name
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={24}
                autoComplete="given-name"
                placeholder="What your group calls you"
                required
              />
            </label>
            <button className="btn">Start planning</button>
            <p>As a guest, your trips stay on this phone only.</p>
          </form>
        ) : (
          <AuthForm key={step} mode={step} onMode={setStep} />
        )}
        <small>
          {photos[0].caption}. Photo by {photos[0].by}, {photos[0].licence}.
        </small>
      </div>
    </main>
  )
}
