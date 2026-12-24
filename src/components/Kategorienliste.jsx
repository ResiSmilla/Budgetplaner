import { useCallback, useEffect, useState } from 'react'
import { kategorienLaden } from '../lib/kategorien'
import { summenJeKategorieDesMonats } from '../lib/buchungen'
import { budgetsDesMonatsLaden } from '../lib/budgets'
import { fixkostenLaden } from '../lib/fixkosten'
import { ruecklagenLaden } from '../lib/ruecklagen'
import {
  hochrechnung,
  ampelFarbe,
  fixkostenMonat,
  summeJeGruppe,
  verfuegbaresMonatsbudget,
} from '../logik/budget'
import { formatBetrag, formatJsDatum, monatAlsIso, monatsname } from '../logik/format'
import { BudgetBearbeiten } from './BudgetBearbeiten'
import { ExportHinweis } from './ExportHinweis'

// Die Startansicht: Kategorie ist Navigation, nicht Filter (Abschnitt 3 der
// Spezifikation). Variable Kategorien bekommen seit Ausbaustufe 3 einen
// Fortschrittsbalken mit Ampel und Hochrechnungshinweis; Einnahme-Kategorien
// bleiben eine einfache Navigationsliste, da Budgets nur für "variabel" gelten.
// Die Schnellerfassung ist seit der Ausbaustufe-4-Nachbesserung ein eigener
// Bildschirm ("Buchungen", siehe Buchungen.jsx) und nicht mehr hier fest
// verankert — auf Wunsch der Nutzerin für eine übersichtlichere Startseite.
// Die ausführliche Aufschlüsselung (Fixkosten, Sparraten, Rücklagen,
// Budgetziele insgesamt) steht aus demselben Grund jetzt in Planung.jsx.
const AMPEL_FARBEN = {
  gruen: 'bg-emerald-500',
  gelb: 'bg-amber-400',
  rot: 'bg-red-500',
}

export function Kategorienliste({ onKategorieWaehlen, onSicherungOeffnen }) {
  const [kategorien, setKategorien] = useState([])
  const [ausgabenJeKategorie, setAusgabenJeKategorie] = useState({})
  const [einnahmenGesamt, setEinnahmenGesamt] = useState(0)
  const [budgets, setBudgets] = useState({})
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
    Promise.all([
      kategorienLaden({ arten: ['variabel', 'einnahme'] }),
      summenJeKategorieDesMonats(),
      budgetsDesMonatsLaden(monatAlsIso()),
      fixkostenLaden({ nurAktiv: true }),
      ruecklagenLaden(),
    ])
      .then(([geladeneKategorien, summen, geladeneBudgets, geladeneFixkosten, geladeneRuecklagen]) => {
        if (abgebrochen) return
        setKategorien(geladeneKategorien)
        setAusgabenJeKategorie(summen.ausgabenJeKategorie)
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

  // Alphabetisch statt nach der versteckten Anlage-Reihenfolge (Wunsch der
  // Nutzerin, wie schon in der Kategorienverwaltung) — eine feste, vorhersagbare
  // Reihenfolge erleichtert das Wiederfinden einer Kategorie beim Navigieren
  // (Abschnitt 3: "Kategorie ist Navigation, nicht Filter"). Welche Kategorie
  // gerade Aufmerksamkeit braucht, zeigt ohnehin schon der farbige Balken, ganz
  // unabhängig von der Position in der Liste.
  const variableKategorien = kategorien
    .filter((k) => k.art === 'variabel')
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
  const einnahmeKategorien = kategorien
    .filter((k) => k.art === 'einnahme')
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))

  // Seit Ausbaustufe 4 fließen echte Fixkosten, Sparraten und Rücklagen in
  // diese Formel ein (Abschnitt 6: "Verfügbares Monatsbudget = Einnahmen −
  // Fixkosten − Sparraten − Rücklagenzuführung").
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
  const verfuegbarFuerVariable = verfuegbaresMonatsbudget({
    einnahmen: einnahmenGesamt,
    fixkosten: fixkostenSumme,
    sparraten: sparratenSumme,
    ruecklagenZufuehrung,
  })

  // Seit der Nachbesserung bleibt auf der Startseite nur die reine variable
  // Seite übrig: Die ausführliche Aufschlüsselung (einzeln nach Fixkosten,
  // Sparraten, Rücklagen, Budgetziele insgesamt) steht jetzt im
  // Planungsbildschirm. Hier reicht die zusammengezählte Summe, damit die
  // Nutzerin sieht, wie sie sich über die Monate verändert (die
  // Finanzierungsrate steigt mit dem Baufortschritt).
  const fixkostenGesamtSumme = fixkostenSumme + sparratenSumme + ruecklagenZufuehrung
  const summeIstVariabel = variableKategorien.reduce(
    (summe, k) => summe + (ausgabenJeKategorie[k.id] ?? 0),
    0
  )

  // Reine Übersichtszahl auf Wunsch der Nutzerin: Fixkosten/Sparraten und
  // variable Ist-Ausgaben nach Gruppe zusammengezählt (kein Budgetbalken,
  // siehe Kommentar bei summeJeGruppe in budget.js).
  const gruppenSummen = summeJeGruppe({
    fixkostenPositionen: fixkosten,
    variableKategorien,
    ausgabenJeKategorie,
    monat,
  })
  const gruppenNamen = Object.keys(gruppenSummen).sort((a, b) => a.localeCompare(b, 'de'))

  // Gesamtbalken: "Verfügbar für variable Kategorien" als Budget betrachtet,
  // die tatsächlichen variablen Ausgaben als Ist.
  const gesamtFarbe = ampelFarbe({
    ist: summeIstVariabel,
    budget: verfuegbarFuerVariable,
    prognose: null,
  })
  const gesamtBreite =
    verfuegbarFuerVariable > 0
      ? Math.min(100, (summeIstVariabel / verfuegbarFuerVariable) * 100)
      : 0

  return (
    <>
      <div className="mx-auto max-w-md space-y-6 px-4 py-6">
        <section className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">
              Fixkosten {monatsname(monat)}
              <span className="block text-xs text-slate-400">inkl. Sparraten &amp; Rücklagen</span>
            </span>
            <span className="font-medium text-slate-900">
              {formatBetrag(fixkostenGesamtSumme)}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-slate-500">Verfügbar für {monatsname(monat)}</span>
            <span className="font-medium text-slate-900">
              {formatBetrag(verfuegbarFuerVariable)}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-slate-500">Bisher ausgegeben</span>
            <span className="font-medium text-slate-900">{formatBetrag(summeIstVariabel)}</span>
          </div>

          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${AMPEL_FARBEN[gesamtFarbe] ?? 'bg-slate-300'}`}
              style={{ width: `${gesamtBreite}%` }}
            />
          </div>

          <p className="mt-2 text-xs text-slate-400">
            Die ausführliche Aufschlüsselung (Fixkosten, Sparraten, Rücklagen, Budgetziele)
            steht jetzt unter "Planung".
          </p>
        </section>

        <ExportHinweis onOeffnen={onSicherungOeffnen} />

        <section>
          <h2 className="mb-3 text-sm font-medium text-slate-500">Nach Bereich</h2>
          <p className="mb-2 text-xs text-slate-400">
            Reine Übersicht: Fixkosten/Sparraten und variable Ausgaben einer Gruppe
            zusammengezählt, ohne eigenen Budgetbalken.
          </p>

          {!laedt && gruppenNamen.length === 0 && (
            <p className="text-sm text-slate-400">
              Noch keine Kategorie einer Gruppe zugeordnet. Das lässt sich in den
              Einstellungen nachtragen.
            </p>
          )}

          {gruppenNamen.length > 0 && (
            <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
              {gruppenNamen.map((gruppe) => (
                <li
                  key={gruppe}
                  className="flex items-center justify-between px-4 py-3 text-sm"
                >
                  <span className="text-slate-900">{gruppe}</span>
                  <span className="font-medium text-slate-900">
                    {formatBetrag(gruppenSummen[gruppe])}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-sm font-medium text-slate-500">Kategorien</h2>

          {laedt && <p className="text-sm text-slate-400">Wird geladen …</p>}
          {fehler && <p className="text-sm text-red-600">{fehler}</p>}

          {!laedt && kategorien.length === 0 && (
            <p className="text-sm text-slate-400">
              Noch keine Kategorien angelegt. Geh oben auf das Zahnrad, um welche anzulegen.
            </p>
          )}

          {variableKategorien.length > 0 && (
            <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
              {variableKategorien.map((kategorie) => {
                const ist = ausgabenJeKategorie[kategorie.id] ?? 0
                const budget = budgets[kategorie.id] ?? null
                const hoch = budget != null ? hochrechnung({ ist, budget }) : null
                const farbe =
                  budget != null ? ampelFarbe({ ist, budget, prognose: hoch?.prognose }) : null
                const breite = budget ? Math.min(100, (ist / budget) * 100) : 0

                return (
                  <li key={kategorie.id} className="px-4 py-3 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <button
                        onClick={() => onKategorieWaehlen(kategorie)}
                        className="flex-1 text-left font-medium text-slate-900 hover:underline"
                      >
                        {kategorie.name}
                      </button>
                      <button
                        onClick={() => setBudgetKategorie(kategorie)}
                        className="shrink-0 text-xs text-slate-400 underline"
                      >
                        Budget
                      </button>
                    </div>

                    {budget != null ? (
                      <>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${AMPEL_FARBEN[farbe] ?? 'bg-slate-300'}`}
                            style={{ width: `${breite}%` }}
                          />
                        </div>
                        <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
                          <span>
                            {formatBetrag(ist)} von {formatBetrag(budget)}
                          </span>
                          {hoch?.erschoepftAm && (
                            <span className="text-amber-600">
                              reicht bis {formatJsDatum(hoch.erschoepftAm)}
                            </span>
                          )}
                        </div>
                      </>
                    ) : (
                      <p className="mt-1 text-xs text-slate-400">Noch kein Budget hinterlegt</p>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          {einnahmeKategorien.length > 0 && (
            <ul className="mt-3 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
              {einnahmeKategorien.map((kategorie) => (
                <li key={kategorie.id}>
                  <button
                    onClick={() => onKategorieWaehlen(kategorie)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-slate-50"
                  >
                    <span>{kategorie.name}</span>
                    <span className="text-slate-400">›</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {budgetKategorie && (
        <BudgetBearbeiten
          kategorie={budgetKategorie}
          monat={monatAlsIso()}
          aktuellesBudget={budgets[budgetKategorie.id] ?? null}
          onFertig={() => {
            setBudgetKategorie(null)
            neuLaden()
          }}
          onAbbrechen={() => setBudgetKategorie(null)}
        />
      )}
    </>
  )
}
