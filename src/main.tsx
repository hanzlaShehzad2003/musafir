import { createRoot } from 'react-dom/client'
import '@fontsource/lalezar/latin-400.css'
import '@fontsource/lalezar/arabic-400.css'
import '@fontsource-variable/hanken-grotesk'
import './style.css'
import App from './App'
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('/sw.js').catch(() => {})
