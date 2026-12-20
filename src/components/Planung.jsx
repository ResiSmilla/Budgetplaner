import { useCallback, useEffect, useState } from 'react'
import { kategorienLaden } from '../lib/kategorien'
import { summenJeKategorieDesMonats } from '../lib/buchungen'
import { budgetsDesMonatsLaden } from '../lib/budgets'
import { fixkostenLaden } from '../lib/fixkosten'
import { ruecklagenLaden } from '../lib/ruecklagen'
import { fixkostenMonat, verfuegbaresMonatsbudget } from '../logik/budget'
import { formatBetrag, monatAlsIso } from '../logik/format'
import { BudgetBearbeiten } from './BudgetBearbeiten'

// Bildschirm 4 (Abschnitt 7): Einnahmen, Fixkosten, Sparraten, Rücklagen und
// die Verteilung des verfügbaren Betrags auf die variablen Kategorien, mit
// jederzeit sichtbarem unverteiltem Rest. Seit der Ausbaustufe-4-Nachbesserung
// (auf Wunsch der Nutzerin) die einzige Stelle mit der vollständigen
// Aufschlüsselung — die Startseite zeigt nur noch die drei wichtigsten Zahlen.
export function Planung({ onZurueck }) {
  const [kategorien, setKategorien] = useState([])
  const [budgets, setBudgets] = useState({})
  const [einnahmenGesamt, setEinnahmenGesamt] = useState(0)
  const [fixkosten, setFixkosten] = useState([])
  const [ruecklagen, setRuecklagen] = useState([])
  const [laedt, setLaedt] = useState(true)
  const [fehler, setFehler] = useState(null)
  const [version, setVersion] = useState(0)
  const [budgetKategorie, setBudgetKategorie] = useState(null)

  const neuLaden = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let abgebrochen = false
    setLaedt(true)
    const monat = monatAlsIso()
    Promise.all([
      kategorienLaden({ arten: ['variabel'] }),
      summenJeKategorieDesMonats(),
      budgetsDesMonatsLaden(monat),
      fixkostenLaden({ nurAktiv: true }),
      ruecklagenLaden(),
    ])
      .then(([geladeneKategorien, summen, geladeneBudgets, geladeneFixkosten, geladeneRuecklagen]) => {
        if (abgebrochen) return
        setKategorien(geladeneKategorien)
        setEinnahmenGesamt(summen.einnahmenGesamt)
        setBudgets(geladeneBudgets)
        setFixkosten(geladeneFixkosten)
        setRuecklagen(geladeneRuecklagen)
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
  }, [version])

  const monat = monatAlsIso()
  const fixkostenSumme = fixkostenMonat(
    fixkosten.filter((f) => f.kategorien?.art === 'fix'),
    monat
  )
  const sparratenSumme = fixkostenMonat(
    fixkosten.filter((f) => f.kategorien?.art === 'sparen'),
    monat
  )
  const ruecklagenZufuehrung = ruecklagen.reduce(
    (summe, r) => summe + Number(r.monatliche_zufuehrung || 0),
    0
  )
  const verfuegbar = verfuegbaresMonatsbudget({
    einnahmen: einnahmenGesamt,
    fixkosten: fixkostenSumme,
    sparraten: sparratenSumme,
    ruecklagenZufuehrung,
  })

  const summeBudgets = kategorien.reduce((summe, k) => summe + (budgets[k.id] ?? 0), 0)
  const unverteilt = verfuegbar - summeBudgets

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 py-6">
      <button onClick={onZurueck} className="text-sm text-slate-500">
        ‹ Zurück
      </button>

      <h2 className="text-lg font-semibold text-slate-900">Planung</h2>

      {fehler && <p className="text-sm text-red-600">{fehler}</p>}
      {laedt && <p className="text-sm text-slate-400">Wird geladen …</p>}

      <section className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-slate-500">Einnahmen</span>
          <span className="font-medium text-slate-900">{formatBetrag(einnahmenGesamt)}</span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="text-slate-500">Fixkosten</span>
          <span className="font-medium text-slate-900">− {formatBetrag(fixkostenSumme)}</span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="text-slate-500">Sparraten</span>
          <span className="font-medium text-slate-900">− {formatBetrag(sparratenSumme)}</span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="text-slate-500">Rücklagen-Zuführung</span>
          <span className="font-medium text-slate-900">
            − {formatBetrag(ruecklagenZufuehrung)}
          </span>
        </div>
        <div className="mt-3 border-t border-slate-100 pt-3" />
        <div className="flex items-center justify-between">
          <span className="text-slate-500">Verfügbar für variable Kategorien</span>
          <span className="font-medium text-slate-900">{formatBetrag(verfuegbar)}</span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="text-slate-500">Budgetziele insgesamt</span>
          <span className="font-medium text-slate-900">{formatBetrag(summeBudgets)}</span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="text-slate-500">Noch unverteilt</span>
          <span
            className={
              unverteilt < 0 ? 'font-medium text-red-600' : 'font-medium text-slate-900'
            }
          >
            {formatBetrag(unverteilt)}
          </span>
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-medium text-slate-500">Variable Kategorien</h3>

        {kategorien.length === 0 && !laedt && (
          <p className="text-sm text-slate-400">Noch keine variable Kategorie angelegt.</p>
        )}

        {kategorien.length > 0 && (
          <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
            {kategorien.map((kategorie) => (
              <li
                key={kategorie.id}
                className="flex items-center justify-between px-4 py-3 text-sm"
              >
                <span className="text-slate-900">{kategorie.name}</span>
                <button
                  onClick={() => setBudgetKategorie(kategorie)}
                  className="font-medium text-slate-500 underline"
                >
                  {budgets[kategorie.id] != null
                    ? formatBetrag(budgets[kategorie.id])
                    : 'Budget setzen'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {budgetKategorie && (
        <BudgetBearbeiten
          kategorie={budgetKategorie}
          monat={monat}
          aktuellesBudget={budgets[budgetKategorie.id] ?? null}
          onFertig={() => {
            setBudgetKategorie(null)
            neuLaden()
          }}
          onAbbrechen={() => setBudgetKategorie(null)}
        />
      )}
    </div>
  )
}
