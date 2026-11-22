import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(undefined)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [wirdGeladen, setWirdGeladen] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setWirdGeladen(false)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_ereignis, neueSession) => {
        setSession(neueSession)
      }
    )

    return () => {
      subscription.subscription.unsubscribe()
    }
  }, [])

  const abmelden = () => supabase.auth.signOut()

  const wert = {
    session,
    nutzer: session?.user ?? null,
    istAngemeldet: !!session,
    wirdGeladen,
    abmelden,
  }

  return <AuthContext.Provider value={wert}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth muss innerhalb eines AuthProvider verwendet werden.')
  }
  return context
}
