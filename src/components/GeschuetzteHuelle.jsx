import { useAuth } from '../context/AuthContext'
import { Anmeldeseite } from './Anmeldeseite'

export function GeschuetzteHuelle({ children }) {
  const { istAngemeldet, wirdGeladen } = useAuth()

  if (wirdGeladen) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-400">Wird geladen …</p>
      </div>
    )
  }

  if (!istAngemeldet) {
    return <Anmeldeseite />
  }

  return children
}
