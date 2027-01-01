const PUNKTE = [
  ['start', 'Start', 'M4 11l8-7 8 7v9h-5v-6H9v6H4z'],
  ['planung', 'Planung', 'M5 7h14M5 12h14M5 17h9'],
  ['buchungen', 'Neue Buchung', 'M12 5v14M5 12h14'],
  ['auswertung', 'Auswertung', 'M6 20v-7M12 20V5M18 20v-10'],
  ['prognose', 'Prognose', 'M4 18l6-7 4 4 6-9'],
]

export function Zeichen({ pfad, groesse = 24, staerke = 1.8 }) {
  return (
    <svg
      width={groesse}
      height={groesse}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={staerke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={pfad} />
    </svg>
  )
}

// Hauptmenü am unteren Rand. Der runde Knopf in der Mitte führt zum Buchen.
export function Menue({ seite, onWechsel }) {
  return (
    <nav
      aria-label="Hauptmenü"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-linie bg-karte pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid max-w-md grid-cols-[1fr_1fr_auto_1fr_1fr] items-center px-2 py-2">
        {PUNKTE.map(([ziel, name, pfad]) =>
          ziel === 'buchungen' ? (
            <button
              key={ziel}
              onClick={() => onWechsel(ziel)}
              aria-label={name}
              aria-current={seite === ziel ? 'page' : undefined}
              className="flex h-15 w-15 items-center justify-center justify-self-center rounded-full bg-bordeaux-knopf text-white"
            >
              <Zeichen pfad={pfad} groesse={28} staerke={2.4} />
            </button>
          ) : (
            <button
              key={ziel}
              onClick={() => onWechsel(ziel)}
              aria-current={seite === ziel ? 'page' : undefined}
              className={`flex min-h-13 flex-col items-center justify-center gap-0.5 text-[clamp(0.6875rem,3.4vw,0.8125rem)] ${
                seite === ziel ? 'font-bold text-haupt' : 'font-medium text-leise'
              }`}
            >
              <Zeichen pfad={pfad} />
              {name}
            </button>
          )
        )}
      </div>
    </nav>
  )
}
