import { useState } from 'react'
import { Seitenkopf, Umschalter } from './Bausteine'
import { Jahresauswertung } from './Jahresauswertung'
import { Sparziele } from './Sparziele'
import { Vermoegen } from './Vermoegen'

const REITER = { jahr: 'Jahr', vermoegen: 'Vermögen', sparziele: 'Sparziele' }

// Ausbaustufe 8: Rückblick auf das Jahr, Depots und Töpfe, Sparziele.
export default function Auswertung() {
  const [reiter, setReiter] = useState('jahr')
  return (
    <>
      <Seitenkopf titel="Auswertung" breit>
        <Umschalter auswahl={REITER} wert={reiter} onWechsel={setReiter} />
      </Seitenkopf>
      <div className="seite-breit">
        {reiter === 'jahr' && <Jahresauswertung />}
        {reiter === 'vermoegen' && <Vermoegen />}
        {reiter === 'sparziele' && <Sparziele />}
      </div>
    </>
  )
}
