import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ui/ui.css'
import App from './App.tsx'

// El GameProvider lo monta App (una sola vez). Antes estaba también acá, lo que
// creaba DOS providers anidados (y dos conexiones). Se dejó sólo el de App.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Permite instalar el juego como programa (Chrome/Edge: "Instalar A.T.O.M.O.").
// El service worker no guarda nada en caché; ver public/sw.js.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
