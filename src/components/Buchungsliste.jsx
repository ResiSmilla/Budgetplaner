import { useCallback, useEffect, useState } from 'react'
import { buchungenDesMonatsLaden, buchungLoeschen } from '../lib/buchungen'
import { budgetsDesMonatsLaden } from '../lib/budgets'
import { kategorienLaden } from '../lib/kategorien'
import { hochrechnung } from '../logik/budget'
import { formatBetrag, formatJsDatum, monatAlsIso } from '../logik/format'
import { Balken, Seitenkopf } from './Bausteine'
import { BuchungsZeilen } from './BuchungsZeilen'
import { BuchungBearbeiten } from './BuchungBearbeiten'
import { BudgetBearbeiten } from './BudgetBearbeiten'

// Buchungen des laufenden Monats für eine Kategorie, dazu Budget und Verbrauch.
export function Buchungsliste({ kategorie, onZurueck }) {
  const [buchungen, setBuchungen] = useState([])
  const [kategorien, setKategorien] = useState([])
  const [budget, setBudget] = useState(null)
  const [budgetOffen, setBudgetOffen] = useState(false)
  const [laedt, setLaedt] = useState(true)
  const [fehler, setFehler] = useState(null)
  const [version, setVersion] = useState(0)
  const [bearbeiteteBuchung, setBearbeiteteBuchung] = useState(null)

  const neuLaden = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let abgebrochen = false
    setLaedt(true)
    Promise.all([
      buchungenDesMonatsLaden(kategorie.id),
      kategorienLaden({ arten: ['variabel', 'einnahme'] }),
      budgetsDesMonatsLaden(monatAlsIso()),
    ])
      .then(([geladeneBuchungen, alleKategorien, budgets]) => {
        if (abgebrochen) return
        setBuchungen(geladeneBuchungen)
        setKategorien(alleKategorien)
        setBudget(kategorie.art === 'variabel' ? (budgets[kategorie.id] ?? null) : null)
      })
      .catch((e) => {
        if (!abgebrochen) setFehler(e.message)
      })
      .finally(() => {
        if (!abgebrochen) setLaedt(false)
      })
    return () => {
      abgebrochen = true
    }
  }, [kategorie.id, kategorie.art, version])

  async function handleLoeschen(id) {
    if (!window.confirm('Diese Buchung wirklich löschen?')) return
    try {
      await buchungLoeschen(id)
      setBearbeiteteBuchung(null)
      neuLaden()
    } catch (e) {
      window.alert(e.message)
    }
  }

  const summe = buchungen.reduce((gesamt, b) => gesamt + Number(b.betrag), 0)
  const erschoepftAm =
    budget > 0 ? hochrechnung({ ist: Math.abs(summe), budget })?.erschoepftAm : null

  return (
    <>
      <Seitenkopf titel={kategorie.name} onZurueck={onZurueck}>
        {!laedt && (
          <>
            <p>
              <strong className="text-xl tabular-nums">{formatBetrag(Math.abs(summe))}</strong>
              <span className="text-leise">
                {budget != null ? ` von ${formatBetrag(budget)}` : ''} in diesem Monat
              </span>
            </p>
            {budget != null && <Balken wert={Math.abs(summe)} von={budget} dick />}
            {erschoepftAm && (
              <p className="text-sm text-leise">
                Bei diesem Tempo reicht das Budget bis {formatJsDatum(erschoepftAm)}.
              </p>
            )}
            {kategorie.art === 'variabel' && (
              <button
                onClick={() => setBudgetOffen(true)}
                className="min-h-11 font-semibold text-haupt underline"
              >
                {budget != null ? 'Budget ändern' : 'Budget festlegen'}
              </button>
            )}
          </>
        )}
      </Seitenkopf>
      <div className="seite">
        {laedt && <p className="text-sm text-leise">Wird geladen …</p>}
        {fehler && <p className="text-sm text-bordeaux">{fehler}</p>}

        {!laedt && buchungen.length === 0 && (
          <p className="text-sm text-leise">Diesen Monat noch keine Buchungen.</p>
        )}

        {buchungen.length > 0 && (
          <BuchungsZeilen buchungen={buchungen} onWaehlen={setBearbeiteteBuchung} />
        )}

        {bearbeiteteBuchung && (
          <BuchungBearbeiten
            buchung={bearbeiteteBuchung}
            kategorien={kategorien}
            onFertig={() => {
              setBearbeiteteBuchung(null)
              neuLaden()
            }}
            onAbbrechen={() => setBearbeiteteBuchung(null)}
            onLoeschen={handleLoeschen}
          />
        )}
      </div>
      {budgetOffen && (
        <BudgetBearbeiten
          kategorie={kategorie}
          monat={monatAlsIso()}
          aktuellesBudget={budget}
          onFertig={() => {
            setBudgetOffen(false)
            neuLaden()
          }}
          onAbbrechen={() => setBudgetOffen(false)}
        />
      )}
    </>
  )
}
