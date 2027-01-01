import { useEffect, useRef, useState } from 'react'
import {
  alleTabellenLaden,
  alsDatei,
  brauchtTeilenMenue,
  dateiSpeichern,
  letztenExportLaden,
  letztenExportMerken,
  sicherungEinspielen,
} from '../lib/sicherung'
import { sicherungLesen, sicherungVergleichen } from '../logik/sicherung'
import { warteschlangeGroesse, warteschlangeVerarbeiten } from '../lib/offlineWarteschlange'
import { fixkostenAutomatischBuchen } from '../lib/fixkosten'
import { formatJsDatum } from '../logik/format'

const KNOPF_HAUPT = 'knopf'
const KNOPF_NEBEN = 'knopf-neben'
const KNOPF_GEFAHR = 'knopf bg-bordeaux-knopf'

function summe(objekt) {
  return Object.values(objekt).reduce((s, n) => s + n, 0)
}

function eintraege(anzahl) {
  return anzahl === 1 ? '1 Eintrag' : `${anzahl.toLocaleString('de-DE')} Einträge`
}

// Ausbaustufe 6 (Abschnitt 8): Export und Import als JSON.
export function Datensicherung() {
  const [letzterExport, setLetzterExport] = useState(null)
  const [beschaeftigt, setBeschaeftigt] = useState(false)
  const [fehler, setFehler] = useState(null)
  const [meldung, setMeldung] = useState(null)
  // Fertige Datei, die auf dem iPhone noch auf den Fingertipp zum Speichern wartet.
  const [wartendeDatei, setWartendeDatei] = useState(null)
  // { sicherung, vergleich } nach Auswahl einer Datei
  const [vorschau, setVorschau] = useState(null)
  // Ablauf beim Ersetzen: null → 'sichern' (nur iPhone) → 'bestaetigen'
  const [ersetzenSchritt, setErsetzenSchritt] = useState(null)
  const dateiFeld = useRef(null)

  useEffect(() => {
    letztenExportLaden()
      .then(setLetzterExport)
      .catch(() => {})
  }, [])

  // Gemeinsamer Rahmen: sperrt die Knöpfe und zeigt Fehler einheitlich an.
  async function ausfuehren(aufgabe) {
    setBeschaeftigt(true)
    setFehler(null)
    setMeldung(null)
    try {
      await aufgabe()
    } catch (e) {
      // Teilen-Menü geschlossen, ohne zu speichern: kein Fehler.
      if (e.name !== 'AbortError') setFehler(e.message)
    } finally {
      setBeschaeftigt(false)
    }
  }

  // Offline erfasste Buchungen liegen nur auf diesem Gerät. Sie müssen zuerst
  // übertragen sein, sonst fehlen sie im Export oder verlieren beim Ersetzen
  // ihre Kategorie.
  async function warteschlangeLeeren() {
    if (warteschlangeGroesse() === 0) return
    if ((await warteschlangeVerarbeiten()) > 0) {
      throw new Error(
        'Es gibt noch nicht übertragene Buchungen auf diesem Gerät. Bitte mit Internetverbindung erneut versuchen.'
      )
    }
  }

  async function exportAbschliessen(datei) {
    await dateiSpeichern(datei)
    setWartendeDatei(null)
    setMeldung(`Sicherung erstellt: ${datei.name}`)
    // Die Datei ist da, auch wenn sich nur das Datum nicht merken lässt.
    await letztenExportMerken()
      .then(setLetzterExport)
      .catch(() => {})
  }

  const handleExport = () =>
    ausfuehren(async () => {
      await warteschlangeLeeren()
      const datei = alsDatei(await alleTabellenLaden())
      if (brauchtTeilenMenue(datei)) setWartendeDatei(datei)
      else await exportAbschliessen(datei)
    })

  function importZuruecksetzen() {
    setVorschau(null)
    setErsetzenSchritt(null)
    setWartendeDatei(null)
  }

  const handleDateiGewaehlt = (ereignis) => {
    const datei = ereignis.target.files[0]
    ereignis.target.value = '' // dieselbe Datei darf erneut gewählt werden
    if (!datei) return
    importZuruecksetzen()
    ausfuehren(async () => {
      const sicherung = sicherungLesen(await datei.text())
      await warteschlangeLeeren()
      const vergleich = sicherungVergleichen(sicherung.tabellen, await alleTabellenLaden())
      setVorschau({ sicherung, vergleich })
    })
  }

  const handleErsetzenVorbereiten = () =>
    ausfuehren(async () => {
      await warteschlangeLeeren()
      const datei = alsDatei(await alleTabellenLaden(), '-vor-import')
      if (brauchtTeilenMenue(datei)) {
        setWartendeDatei(datei)
        setErsetzenSchritt('sichern')
      } else {
        await dateiSpeichern(datei)
        setErsetzenSchritt('bestaetigen')
      }
    })

  const handleVorImportSpeichern = () =>
    ausfuehren(async () => {
      await dateiSpeichern(wartendeDatei)
      setWartendeDatei(null)
      setErsetzenSchritt('bestaetigen')
    })

  const handleEinspielen = (ersetzen) =>
    ausfuehren(async () => {
      await warteschlangeLeeren()
      const eingefuegt = await sicherungEinspielen(vorschau.sicherung.tabellen, { ersetzen })
      importZuruecksetzen()
      setMeldung(
        ersetzen
          ? `Sicherung eingespielt: ${eintraege(summe(eingefuegt))} wiederhergestellt.`
          : `Sicherung ergänzt: ${eintraege(summe(eingefuegt))} hinzugefügt.`
      )
      // Seit der Sicherung fällig gewordene Fixkosten gleich nachbuchen, wie
      // sonst beim Öffnen der App.
      await fixkostenAutomatischBuchen().catch(() => {})
    })

  const neuGesamt = vorschau?.vergleich.reduce((s, z) => s + z.neu, 0) ?? 0
  const aktuellGesamt = vorschau?.vergleich.reduce((s, z) => s + z.aktuell, 0) ?? 0
  const dateiGesamt = vorschau?.vergleich.reduce((s, z) => s + z.inDatei, 0) ?? 0

  return (
    <div className="space-y-6">
      {fehler && (
        <p
          role="alert"
          className="rounded-md border border-bordeaux bg-bordeaux-hell px-4 py-3 text-sm text-bordeaux"
        >
          {fehler}
        </p>
      )}
      {meldung && (
        <p
          role="status"
          className="rounded-md border border-gut bg-gut-hell px-4 py-3 text-sm break-words text-gut"
        >
          ✓ {meldung}
        </p>
      )}

      <section className="space-y-3 rounded-lg bg-karte p-4">
        <h3 className="text-sm font-medium text-tinte">Sicherung erstellen</h3>
        <p className="text-sm text-leise">
          Speichert alle Daten in einer Datei. Sie enthält deine Finanzdaten unverschlüsselt, also
          nur an einem privaten Ort ablegen.
        </p>
        <p className="text-sm text-leise">
          Letzte Sicherung:{' '}
          {letzterExport ? formatJsDatum(new Date(letzterExport)) : 'noch keine bekannt'}
        </p>
        {wartendeDatei && !ersetzenSchritt ? (
          <button
            onClick={() => ausfuehren(() => exportAbschliessen(wartendeDatei))}
            disabled={beschaeftigt}
            className={KNOPF_HAUPT}
          >
            Datei speichern …
          </button>
        ) : (
          <button
            onClick={handleExport}
            disabled={beschaeftigt || !!vorschau}
            className={KNOPF_HAUPT}
          >
            Sicherung erstellen
          </button>
        )}
      </section>

      <section className="space-y-3 rounded-lg bg-karte p-4">
        <h3 className="text-sm font-medium text-tinte">Sicherung einspielen</h3>
        <input
          ref={dateiFeld}
          type="file"
          accept=".json,application/json"
          onChange={handleDateiGewaehlt}
          className="hidden"
          aria-label="Sicherungsdatei"
        />

        {!vorschau && (
          <>
            <p className="text-sm text-leise">
              Du siehst zuerst, was in der Datei steckt. Verändert wird erst etwas, wenn du es
              bestätigst.
            </p>
            <button
              onClick={() => dateiFeld.current.click()}
              disabled={beschaeftigt}
              className={KNOPF_NEBEN}
            >
              Datei auswählen …
            </button>
          </>
        )}

        {vorschau && (
          <>
            <p className="text-sm text-leise">
              Sicherung vom {formatJsDatum(new Date(vorschau.sicherung.erstellt_am))}
            </p>
            <table className="w-full text-sm text-leise">
              <thead>
                <tr className="border-b border-rand text-right">
                  <th className="py-1 text-left font-medium">Bereich</th>
                  <th className="py-1 pl-2 font-medium">In der App</th>
                  <th className="py-1 pl-2 font-medium">In der Datei</th>
                  <th className="py-1 pl-2 font-medium">Davon neu</th>
                </tr>
              </thead>
              <tbody>
                {vorschau.vergleich.map((z) => (
                  <tr key={z.tabelle} className="border-b border-linie text-right tabular-nums">
                    <td className="py-1 text-left">{z.name}</td>
                    <td className="py-1 pl-2">{z.aktuell}</td>
                    <td className="py-1 pl-2">{z.inDatei}</td>
                    <td className="py-1 pl-2">{z.neu}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {ersetzenSchritt === null && (
              <div className="space-y-4 pt-2">
                <div className="space-y-1">
                  <button
                    onClick={() => handleEinspielen(false)}
                    disabled={beschaeftigt || neuGesamt === 0}
                    className={KNOPF_HAUPT}
                  >
                    Ergänzen
                  </button>
                  <p className="text-xs text-leise">
                    {neuGesamt === 0
                      ? 'Die Datei enthält nichts, was in der App fehlt.'
                      : `Fügt ${eintraege(neuGesamt)} hinzu. Vorhandenes bleibt unverändert. Seit der Sicherung Gelöschtes kommt zurück.`}
                  </p>
                </div>
                <div className="space-y-1">
                  <button
                    onClick={handleErsetzenVorbereiten}
                    disabled={beschaeftigt}
                    className={KNOPF_NEBEN}
                  >
                    Ersetzen …
                  </button>
                  <p className="text-xs text-leise">
                    Stellt genau den Stand der Datei her. Vorher wird der jetzige Stand gesichert.
                  </p>
                </div>
              </div>
            )}

            {ersetzenSchritt === 'sichern' && (
              <div className="space-y-2">
                <p className="text-sm text-leise">
                  Bitte zuerst den jetzigen Stand sichern, damit nichts verloren gehen kann.
                </p>
                <button
                  onClick={handleVorImportSpeichern}
                  disabled={beschaeftigt}
                  className={KNOPF_HAUPT}
                >
                  Jetzigen Stand speichern …
                </button>
              </div>
            )}

            {ersetzenSchritt === 'bestaetigen' && (
              <div className="space-y-2 rounded-md border border-bordeaux bg-bordeaux-hell p-3">
                <p className="text-sm text-bordeaux">
                  Der jetzige Stand ({eintraege(aktuellGesamt)}) wird gelöscht und durch den Inhalt
                  der Datei ({eintraege(dateiGesamt)}) ersetzt. Prüfe kurz, ob die Datei
                  „budgetplaner-sicherung-vor-import-…“ gespeichert wurde.
                </p>
                <button
                  onClick={() => handleEinspielen(true)}
                  disabled={beschaeftigt}
                  className={KNOPF_GEFAHR}
                >
                  Jetzt ersetzen
                </button>
              </div>
            )}

            <button onClick={importZuruecksetzen} disabled={beschaeftigt} className={KNOPF_NEBEN}>
              Abbrechen
            </button>
          </>
        )}
      </section>

      {beschaeftigt && <p className="text-sm text-leise">Einen Moment …</p>}
    </div>
  )
}
