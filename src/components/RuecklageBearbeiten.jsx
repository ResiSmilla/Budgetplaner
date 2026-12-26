import { useState } from 'react'
import { ruecklageErstellen, ruecklageAktualisieren } from '../lib/ruecklagen'
import { anfangsbestandNachAenderung } from '../logik/budget'
import { betragLesen, heuteAlsIso, monatAlsIso } from '../logik/format'

export function RuecklageBearbeiten({ topf, bestand, onFertig, onAbbrechen }) {
  const istNeu = !topf

  const [name, setName] = useState(topf?.name ?? '')
  const [monatlicheZufuehrung, setMonatlicheZufuehrung] = useState(
    topf ? String(topf.monatliche_zufuehrung).replace('.', ',') : ''
  )
  const [zielbetrag, setZielbetrag] = useState(
    topf?.zielbetrag != null ? String(topf.zielbetrag).replace('.', ',') : ''
  )
  // bestand: der von der App errechnete heutige Bestand, bei neuen Töpfen null.
  const [bestandHeute, setBestandHeute] = useState(
    bestand != null ? String(bestand).replace('.', ',') : ''
  )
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
    }
    if (bestandZahl !== null && bestandZahl !== bestand) {
      werte.anfangsbestand = bestandZahl
      werte.bestand_ab = heuteAlsIso()
    } else if (!istNeu && zufuehrungZahl !== Number(topf.monatliche_zufuehrung)) {
      werte.anfangsbestand = anfangsbestandNachAenderung({
        topf,
        bisMonat: monatAlsIso(),
        neueZufuehrung: zufuehrungZahl,
      })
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
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/30 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-3 rounded-lg bg-white p-5 shadow-lg"
      >
        <h3 className="text-base font-semibold text-slate-900">
          {istNeu ? 'Neuer Rücklagentopf' : 'Topf bearbeiten'}
        </h3>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Monatliche Zuführung</label>
          <input
            type="text"
            inputMode="decimal"
            value={monatlicheZufuehrung}
            onChange={(e) => setMonatlicheZufuehrung(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="bestand-heute" className="mb-1 block text-xs text-slate-600">
            Bestand heute
          </label>
          <input
            id="bestand-heute"
            type="text"
            inputMode="decimal"
            value={bestandHeute}
            onChange={(e) => setBestandHeute(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
          <p className="mt-1 text-xs text-slate-600">
            Stimmt der Betrag nicht, trage den Kontostand ein. Die Überweisung für diesen Monat und
            alle Ausgaben bis heute gelten darin als enthalten.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-500">Zielbetrag (optional)</label>
          <input
            type="text"
            inputMode="decimal"
            value={zielbetrag}
            onChange={(e) => setZielbetrag(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        {fehler && <p className="text-sm text-red-600">{fehler}</p>}

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={onAbbrechen}
            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50"
          >
            Abbrechen
          </button>
          <button
            type="submit"
            disabled={wirdGespeichert}
            className="flex-1 rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {wirdGespeichert ? 'Wird gespeichert …' : 'Speichern'}
          </button>
        </div>
      </form>
    </div>
  )
}
