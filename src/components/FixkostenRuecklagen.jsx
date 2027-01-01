import { naechsteAenderung, restschuld } from '../logik/budget'
import { formatBetrag, formatDatum, formatMonatKurz } from '../logik/format'

const RHYTHMUS_KURZ = {
  monatlich: 'monatlich',
  vierteljaehrlich: 'vierteljährlich',
  halbjaehrlich: 'halbjährlich',
  jaehrlich: 'jährlich',
}

const LISTE = 'divide-y divide-linie border-t border-linie'
const BETRAG = 'shrink-0 rounded py-1 font-medium text-tinte underline tabular-nums'
const AKTION = 'py-1 text-leise underline'

// Zeitraum und nächste Änderung einer Position, vom gewählten Monat aus gesehen.
function hinweise(posten, monat) {
  const zeilen = [RHYTHMUS_KURZ[posten.rhythmus] ?? posten.rhythmus]
  const beendet = posten.laeuft_bis && posten.naechste_faelligkeit?.slice(0, 7) > posten.laeuft_bis
  if (posten.aktiv && !beendet) {
    zeilen.push(
      posten.naechste_faelligkeit
        ? `nächste Buchung ${formatDatum(posten.naechste_faelligkeit)}`
        : 'noch kein Buchungstag'
    )
  }
  if (posten.laeuft_von && posten.laeuft_von > monat) {
    zeilen.push(`beginnt ${formatMonatKurz(posten.laeuft_von)}`)
  }
  if (posten.laeuft_bis) zeilen.push(`endet ${formatMonatKurz(posten.laeuft_bis)}`)
  const aenderung = naechsteAenderung(posten.fixbetraege, monat)
  if (aenderung) {
    zeilen.push(`ab ${formatMonatKurz(aenderung.monat)}: ${formatBetrag(aenderung.betrag)}`)
  }
  return zeilen.join(' · ')
}

// Fixkosten oder Sparraten in der Planung. betragVon liefert den im gewählten
// Monat fälligen Betrag.
export function PositionsListe({
  positionen,
  monat,
  betragVon,
  geleistetJeKategorie,
  onBetrag,
  onSonderzahlung,
  onBearbeiten,
  onAktivieren,
  onLoeschen,
  onBuchungen,
}) {
  return (
    <ul className={LISTE}>
      {positionen.map((posten) => {
        const rest =
          posten.gesamtbetrag != null
            ? restschuld(
                Number(posten.gesamtbetrag),
                geleistetJeKategorie[posten.kategorie_id] ?? 0
              )
            : null
        return (
          <li key={posten.id} className="py-3 text-sm">
            <div className="flex items-start justify-between gap-3">
              <span className={posten.aktiv ? 'py-1 text-tinte' : 'py-1 text-leise line-through'}>
                {posten.name}
              </span>
              <button
                onClick={() => onBetrag(posten)}
                className={BETRAG}
                aria-label={`Betrag ändern: ${posten.name}`}
              >
                {formatBetrag(posten.aktiv ? betragVon(posten) : 0)}
              </button>
            </div>
            <p className="text-xs text-leise">
              {hinweise(posten, monat)}
              {rest != null && ` · heute noch offen ${formatBetrag(rest)}`}
            </p>
            <div className="mt-1 flex flex-wrap gap-x-4 text-xs">
              {rest != null && (
                <button onClick={() => onSonderzahlung(posten)} className={AKTION}>
                  Sonderzahlung
                </button>
              )}
              {onBuchungen && (
                <button onClick={() => onBuchungen(posten)} className={AKTION}>
                  Buchungen
                </button>
              )}
              <button onClick={() => onBearbeiten(posten)} className={AKTION}>
                bearbeiten
              </button>
              {!posten.aktiv && (
                <button onClick={() => onAktivieren(posten)} className={AKTION}>
                  aktivieren
                </button>
              )}
              <button onClick={() => onLoeschen(posten)} className="py-1 text-bordeaux underline">
                löschen
              </button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

// Rücklagentöpfe in der Planung. Ein Tipp auf den Namen zeigt die Buchungen.
export function TopfListe({ toepfe, bestandVon, onWaehlen, onBearbeiten, onLoeschen }) {
  return (
    <ul className={LISTE}>
      {toepfe.map((topf) => (
        <li key={topf.id} className="py-3 text-sm">
          <div className="flex items-start justify-between gap-3">
            <button
              onClick={() => onWaehlen(topf)}
              className="py-1 text-left text-tinte hover:underline"
            >
              {topf.name}
            </button>
            <button
              onClick={() => onBearbeiten(topf)}
              className={BETRAG}
              aria-label={`Topf bearbeiten: ${topf.name}`}
            >
              {formatBetrag(Number(topf.monatliche_zufuehrung))}
            </button>
          </div>
          <p className="text-xs text-leise">
            wird am {topf.buchungstag ?? 1}. gebucht · Bestand heute{' '}
            {formatBetrag(bestandVon(topf))}
            {topf.zielbetrag != null ? ` · Ziel ${formatBetrag(Number(topf.zielbetrag))}` : ''}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-4 text-xs">
            <button onClick={() => onWaehlen(topf)} className={AKTION}>
              Buchungen
            </button>
            <button onClick={() => onBearbeiten(topf)} className={AKTION}>
              bearbeiten
            </button>
            <button onClick={() => onLoeschen(topf)} className="py-1 text-bordeaux underline">
              löschen
            </button>
          </div>
        </li>
      ))}
    </ul>
  )
}
