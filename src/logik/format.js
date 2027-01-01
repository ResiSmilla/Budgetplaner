// Formatierungs- und Datumshilfen. Enthält bewusst keine Buchungs- oder
// Budget-Rechenlogik (die kommt ab Ausbaustufe 3 in eigene Module).

const waehrungsFormat = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
})

export function formatBetrag(betrag) {
  return waehrungsFormat.format(Number(betrag))
}

// Für Übersichten, in denen Cent nur stören: "1.234 €".
export function formatGanzeEuro(betrag) {
  return `${(Math.round(Number(betrag)) || 0).toLocaleString('de-DE')} €`
}

// Liest einen eingetippten Betrag in deutscher Schreibweise: "1234,56",
// "1.234,56", "1.234" und "1234.56" sind gültig. Alles andere liefert NaN,
// damit nie still ein falscher Betrag gespeichert wird.
export function betragLesen(text) {
  let t = String(text).replace(/[\s€]/g, '')
  if (/^-?\d{1,3}(\.\d{3})+(,\d*)?$/.test(t)) t = t.replace(/\./g, '')
  t = t.replace(',', '.')
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN
}

export function formatDatum(datumIso) {
  if (!datumIso) return ''
  const [jahr, monat, tag] = datumIso.split('-')
  return `${tag}.${monat}.${jahr}`
}

export function zuIsoDatum(datum) {
  const jahr = datum.getFullYear()
  const monat = String(datum.getMonth() + 1).padStart(2, '0')
  const tag = String(datum.getDate()).padStart(2, '0')
  return `${jahr}-${monat}-${tag}`
}

export function heuteAlsIso() {
  return zuIsoDatum(new Date())
}

// Format TT.MM.JJJJ direkt aus einem JS-Date (z. B. einem berechneten
// Hochrechnungsdatum), im Unterschied zu formatDatum, das ein ISO-Datum aus
// der Datenbank entgegennimmt.
export function formatJsDatum(datum) {
  const tag = String(datum.getDate()).padStart(2, '0')
  const monat = String(datum.getMonth() + 1).padStart(2, '0')
  const jahr = datum.getFullYear()
  return `${tag}.${monat}.${jahr}`
}

// Monat im Format YYYY-MM, passend für budgets.monat (Abschnitt 5).
export function monatAlsIso(datum = new Date()) {
  const jahr = datum.getFullYear()
  const monat = String(datum.getMonth() + 1).padStart(2, '0')
  return `${jahr}-${monat}`
}

// Format MM.JJJJ aus einem Monats-String YYYY-MM (z. B. fixkosten.laeuft_bis).
export function formatMonatKurz(monatIso) {
  if (!monatIso) return ''
  const [jahr, monat] = monatIso.split('-')
  return `${monat}.${jahr}`
}

const MONATSNAMEN = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
]

// Ausgeschriebener Monatsname aus einem Monats-String YYYY-MM, für Überschriften
// wie "Verfügbar für Dezember" in der Startansicht.
export function monatsname(monatIso) {
  if (!monatIso) return ''
  const monatIndex = Number(monatIso.slice(5, 7)) - 1
  return MONATSNAMEN[monatIndex] ?? monatIso
}

// Liefert den ersten und letzten Tag des Monats von `datum` (Default: heute)
// im Format YYYY-MM-DD, passend für Vergleiche mit der Spalte `datum`.
export function monatsspanneIso(datum = new Date()) {
  const jahr = datum.getFullYear()
  const monat = datum.getMonth()
  const ersterTag = new Date(jahr, monat, 1)
  const letzterTag = new Date(jahr, monat + 1, 0)
  return { von: zuIsoDatum(ersterTag), bis: zuIsoDatum(letzterTag) }
}
