import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
//
// Ausbaustufe 5 (Abschnitt 10, Punkt 5): PWA-Manifest und Service Worker über
// vite-plugin-pwa, mit Rückfrage bei der Nutzerin ausgewählt (Abschnitt 4:
// "keine weiteren Bibliotheken ohne Rückfrage"). "autoUpdate" sorgt dafür,
// dass eine neu hochgeladene Version beim nächsten Öffnen automatisch
// übernommen wird, ohne dass die Nutzerin selbst etwas tun muss.
export default defineConfig({
  // GitHub Pages veröffentlicht dieses Projekt unter einem Unterpfad
  // (z. B. https://name.github.io/Budgetplaner/), nicht unter der Root-Domain.
  // Ohne diesen Pfad würden Skripte, Icons und das Manifest im Build auf
  // falsche, nicht existierende Adressen zeigen.
  base: '/Budgetplaner/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      // Die Schrift gehört zum Vorrat, den die App ohne Verbindung braucht.
      workbox: { globPatterns: ['**/*.{js,css,html,woff2}'] },
      manifest: {
        name: 'Budgetplaner',
        short_name: 'Budgetplaner',
        description: 'Persönlicher Budgetplaner',
        lang: 'de',
        theme_color: '#e2eaf4',
        background_color: '#f3f5f8',
        display: 'standalone',
        start_url: '/Budgetplaner/',
        scope: '/Budgetplaner/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
})
