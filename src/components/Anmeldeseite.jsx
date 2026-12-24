import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { LinkEinfuegen } from './LinkEinfuegen'

// window.location.origin allein liefert nur "https://resismilla.github.io" —
// ohne den Unterordner "/Budgetplaner/", unter dem die Seite auf GitHub Pages
// tatsächlich liegt. import.meta.env.BASE_URL ergänzt genau diesen Unterordner.
const berechneteRedirectAdresse = window.location.origin + import.meta.env.BASE_URL

// Wechselt man zur Mail-App, lädt das iPhone die App danach oft neu. Die
// Adresse wird deshalb gemerkt, damit nur noch der Code einzugeben ist.
const SCHLUESSEL = 'budgetplaner-anmelde-email'

function gemerkteEmail() {
  try {
    return localStorage.getItem(SCHLUESSEL) ?? ''
  } catch {
    return ''
  }
}

function fehlertext(error) {
  if (error.status === 429) {
    return 'Es wurden gerade zu viele Mails angefordert. Bitte etwas warten oder den Code aus der neuesten Mail verwenden.'
  }
  if (error.code === 'otp_disabled' || error.code === 'signup_disabled') {
    return 'Für diese E-Mail-Adresse gibt es keinen Zugang.'
  }
  return error.message
}

export function Anmeldeseite() {
  const [email, setEmail] = useState(gemerkteEmail)
  const [wirdGesendet, setWirdGesendet] = useState(false)
  const [schritt, setSchritt] = useState('email') // 'email' oder 'code'
  const [fehler, setFehler] = useState(null)

  async function handleSubmit(ereignis) {
    ereignis.preventDefault()
    setFehler(null)

    // Zweiter Knopf: vorhandenen Code eingeben, ohne eine neue Mail auszulösen.
    if (ereignis.nativeEvent.submitter?.value === 'vorhanden') {
      setSchritt('code')
      return
    }

    setWirdGesendet(true)
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: berechneteRedirectAdresse,
        // Nur bestehende Zugänge: Die Seite ist öffentlich erreichbar, Fremde
        // sollen darüber weder Konten anlegen noch Mails auslösen können.
        shouldCreateUser: false,
      },
    })
    setWirdGesendet(false)

    if (error) {
      setFehler(fehlertext(error))
      return
    }
    try {
      localStorage.setItem(SCHLUESSEL, email)
    } catch {
      // Ohne Speicher muss die Adresse nach einem Neuladen erneut eingegeben werden.
    }
    setSchritt('code')
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="mb-1 text-xl font-semibold text-slate-900">Budgetplaner</h1>
        <p className="mb-6 text-sm text-slate-600">Anmeldung per E-Mail</p>

        {schritt === 'code' ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Anmeldung für <strong className="break-all">{email}</strong>
            </p>
            <LinkEinfuegen email={email} />
            <button
              type="button"
              onClick={() => setSchritt('email')}
              className="w-full text-sm text-slate-600 underline hover:text-slate-900"
            >
              Zurück
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="mb-1 block text-sm font-medium text-slate-700">
                E-Mail-Adresse
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(ereignis) => setEmail(ereignis.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-base focus:border-slate-500 focus:outline-none"
                placeholder="du@beispiel.de"
              />
            </div>

            {fehler && (
              <p role="alert" className="text-sm text-red-700">
                {fehler}
              </p>
            )}

            <button
              type="submit"
              value="senden"
              disabled={wirdGesendet}
              className="w-full rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {wirdGesendet ? 'Wird gesendet …' : 'Code anfordern'}
            </button>
            <button
              type="submit"
              value="vorhanden"
              className="w-full text-sm text-slate-600 underline hover:text-slate-900"
            >
              Ich habe schon einen Code
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
