import { lazy, Suspense, useEffect, useState } from 'react'
import { useAuth } from './context/AuthContext'
import { GeschuetzteHuelle } from './components/GeschuetzteHuelle'
import { Menue } from './components/Menue'
import { Startseite, START_ANSICHT } from './components/Startseite'
import { Buchungsliste } from './components/Buchungsliste'
import { Einstellungen } from './components/Einstellungen'
import { RuecklagenBuchungen } from './components/RuecklagenBuchungen'
import { Planung, PLANUNG_START } from './components/Planung'
import { Buchungen } from './components/Buchungen'
import { fixkostenAutomatischBuchen } from './lib/fixkosten'
import { warteschlangeVerarbeiten } from './lib/offlineWarteschlange'

// Erst beim Öffnen laden: Die Diagramm-Bibliothek ist groß und soll die
// Schnellerfassung auf dem Handy nicht ausbremsen.
const Prognose = lazy(() => import('./components/Prognose'))
const Auswertung = lazy(() => import('./components/Auswertung'))

function AngemeldeterBereich() {
  const { nutzer, abmelden } = useAuth()
  const [ansicht, setAnsicht] = useState({ seite: 'start' })
  const [start, setStart] = useState(START_ANSICHT)
  const [planung, setPlanung] = useState(PLANUNG_START)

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

  // Jede Seite beginnt oben, nicht dort, wo die vorige gescrollt war.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [ansicht])

  const zu = (seite) => setAnsicht({ seite })

  return (
    <div className="min-h-dvh pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
      <main>
        {ansicht.seite === 'start' && (
          <Startseite
            stand={start}
            onStand={setStart}
            onKategorieWaehlen={(kategorie) => setAnsicht({ seite: 'buchungsliste', kategorie })}
            onEinstellungen={() => setAnsicht({ seite: 'einstellungen', reiter: 'kategorien' })}
            onSicherungOeffnen={() => setAnsicht({ seite: 'einstellungen', reiter: 'sicherung' })}
          />
        )}
        {ansicht.seite === 'buchungsliste' && (
          <Buchungsliste
            kategorie={ansicht.kategorie}
            onZurueck={() => zu(ansicht.zurueck ?? 'start')}
          />
        )}
        {ansicht.seite === 'einstellungen' && (
          <Einstellungen
            startReiter={ansicht.reiter}
            email={nutzer.email}
            onAbmelden={abmelden}
            onZurueck={() => zu('start')}
          />
        )}
        {ansicht.seite === 'ruecklagenbuchungen' && (
          <RuecklagenBuchungen ruecklage={ansicht.ruecklage} onZurueck={() => zu('planung')} />
        )}
        {ansicht.seite === 'planung' && (
          <Planung
            stand={planung}
            onStand={setPlanung}
            onKategorieWaehlen={(kategorie) =>
              setAnsicht({ seite: 'buchungsliste', kategorie, zurueck: 'planung' })
            }
            onRuecklageWaehlen={(ruecklage) =>
              setAnsicht({ seite: 'ruecklagenbuchungen', ruecklage })
            }
          />
        )}
        <Suspense fallback={<p className="px-5 py-6 text-leise">Wird geladen …</p>}>
          {ansicht.seite === 'prognose' && (
            <Prognose
              onEinnahmen={() => {
                setPlanung((p) => ({ ...p, offen: { ...p.offen, einnahmen: true } }))
                zu('planung')
              }}
            />
          )}
          {ansicht.seite === 'auswertung' && <Auswertung />}
        </Suspense>
        {ansicht.seite === 'buchungen' && <Buchungen />}
      </main>
      <Menue seite={ansicht.seite} onWechsel={zu} />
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
