// Zwischenspeicher der Kategorien-/Rücklagen-Auswahl für die Schnellerfassung
// (Abschnitt 4: "Einzige Ausnahme ist die Schnellerfassung: Sie muss auch ohne
// Verbindung funktionieren"). Ohne das hier könnte zwar eine Buchung offline
// in die Warteschlange gelegt werden, aber das Dropdown selbst hätte nichts
// zur Auswahl, weil das Laden der Kategorien ja ebenfalls eine Verbindung
// braucht. Nur für die Auswahlliste gedacht — Beträge, Budgets und Ist-Stände
// werden bewusst nicht zwischengespeichert, damit nirgendwo veraltete Zahlen
// angezeigt werden.
const SCHLUESSEL = 'budgetplaner-auswahl-cache'

export function auswahlSpeichern({ kategorien, ruecklagen, zuletztIds }) {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify({ kategorien, ruecklagen, zuletztIds }))
  } catch {
    // Kein Zwischenspeicher verfügbar (z. B. privater Modus) — dann
    // funktioniert nur die Offline-Auswahl nicht, der Rest bleibt unberührt.
  }
}

export function auswahlLaden() {
  try {
    const roh = localStorage.getItem(SCHLUESSEL)
    return roh ? JSON.parse(roh) : null
  } catch {
    return null
  }
}
