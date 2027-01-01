// Ausbaustufe 6 (Abschnitt 8): Aufbau und Prüfung der Sicherungsdatei.
// Reine Logik ohne Datenbank- oder Browserzugriff, damit sie testbar bleibt.

const FORMAT = 'budgetplaner-sicherung'
const VERSION = 1

// Alle neun Tabellen aus Abschnitt 5, mit Anzeigename für die Vorschau.
export const TABELLEN = {
  konten: 'Konten',
  kategorien: 'Kategorien',
  ruecklagen: 'Rücklagen',
  fixkosten: 'Fixkosten und Sparraten',
  fixbetraege: 'Beträge zu Fixkosten',
  budgets: 'Budgets',
  buchungen: 'Buchungen',
  sparziele: 'Sparziele',
  vermoegen: 'Vermögen',
}

const VERWEISE = [
  ['ruecklagen', 'kategorie_id', 'kategorien'],
  ['fixkosten', 'kategorie_id', 'kategorien'],
  ['fixbetraege', 'fixkosten_id', 'fixkosten'],
  ['budgets', 'kategorie_id', 'kategorien'],
  ['buchungen', 'kategorie_id', 'kategorien'],
  ['buchungen', 'konto_id', 'konten'],
  ['buchungen', 'ruecklage_id', 'ruecklagen'],
  ['sparziele', 'konto_id', 'konten'],
  ['sparziele', 'ruecklage_id', 'ruecklagen'],
]

// Neben der id gibt es Tabellen, in denen eine Kombination nur einmal
// vorkommen darf (z. B. ein Budget je Monat und Kategorie).
const EINDEUTIG = {
  fixbetraege: (z) => `${z.fixkosten_id}|${z.gueltig_ab}`,
  budgets: (z) => `${z.monat}|${z.kategorie_id}`,
  vermoegen: (z) => `${z.monat}|${z.position}`,
}

export function sicherungErstellen(tabellen, jetzt = new Date()) {
  return { format: FORMAT, version: VERSION, erstellt_am: jetzt.toISOString(), tabellen }
}

// Liest den Dateiinhalt und wirft bei Problemen einen verständlichen Fehler,
// bevor irgendetwas an die Datenbank geht.
export function sicherungLesen(text) {
  let datei
  try {
    datei = JSON.parse(text)
  } catch {
    throw new Error('Die Datei ist keine gültige Sicherung oder unvollständig.')
  }
  if (datei?.format !== FORMAT || !datei.tabellen) {
    throw new Error('Das ist keine Sicherungsdatei des Budgetplaners.')
  }
  if (!Number.isInteger(datei.version) || datei.version < 1) {
    throw new Error('Die Versionsnummer der Sicherung fehlt oder ist ungültig.')
  }
  if (datei.version > VERSION) {
    throw new Error(
      'Die Sicherung stammt aus einer neueren Version des Budgetplaners. Bitte die App neu laden.'
    )
  }

  const ids = {}
  for (const [tabelle, name] of Object.entries(TABELLEN)) {
    const zeilen = datei.tabellen[tabelle]
    if (!Array.isArray(zeilen)) {
      throw new Error(`Die Sicherung ist unvollständig: „${name}“ fehlt.`)
    }
    if (zeilen.some((z) => !z?.id)) {
      throw new Error(`Die Sicherung ist beschädigt: Einträge in „${name}“ sind unvollständig.`)
    }
    ids[tabelle] = new Set(zeilen.map((z) => z.id))
  }
  for (const [tabelle, spalte, ziel] of VERWEISE) {
    if (datei.tabellen[tabelle].some((z) => z[spalte] && !ids[ziel].has(z[spalte]))) {
      throw new Error(
        `Die Sicherung ist beschädigt: „${TABELLEN[tabelle]}“ verweist auf fehlende Einträge in „${TABELLEN[ziel]}“.`
      )
    }
  }
  return datei
}

// Vorschau: je Tabelle die Anzahl in der Datei, davon neu, und aktuell in der App.
export function sicherungVergleichen(dateiTabellen, aktuelleTabellen) {
  return Object.entries(TABELLEN).map(([tabelle, name]) => {
    const aktuell = aktuelleTabellen[tabelle]
    const ids = new Set(aktuell.map((z) => z.id))
    const schluessel = EINDEUTIG[tabelle]
    const belegt = new Set(schluessel ? aktuell.map(schluessel) : [])
    const neu = dateiTabellen[tabelle].filter(
      (z) => !ids.has(z.id) && !(schluessel && belegt.has(schluessel(z)))
    ).length
    return { tabelle, name, inDatei: dateiTabellen[tabelle].length, neu, aktuell: aktuell.length }
  })
}

// Abschnitt 8: Hinweis, "wenn der letzte Export mehr als 30 Tage zurückliegt".
// Wurde noch nie exportiert, ist der Hinweis ebenfalls fällig.
export function exportFaellig(letzterExport, jetzt = new Date()) {
  if (!letzterExport) return true
  return jetzt - new Date(letzterExport) > 30 * 24 * 60 * 60 * 1000
}
