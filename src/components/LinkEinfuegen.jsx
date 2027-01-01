import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { anmeldungLesen } from '../logik/anmeldelink'

// Eingabe des Zahlencodes aus der Anmeldemail. Nötig, weil Links aus Mails auf
// dem iPhone immer in Safari aufgehen und die installierte App einen davon
// getrennten Speicher hat. Ein eingefügter Anmeldelink wird ebenfalls
// angenommen, falls die Mail (Standardvorlage von Supabase) keinen Code enthält.
export function LinkEinfuegen({ email }) {
  const [eingabe, setEingabe] = useState('')
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState(null)

  async function handleSubmit(ereignis) {
    ereignis.preventDefault()
    setFehler(null)
    const angaben = anmeldungLesen(eingabe, email)
    if (!angaben) {
      setFehler('Das ist kein gültiger Code. Bitte die Ziffern aus der Mail eingeben.')
      return
    }
    setLaeuft(true)
    // Bei Erfolg meldet der AuthContext die neue Sitzung, die App öffnet sich von selbst.
    const { error } = await supabase.auth.verifyOtp(angaben)
    setLaeuft(false)
    if (error) {
      setFehler(
        error.status === 403
          ? 'Der Code stimmt nicht oder ist abgelaufen. Es gilt immer nur der Code aus der neuesten Mail.'
          : error.message
      )
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <label htmlFor="code" className="block text-sm font-medium text-leise">
        Code aus der Mail
      </label>
      <input
        id="code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        required
        value={eingabe}
        onChange={(e) => setEingabe(e.target.value)}
        className="feld text-lg tracking-widest"
      />
      {fehler && (
        <p role="alert" className="text-sm text-bordeaux">
          {fehler}
        </p>
      )}
      <button type="submit" disabled={laeuft} className="knopf">
        {laeuft ? 'Wird angemeldet …' : 'Anmelden'}
      </button>
      <p className="text-xs text-leise">
        Steht in der Mail nur ein Link, kannst du ihn kopieren und hier einfügen.
      </p>
    </form>
  )
}
