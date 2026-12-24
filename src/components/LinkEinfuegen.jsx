import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { anmeldelinkLesen } from '../logik/anmeldelink'

// Auf dem iPhone öffnen sich Links aus Mails immer in Safari, und die auf dem
// Home-Bildschirm installierte App hat einen davon getrennten Speicher — die
// Anmeldung käme also nie in der App an. Deshalb lässt sich der Link hier
// einfügen; die App löst ihn dann selbst ein. Ein Zahlencode in der Mail wäre
// bequemer, dafür müsste aber die Mailvorlage geändert werden, was Supabase
// im kostenlosen Tarif nur mit eigenem Mailversand erlaubt.
export function LinkEinfuegen() {
  const [link, setLink] = useState('')
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState(null)

  async function handleSubmit(ereignis) {
    ereignis.preventDefault()
    setFehler(null)
    const angaben = anmeldelinkLesen(link)
    if (!angaben) {
      setFehler('Das ist kein Anmeldelink. Bitte den Link aus der Mail kopieren und hier einfügen.')
      return
    }
    setLaeuft(true)
    // Bei Erfolg meldet der AuthContext die neue Sitzung, die App öffnet sich von selbst.
    const { error } = await supabase.auth.verifyOtp(angaben)
    setLaeuft(false)
    if (error) {
      setFehler(
        error.status === 403
          ? 'Der Link ist abgelaufen oder wurde schon benutzt. Bitte einen neuen anfordern.'
          : error.message
      )
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 border-t border-slate-200 pt-4">
      <label htmlFor="link" className="block text-sm font-medium text-slate-700">
        In der App auf dem Handy: Link einfügen
      </label>
      <p className="text-sm text-slate-600">
        Den Link in der Mail nicht antippen, sondern gedrückt halten, „Link kopieren“ wählen und
        hier einfügen.
      </p>
      <input
        id="link"
        type="text"
        required
        autoComplete="off"
        autoCapitalize="none"
        value={link}
        onChange={(e) => setLink(e.target.value)}
        className="w-full rounded-md border border-slate-300 px-3 py-2 text-base focus:border-slate-500 focus:outline-none"
        placeholder="https://…"
      />
      {fehler && (
        <p role="alert" className="text-sm text-red-700">
          {fehler}
        </p>
      )}
      <button
        type="submit"
        disabled={laeuft}
        className="w-full rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
      >
        {laeuft ? 'Wird angemeldet …' : 'Mit Link anmelden'}
      </button>
    </form>
  )
}
