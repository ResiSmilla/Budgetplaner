import { buchungErstellen } from './buchungen'

// Ausbaustufe 5 (Abschnitt 4): "Einzige Ausnahme ist die Schnellerfassung: Sie
// muss auch ohne Verbindung funktionieren. Neue Buchungen werden lokal
// zwischengespeichert und beim nächsten Verbindungsaufbau übertragen."
//
// Gespeichert wird nur das, was buchungErstellen() wirklich braucht — Kategorie
// und Rücklage als einfache {id, art}-Objekte statt der vollen, zur Laufzeit
// geladenen Objekte, damit sich die Warteschlange als reines JSON in
// localStorage ablegen lässt.
const SCHLUESSEL = 'budgetplaner-offline-buchungen'

function laden() {
  try {
    const roh = localStorage.getItem(SCHLUESSEL)
    return roh ? JSON.parse(roh) : []
  } catch {
    return []
  }
}

function speichern(liste) {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(liste))
  } catch {
    // localStorage kann z. B. bei vollem Speicher fehlschlagen. Die Buchung
    // ist dann zwar nicht in der Warteschlange gesichert, aber das ruft den
    // Aufrufer nicht zum Absturz — er versucht es im Zweifel einfach erneut.
  }
}

export function warteschlangeGroesse() {
  return laden().length
}

export function warteschlangeHinzufuegen({ betrag, kategorie, ruecklage, datum, notiz, stichwoerter }) {
  const liste = laden()
  liste.push({
    betrag,
    kategorieId: kategorie?.id ?? null,
    kategorieArt: kategorie?.art ?? null,
    ruecklageId: ruecklage?.id ?? null,
    datum,
    notiz: notiz ?? '',
    stichwoerter: stichwoerter ?? [],
  })
  speichern(liste)
  return liste.length
}

// Überträgt wartende Buchungen der Reihe nach. Bricht beim ersten Fehler ab
// (z. B. Verbindung gleich wieder weg) und lässt den Rest stehen — bereits
// übertragene Einträge werden sofort aus der Warteschlange entfernt, damit bei
// einem späteren Abbruch nichts doppelt gebucht wird.
async function nacheinanderUebertragen() {
  let liste = laden()
  while (liste.length > 0) {
    const eintrag = liste[0]
    try {
      await buchungErstellen({
        betrag: eintrag.betrag,
        kategorie: eintrag.kategorieId
          ? { id: eintrag.kategorieId, art: eintrag.kategorieArt }
          : null,
        ruecklage: eintrag.ruecklageId ? { id: eintrag.ruecklageId } : null,
        datum: eintrag.datum,
        notiz: eintrag.notiz,
        stichwoerter: eintrag.stichwoerter,
      })
    } catch {
      break
    }
    liste = liste.slice(1)
    speichern(liste)
  }
  return liste.length
}

// App.jsx hört inzwischen auf mehrere Ereignisse ("online", "focus",
// "visibilitychange"), die beim Wiederherstellen der Verbindung auch fast
// gleichzeitig feuern können. Ohne diese Sperre würden zwei gleichzeitige
// Aufrufe denselben wartenden Eintrag doppelt übertragen — genau das, was die
// zentrale Verarbeitung an einer einzigen Stelle eigentlich verhindern soll.
// Läuft bereits eine Übertragung, wartet ein zweiter Aufruf einfach auf deren
// Ergebnis, statt selbst noch einmal von vorne zu beginnen.
let laufendesVersprechen = null

export function warteschlangeVerarbeiten() {
  if (!laufendesVersprechen) {
    laufendesVersprechen = nacheinanderUebertragen().finally(() => {
      laufendesVersprechen = null
    })
  }
  return laufendesVersprechen
}
