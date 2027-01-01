// Gemeinsame Bausteine aller Seiten: Kopf, Umschalter, Balken.

// Heller Kopf über die ganze Breite. rechts: Bedienelement neben dem Titel.
export function Seitenkopf({ titel, rechts, onZurueck, breit, fest, children }) {
  return (
    <header
      className={`bg-kopf pt-[env(safe-area-inset-top)] text-tinte ${fest ? 'sticky top-0 z-10' : ''}`}
    >
      <div className={`mx-auto space-y-3 px-5 pt-4 pb-5 ${breit ? 'max-w-5xl' : 'max-w-md'}`}>
        {onZurueck && (
          <button onClick={onZurueck} className="-my-2 min-h-11 pr-4 font-medium text-haupt">
            ‹ Zurück
          </button>
        )}
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h1 className="min-w-0 text-2xl font-bold break-words">{titel}</h1>
          {rechts}
        </div>
        {children}
      </div>
    </header>
  )
}

export function Umschalter({ auswahl, wert, onWechsel }) {
  return (
    <div className="flex max-w-md gap-1 rounded-2xl bg-schalter p-1">
      {Object.entries(auswahl).map(([schluessel, name]) => (
        <button
          key={schluessel}
          onClick={() => onWechsel(schluessel)}
          aria-pressed={wert === schluessel}
          className={`min-h-11 flex-1 rounded-xl px-2 font-semibold ${
            wert === schluessel ? 'bg-aktiv text-tinte' : 'text-leise'
          }`}
        >
          {name}
        </button>
      ))}
    </div>
  )
}

// Bei mehr als 100 % voll und in Bordeaux.
export function Balken({ wert, von, dick }) {
  const drueber = wert > von
  const breite = drueber ? 100 : von > 0 ? Math.max(0, (wert / von) * 100) : 0
  return (
    <span className={`block w-full overflow-hidden rounded-full bg-spur ${dick ? 'h-3' : 'h-1.5'}`}>
      <span
        className={`block h-full rounded-full ${drueber ? 'bg-bordeaux' : 'bg-balken'}`}
        style={{ width: `${breite}%` }}
      />
    </span>
  )
}

export function Kopfzahl({ name, wert, warnen }) {
  return (
    <div>
      <div className="text-sm text-leise">{name}</div>
      <div
        className={`text-[1.625rem] leading-tight font-bold tabular-nums ${warnen ? 'text-bordeaux' : ''}`}
      >
        {wert}
      </div>
    </div>
  )
}
