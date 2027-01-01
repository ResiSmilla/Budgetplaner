import { formatBetrag, formatDatum } from '../logik/format'

// Liste von Buchungen. Ein Tipp öffnet die Buchung zum Ändern oder Löschen.
// titelVon: was über den Einzelheiten steht (Kategorie oder Topf), wenn die
// Liste mehrere davon mischt.
export function BuchungsZeilen({ buchungen, titelVon, onWaehlen }) {
  return (
    <>
      <p className="mb-2 text-sm text-leise">
        Tippe auf eine Buchung, um sie zu ändern oder zu löschen.
      </p>
      <ul className="divide-y divide-linie overflow-hidden rounded-lg bg-karte">
        {buchungen.map((b) => {
          const einzelheiten = [b.notiz, b.stichwoerter?.join(', ')].filter(Boolean).join(' · ')
          const titel = titelVon?.(b) ?? (einzelheiten || formatDatum(b.datum))
          const unten = [
            titel !== formatDatum(b.datum) && formatDatum(b.datum),
            titel !== einzelheiten && einzelheiten,
          ].filter(Boolean)
          return (
            <li key={b.id}>
              <button
                onClick={() => onWaehlen(b)}
                className="flex min-h-14 w-full items-center justify-between gap-3 px-4.5 py-2.5 text-left"
              >
                <span className="min-w-0">
                  <span className="block font-medium break-words">{titel}</span>
                  {unten.length > 0 && (
                    <span className="block text-sm break-words text-leise">
                      {unten.join(' · ')}
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {formatBetrag(b.betrag)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
