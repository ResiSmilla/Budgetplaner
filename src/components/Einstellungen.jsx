import { useState } from 'react'
import { Seitenkopf, Umschalter } from './Bausteine'
import { Datensicherung } from './Datensicherung'
import { Kategorienverwaltung } from './Kategorienverwaltung'

const REITER = { kategorien: 'Kategorien', sicherung: 'Datensicherung' }

// Bildschirm 7 aus Abschnitt 7: Kategorien, Export und Import, Abmelden.
export function Einstellungen({ startReiter, email, onAbmelden, onZurueck }) {
  const [reiter, setReiter] = useState(startReiter)

  return (
    <>
      <Seitenkopf titel="Einstellungen" onZurueck={onZurueck}>
        <Umschalter auswahl={REITER} wert={reiter} onWechsel={setReiter} />
      </Seitenkopf>
      <div className="seite space-y-6">
        {reiter === 'kategorien' ? <Kategorienverwaltung /> : <Datensicherung />}
        <section className="space-y-3 border-t border-linie pt-6">
          <p className="text-sm break-words text-leise">Angemeldet als {email}</p>
          <button onClick={onAbmelden} className="knopf-neben">
            Abmelden
          </button>
        </section>
      </div>
    </>
  )
}
