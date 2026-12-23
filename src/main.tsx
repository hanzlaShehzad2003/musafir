import { createRoot } from 'react-dom/client'
import '@fontsource/lalezar/latin-400.css'
import '@fontsource/lalezar/arabic-400.css'
import '@fontsource-variable/hanken-grotesk'
import './style.css'
import App from './App'
import { Safety } from './Safety'
import { keepSynced } from './account'
createRoot(document.getElementById('root')!).render(
  <Safety>
    <App />
  </Safety>,
)
keepSynced()
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('/sw.js').catch(() => {})
