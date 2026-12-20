import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'

// Ausbaustufe 5: Service Worker registrieren, damit die App installierbar
// wird und die Programmdateien auch bei schlechter Verbindung aus dem
// Zwischenspeicher laden. "immediate: true" prüft direkt beim Start auf eine
// neuere Version, statt erst beim nächsten vollständigen Neuladen.
registerSW({ immediate: true })

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
)
