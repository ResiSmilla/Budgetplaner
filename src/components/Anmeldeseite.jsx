import { useState } from 'react'
import { supabase } from '../lib/supabase'

export function Anmeldeseite() {
  const [email, setEmail] = useState('')
  const [wirdGesendet, setWirdGesendet] = useState(false)
  const [linkGesendet, setLinkGesendet] = useState(false)
  const [fehler, setFehler] = useState(null)

  async function handleSubmit(ereignis) {
    ereignis.preventDefault()
    setFehler(null)
    setWirdGesendet(true)

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin,
      },
    })

    setWirdGesendet(false)

    if (error) {
      setFehler(error.message)
      return
    }

    setLinkGesendet(true)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="mb-1 text-xl font-semibold text-slate-900">Budgetplaner</h1>
        <p className="mb-6 text-sm text-slate-500">Anmeldung per Magic Link</p>

        {linkGesendet ? (
          <p className="text-sm text-slate-700">
            Wir haben einen Anmeldelink an <strong>{email}</strong> geschickt. Öffne
            ihn, um dich anzumelden.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                E-Mail-Adresse
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(ereignis) => setEmail(ereignis.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
                placeholder="du@beispiel.de"
              />
            </div>

            {fehler && <p className="text-sm text-red-600">{fehler}</p>}

            <button
              type="submit"
              disabled={wirdGesendet}
              className="w-full rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {wirdGesendet ? 'Wird gesendet …' : 'Magic Link senden'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
