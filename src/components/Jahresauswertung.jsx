import { Fragment, useEffect, useState } from 'react'
import { auswertungLaden } from '../lib/auswertung'
import { jahresauswertung } from '../logik/auswertung'
import { formatBetrag, heuteAlsIso, monatsname } from '../logik/format'
import { AuswertungDiagramm } from './AuswertungDiagramm'

const ZELLE = 'whitespace-nowrap px-3 py-2 text-right tabular-nums'
const ERSTE = 'sticky left-0 min-w-40 max-w-48 px-3 py-2 text-left'
const farbe = (wert) => (wert < 0 ? 'text-bordeaux' : 'text-gut')

export function Jahresauswertung() {
  const heute = heuteAlsIso()
  const [jahr, setJahr] = useState(heute.slice(0, 4))
  const [daten, setDaten] = useState(null)
  const [fehler, setFehler] = useState(null)

  useEffect(() => {
    let abgebrochen = false
    auswertungLaden(jahr)
      .then((geladen) => {
        if (abgebrochen) return
        setFehler(null)
        setDaten(geladen)
      })
      .catch((e) => {
        if (!abgebrochen) setFehler(e.message)
      })
    return () => {
      abgebrochen = true
    }
  }, [jahr])

  const ergebnis = daten?.jahr === jahr ? jahresauswertung({ ...daten, heute }) : null
  const knopf =
    'h-10 w-10 rounded-md border border-rand bg-karte text-lg text-tinte hover:bg-flaeche disabled:opacity-40'

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <button
          aria-label="Vorheriges Jahr"
          className={knopf}
          onClick={() => setJahr(String(jahr - 1))}
        >
          ‹
        </button>
        <span aria-live="polite" className="w-16 text-center font-medium text-tinte">
          {jahr}
        </span>
        <button
          aria-label="Nächstes Jahr"
          className={knopf}
          disabled={jahr >= heute.slice(0, 4)}
          onClick={() => setJahr(String(Number(jahr) + 1))}
        >
          ›
        </button>
      </div>

      {fehler && (
        <p role="alert" className="text-sm text-bordeaux">
          {fehler}
        </p>
      )}
      {!ergebnis && !fehler && <p className="text-sm text-leise">Wird geladen …</p>}
      {ergebnis?.anzahl === 0 && (
        <p className="text-sm text-leise">Für {jahr} ist nichts gebucht.</p>
      )}
      {ergebnis?.anzahl > 0 && <Ergebnis ergebnis={ergebnis} />}
    </div>
  )
}

function Ergebnis({ ergebnis }) {
  const { einnahmen, ausgaben, uebrig, gelegt, bereiche, gruppen, anzahl, anteilFixkosten } =
    ergebnis
  return (
    <>
      <section className="space-y-4 rounded-lg bg-karte p-4">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Kennzahl name="Einnahmen" zeile={einnahmen} />
          <Kennzahl name="Ausgaben und Sparraten" zeile={ausgaben} />
          <Kennzahl name="Übrig" zeile={uebrig} klasse={farbe(uebrig.summe)} />
        </dl>
        <AuswertungDiagramm auswertung={ergebnis} />
        <p className="text-sm text-leise">
          Durchschnitt über {anzahl === 1 ? 'einen Monat' : `${anzahl} Monate`} mit Buchungen.
          {anteilFixkosten != null &&
            ` Fixkosten machen ${anteilFixkosten.toLocaleString('de-DE', { maximumFractionDigits: 0 })} % der Einnahmen aus.`}
        </p>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-tinte">Monat für Monat</h3>
        <Tabelle ergebnis={ergebnis} erste="Bereich">
          <Reihe zeile={einnahmen} belegt={ergebnis.belegt} />
          {bereiche.map((b) => (
            <Reihe key={b.name} zeile={b} belegt={ergebnis.belegt} />
          ))}
          <Reihe zeile={uebrig} belegt={ergebnis.belegt} stark faerben />
          <Reihe zeile={gelegt} belegt={ergebnis.belegt} />
        </Tabelle>
        <p className="text-sm text-leise">
          „Übrig“ sind die Einnahmen abzüglich aller Ausgaben und Sparraten. „In Töpfe gelegt“ ist
          dabei nicht abgezogen, denn dieses Geld liegt noch auf deinen Konten.
        </p>
      </section>

      <Gruppentabelle ergebnis={ergebnis} gruppen={gruppen} />
    </>
  )
}

function Gruppentabelle({ ergebnis, gruppen }) {
  const [offen, setOffen] = useState(() => new Set())
  function umschalten(name) {
    const neu = new Set(offen)
    if (!neu.delete(name)) neu.add(name)
    setOffen(neu)
  }
  const alleOffen = offen.size === gruppen.length
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-tinte">Nach Gruppen und Kategorien</h3>
        <button
          onClick={() => setOffen(alleOffen ? new Set() : new Set(gruppen.map((g) => g.name)))}
          className="py-1 text-sm text-leise underline"
        >
          {alleOffen ? 'alle zuklappen' : 'alle aufklappen'}
        </button>
      </div>
      <Tabelle ergebnis={ergebnis} erste="Gruppe">
        {gruppen.map((g) => (
          <Fragment key={g.name}>
            <Reihe
              zeile={g}
              belegt={ergebnis.belegt}
              stark
              aufgeklappt={offen.has(g.name)}
              onKlick={() => umschalten(g.name)}
            />
            {offen.has(g.name) &&
              g.posten.map((p) => (
                <Reihe key={p.name} zeile={p} belegt={ergebnis.belegt} eingerueckt />
              ))}
          </Fragment>
        ))}
      </Tabelle>
      <p className="text-sm text-leise">
        Tippe auf eine Gruppe, um ihre Kategorien und Töpfe zu sehen. Auf dem Handy lässt sich die
        Tabelle seitlich wischen.
      </p>
    </section>
  )
}

// Summe und Schnitt stehen vor den Monaten, damit sie auf dem Handy ohne
// Wischen sichtbar sind.
function Tabelle({ ergebnis, erste, children }) {
  return (
    <div className="overflow-x-auto rounded-lg bg-karte">
      <table className="w-full text-sm text-leise">
        <thead>
          <tr className="border-b border-rand text-leise">
            <th className={`${ERSTE} bg-karte font-medium`}>{erste}</th>
            <th className={`${ZELLE} font-medium`}>Schnitt</th>
            <th className={`${ZELLE} font-medium`}>Summe</th>
            {ergebnis.monate.map((m) => (
              <th key={m} className={`${ZELLE} font-medium`}>
                {monatsname(m)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

function Reihe({ zeile, belegt, stark, faerben, eingerueckt, aufgeklappt, onKlick }) {
  const grund = stark ? 'bg-flaeche' : 'bg-karte'
  const klasse = (wert) => `${ZELLE} ${faerben ? farbe(wert) : ''}`
  return (
    <tr className={`border-b border-linie ${grund} ${stark ? 'font-semibold text-tinte' : ''}`}>
      <th
        className={`${ERSTE} ${grund} ${stark ? 'font-semibold' : 'font-normal'} ${eingerueckt ? 'pl-7' : ''}`}
      >
        {onKlick ? (
          <button onClick={onKlick} aria-expanded={aufgeklappt} className="text-left font-semibold">
            {aufgeklappt ? '▾' : '▸'} {zeile.name}
          </button>
        ) : (
          zeile.name
        )}
      </th>
      <td className={klasse(zeile.schnitt)}>{formatBetrag(zeile.schnitt)}</td>
      <td className={klasse(zeile.summe)}>{formatBetrag(zeile.summe)}</td>
      {zeile.werte.map((wert, m) => (
        <td key={m} className={klasse(wert)}>
          {belegt[m] ? formatBetrag(wert) : '–'}
        </td>
      ))}
    </tr>
  )
}

function Kennzahl({ name, zeile, klasse = 'text-tinte' }) {
  return (
    <div>
      <dt className="text-sm text-leise">{name}</dt>
      <dd>
        <span className={`text-xl font-semibold ${klasse}`}>{formatBetrag(zeile.summe)}</span>
        <span className="block text-sm text-leise">
          im Schnitt {formatBetrag(zeile.schnitt)} im Monat
        </span>
      </dd>
    </div>
  )
}
