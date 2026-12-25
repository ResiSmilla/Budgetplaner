import { lazy, Suspense, useEffect, useState } from 'react'
import { useAuth } from './context/AuthContext'
import { GeschuetzteHuelle } from './components/GeschuetzteHuelle'
import { Kategorienliste } from './components/Kategorienliste'
import { Buchungsliste } from './components/Buchungsliste'
import { Einstellungen } from './components/Einstellungen'
import { FixkostenRuecklagen } from './components/FixkostenRuecklagen'
import { RuecklagenBuchungen } from './components/RuecklagenBuchungen'
import { Planung } from './components/Planung'
import { Buchungen } from './components/Buchungen'
import { fixkostenAutomatischBuchen } from './lib/fixkosten'
import { warteschlangeVerarbeiten } from './lib/offlineWarteschlange'

// Erst beim Öffnen laden: Die Diagramm-Bibliothek ist groß und soll die
// Schnellerfassung auf dem Handy nicht ausbremsen.
const Prognose = lazy(() => import('./components/Prognose'))

function AngemeldeterBereich() {
  const { nutzer, abmelden } = useAuth()
  const [ansicht, setAnsicht] = useState({ seite: 'kategorien' })

  // Fällige Fixkosten werden still im Hintergrund gebucht, sobald die App
  // geöffnet wird — ohne Rückfrage (Ausbaustufe 4, auf Wunsch der Nutzerin).
  useEffect(() => {
    fixkostenAutomatischBuchen().catch(() => {
      // Ein einzelner fehlgeschlagener Hintergrundlauf soll die App nicht
      // blockieren; beim nächsten Öffnen wird es erneut versucht.
    })
  }, [])

  // Ausbaustufe 5: offline erfasste Buchungen beim Start (falls zwischenzeitlich
  // wieder Verbindung da ist) automatisch nachliefern — unabhängig davon, auf
  // welchem Bildschirm sich die Nutzerin gerade befindet.
  //
  // Beim Flugmodus-Test festgestellt: Das Browser-Ereignis "online" allein
  // reicht nicht zuverlässig, insbesondere auf dem iPhone — nach Ausschalten
  // des Flugmodus kam die Buchung erst nach manuellem Neuladen der Seite an.
  // Deshalb zusätzlich auf "visibilitychange" und "focus" hören: Beides
  // feuert zuverlässig, wenn man z. B. aus der Kontrollzentrale (wo man den
  // Flugmodus ausschaltet) zur App zurückkehrt, auch wenn "online" selbst
  // nicht ausgelöst wird.
  useEffect(() => {
    warteschlangeVerarbeiten().catch(() => {})
    function erneutVersuchen() {
      warteschlangeVerarbeiten().catch(() => {})
    }
    function beiSichtbarkeitswechsel() {
      if (document.visibilityState === 'visible') erneutVersuchen()
    }
    window.addEventListener('online', erneutVersuchen)
    window.addEventListener('focus', erneutVersuchen)
    document.addEventListener('visibilitychange', beiSichtbarkeitswechsel)
    return () => {
      window.removeEventListener('online', erneutVersuchen)
      window.removeEventListener('focus', erneutVersuchen)
      document.removeEventListener('visibilitychange', beiSichtbarkeitswechsel)
    }
  }, [])

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-slate-200 bg-white px-6 py-4">
        <span className="text-sm text-slate-700">{nutzer.email}</span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            onClick={() => setAnsicht({ seite: 'kategorien' })}
            className="text-sm text-slate-500 hover:text-slate-700"
          >
            Startseite
          </button>
          <button
            onClick={() => setAnsicht({ seite: 'buchungen' })}
            className="text-sm text-slate-500 hover:text-slate-700"
          >
            Buchungen
          </button>
          <button
            onClick={() => setAnsicht({ seite: 'fixkosten' })}
            className="text-sm text-slate-500 hover:text-slate-700"
          >
            Fixkosten
          </button>
          <button
            onClick={() => setAnsicht({ seite: 'planung' })}
            className="text-sm text-slate-500 hover:text-slate-700"
          >
            Planung
          </button>
          <button
            onClick={() => setAnsicht({ seite: 'prognose' })}
            className="text-sm text-slate-500 hover:text-slate-700"
          >
            Prognose
          </button>
          <button
            onClick={() => setAnsicht({ seite: 'einstellungen', reiter: 'kategorien' })}
            className="text-sm text-slate-500 hover:text-slate-700"
            title="Kategorien und Datensicherung"
          >
            ⚙ Einstellungen
          </button>
          <button
            onClick={abmelden}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
          >
            Abmelden
          </button>
        </div>
      </header>

      <main>
        {ansicht.seite === 'kategorien' && (
          <Kategorienliste
            onKategorieWaehlen={(kategorie) =>
              setAnsicht({ seite: 'buchungsliste', kategorie })
            }
            onSicherungOeffnen={() =>
              setAnsicht({ seite: 'einstellungen', reiter: 'sicherung' })
            }
          />
        )}
        {ansicht.seite === 'buchungsliste' && (
          <Buchungsliste
            kategorie={ansicht.kategorie}
            onZurueck={() => setAnsicht({ seite: 'kategorien' })}
          />
        )}
        {ansicht.seite === 'einstellungen' && (
          <Einstellungen
            key={ansicht.reiter}
            startReiter={ansicht.reiter}
            onZurueck={() => setAnsicht({ seite: 'kategorien' })}
          />
        )}
        {ansicht.seite === 'fixkosten' && (
          <FixkostenRuecklagen
            onZurueck={() => setAnsicht({ seite: 'kategorien' })}
            onRuecklageWaehlen={(ruecklage) =>
              setAnsicht({ seite: 'ruecklagenbuchungen', ruecklage })
            }
          />
        )}
        {ansicht.seite === 'ruecklagenbuchungen' && (
          <RuecklagenBuchungen
            ruecklage={ansicht.ruecklage}
            onZurueck={() => setAnsicht({ seite: 'fixkosten' })}
          />
        )}
        {ansicht.seite === 'planung' && (
          <Planung onZurueck={() => setAnsicht({ seite: 'kategorien' })} />
        )}
        {ansicht.seite === 'prognose' && (
          <Suspense fallback={<p className="px-4 py-6 text-sm text-slate-600">Wird geladen …</p>}>
            <Prognose onZurueck={() => setAnsicht({ seite: 'kategorien' })} />
          </Suspense>
        )}
        {ansicht.seite === 'buchungen' && (
          <Buchungen onZurueck={() => setAnsicht({ seite: 'kategorien' })} />
        )}
      </main>
    </div>
  )
}

function App() {
  return (
    <GeschuetzteHuelle>
      <AngemeldeterBereich />
    </GeschuetzteHuelle>
  )
}

export default App
