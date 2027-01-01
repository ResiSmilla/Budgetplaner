import { supabase } from './supabase'
import { TABELLEN, sicherungErstellen } from '../logik/sicherung'

// Supabase liefert höchstens 1.000 Zeilen je Abfrage und kürzt längere
// Ergebnisse ohne Fehlermeldung. Deshalb seitenweise laden und am Ende gegen
// die tatsächliche Anzahl prüfen, damit nie eine unvollständige Sicherung entsteht.
const SEITE = 1000

async function tabelleLaden(tabelle) {
  const zeilen = []
  let anzahl = null
  do {
    const { data, error, count } = await supabase
      .from(tabelle)
      .select('*', { count: 'exact' })
      .order('id')
      .range(zeilen.length, zeilen.length + SEITE - 1)
    if (error) throw error
    anzahl = count
    if (data.length === 0) break
    zeilen.push(...data)
  } while (zeilen.length < anzahl)

  if (zeilen.length !== anzahl) {
    throw new Error(`„${TABELLEN[tabelle]}“ konnte nicht vollständig geladen werden.`)
  }
  return zeilen
}

export async function alleTabellenLaden() {
  const namen = Object.keys(TABELLEN)
  const inhalte = await Promise.all(namen.map(tabelleLaden))
  return Object.fromEntries(namen.map((name, i) => [name, inhalte[i]]))
}

export function alsDatei(tabellen, zusatz = '') {
  const jetzt = new Date()
  const zwei = (n) => String(n).padStart(2, '0')
  const stempel =
    `${jetzt.getFullYear()}-${zwei(jetzt.getMonth() + 1)}-${zwei(jetzt.getDate())}` +
    `_${zwei(jetzt.getHours())}-${zwei(jetzt.getMinutes())}`
  return new File(
    [JSON.stringify(sicherungErstellen(tabellen, jetzt), null, 2)],
    `budgetplaner-sicherung${zusatz}-${stempel}.json`,
    { type: 'application/json' }
  )
}

// Auf iPhone und iPad führt ein normaler Download in einer installierten App
// oft in eine Vorschau ohne Zurück-Knopf. Dort wird das Teilen-Menü genutzt
// ("In Dateien sichern"), das aber einen eigenen Fingertipp verlangt.
export function brauchtTeilenMenue(datei) {
  const istApple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  return istApple && !!navigator.canShare?.({ files: [datei] })
}

export async function dateiSpeichern(datei) {
  if (brauchtTeilenMenue(datei)) {
    await navigator.share({ files: [datei] })
    return
  }
  const adresse = URL.createObjectURL(datei)
  const link = document.createElement('a')
  link.href = adresse
  link.download = datei.name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(adresse), 60000)
}

// Der Zeitpunkt des letzten Exports steht am Anmeldekonto statt im Browser:
// So zählt ein Export am Rechner auch auf dem Handy, ohne zusätzliche Tabelle.
export async function letztenExportLaden() {
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  return data.user.user_metadata?.letzter_export ?? null
}

export async function letztenExportMerken() {
  const zeitpunkt = new Date().toISOString()
  const { error } = await supabase.auth.updateUser({ data: { letzter_export: zeitpunkt } })
  if (error) throw error
  return zeitpunkt
}

// Liefert je Tabelle die Anzahl der eingefügten Einträge.
export async function sicherungEinspielen(tabellen, { ersetzen }) {
  const { data, error } = await supabase.rpc('sicherung_einspielen', { tabellen, ersetzen })
  if (error?.code === 'PGRST202') {
    throw new Error(
      'In Supabase fehlt noch der einmalige Einrichtungsschritt für den Import. Es wurde nichts verändert.'
    )
  }
  if (error?.code) {
    // Die Datenbank hat abgelehnt und dabei alles zurückgenommen.
    throw new Error(`Das Einspielen hat nicht geklappt, es wurde nichts verändert. (${error.message})`)
  }
  if (error) {
    // Keine Antwort erhalten: offen, ob die Datenbank schon fertig war.
    throw new Error(
      'Die Verbindung ist abgebrochen. Bitte die Datei erneut auswählen und in der Übersicht prüfen, ob sie schon eingespielt ist.'
    )
  }
  return data
}
