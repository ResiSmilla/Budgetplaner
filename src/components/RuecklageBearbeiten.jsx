import { useState } from 'react'
import { ruecklageErstellen, ruecklageAktualisieren } from '../lib/ruecklagen'
import { verlaufErgaenzen } from '../logik/auswertung'
import { zufuehrungAendern } from '../logik/budget'
import { betragLesen, heuteAlsIso, monatAlsIso } from '../logik/format'

export function RuecklageBearbeiten({ topf, bestand, gruppen, onFertig, onAbbrechen }) {
  const istNeu = !topf

  const [name, setName] = useState(topf?.name ?? '')
  const [monatlicheZufuehrung, setMonatlicheZufuehrung] = useState(
    topf ? String(topf.monatliche_zufuehrung).replace('.', ',') : ''
  )
  const [buchungstag, setBuchungstag] = useState(topf?.buchungstag ?? 1)
  const [zielbetrag, setZielbetrag] = useState(
    topf?.zielbetrag != null ? String(topf.zielbetrag).replace('.', ',') : ''
  )
  // bestand: der von der App errechnete heutige Bestand, bei neuen Töpfen null.
  const [bestandHeute, setBestandHeute] = useState(
    bestand != null ? String(bestand).replace('.', ',') : ''
  )
  const [gruppe, setGruppe] = useState(topf?.gruppe ?? '')
  const [fehler, setFehler] = useState(null)
  const [wirdGespeichert, setWirdGespeichert] = useState(false)

  async function handleSubmit(ereignis) {
    ereignis.preventDefault()
    setFehler(null)

    const zufuehrungZahl = betragLesen(monatlicheZufuehrung)
    if (!name.trim() || isNaN(zufuehrungZahl) || zufuehrungZahl < 0) {
      setFehler('Bitte Name und monatliche Zuführung angeben.')
      return
    }
    const bestandZahl = bestandHeute.trim() ? betragLesen(bestandHeute) : null
    if (Number.isNaN(bestandZahl)) {
      setFehler('Der Bestand ist kein gültiger Betrag.')
      return
    }
    const zielbetragZahl = zielbetrag ? betragLesen(zielbetrag) : null

    const werte = {
      name: name.trim(),
      monatliche_zufuehrung: zufuehrungZahl,
      zielbetrag: zielbetragZahl || null,
      gruppe: gruppe.trim() || null,
    }
    const tagNeu = buchungstag !== (topf?.buchungstag ?? 1)
    if (tagNeu) werte.buchungstag = buchungstag
    // Ist die Zuführung für diesen Monat schon gezählt, gilt ein neuer Betrag
    // erst ab dem nächsten. Ein neuer Topf beginnt sofort.
    const aenderung = istNeu
      ? null
      : zufuehrungAendern({
          topf,
          heute: heuteAlsIso(),
          zufuehrung: zufuehrungZahl,
          buchungstag,
        })
    const betragNeu = zufuehrungZahl !== Number(topf?.monatliche_zufuehrung)
    if (istNeu || betragNeu) {
      werte.zufuehrung_verlauf = verlaufErgaenzen(
        topf,
        aenderung?.ab ?? monatAlsIso(),
        zufuehrungZahl
      )
    }
    if (bestandZahl !== null && bestandZahl !== bestand) {
      werte.anfangsbestand = bestandZahl
      werte.bestand_ab = heuteAlsIso()
    } else if (aenderung && (betragNeu || tagNeu)) {
      werte.anfangsbestand = aenderung.anfangsbestand
    }

    setWirdGespeichert(true)
    try {
      if (istNeu) await ruecklageErstellen(werte)
      else await ruecklageAktualisieren(topf.id, werte)
      onFertig()
    } catch (e) {
      setFehler(e.message)
    } finally {
      setWirdGespeichert(false)
    }
  }

  return (
    <div className="schleier">
      <form onSubmit={handleSubmit} className="dialog">
        <h3 className="text-base font-semibold text-tinte">
          {istNeu ? 'Neuer Rücklagentopf' : 'Topf bearbeiten'}
        </h3>

        <div>
          <label className="mb-1 block text-xs text-leise">Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="feld"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-leise">Monatliche Zuführung</label>
          <input
            type="text"
            inputMode="decimal"
            value={monatlicheZufuehrung}
            onChange={(e) => setMonatlicheZufuehrung(e.target.value)}
            className="feld"
          />
        </div>

        <div>
          <label htmlFor="buchungstag" className="mb-1 block text-xs text-leise">
            Wird jeden Monat gebucht am
          </label>
          <select
            id="buchungstag"
            value={buchungstag}
            onChange={(e) => setBuchungstag(Number(e.target.value))}
            className="feld"
          >
            {Array.from({ length: 31 }, (_, i) => i + 1).map((tag) => (
              <option key={tag} value={tag}>
                {tag}.{tag === 1 ? ' (Monatsanfang)' : tag === 31 ? ' (Monatsende)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bestand-heute" className="mb-1 block text-xs text-leise">
            Bestand heute
          </label>
          <input
            id="bestand-heute"
            type="text"
            inputMode="decimal"
            value={bestandHeute}
            onChange={(e) => setBestandHeute(e.target.value)}
            className="feld"
          />
          <p className="mt-1 text-xs text-leise">
            Stimmt der Betrag nicht, trage den Kontostand ein. Zuführungen und Ausgaben bis heute
            gelten darin als enthalten.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-xs text-leise">Zielbetrag (optional)</label>
          <input
            type="text"
            inputMode="decimal"
            value={zielbetrag}
            onChange={(e) => setZielbetrag(e.target.value)}
            className="feld"
          />
        </div>

        <div>
          <label htmlFor="topf-gruppe" className="mb-1 block text-xs text-leise">
            Gruppe (optional)
          </label>
          <input
            id="topf-gruppe"
            type="text"
            list="topf-gruppen"
            value={gruppe}
            onChange={(e) => setGruppe(e.target.value)}
            className="feld"
          />
          <datalist id="topf-gruppen">
            {gruppen.map((g) => (
              <option key={g} value={g} />
            ))}
          </datalist>
        </div>

        {fehler && <p className="text-sm text-bordeaux">{fehler}</p>}

        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onAbbrechen} className="knopf-neben">
            Abbrechen
          </button>
          <button type="submit" disabled={wirdGespeichert} className="knopf">
            {wirdGespeichert ? 'Wird gespeichert …' : 'Speichern'}
          </button>
        </div>
      </form>
    </div>
  )
}
