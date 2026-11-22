import { useAuth } from './context/AuthContext'
import { GeschuetzteHuelle } from './components/GeschuetzteHuelle'

function AngemeldeterBereich() {
  const { nutzer, abmelden } = useAuth()

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <span className="text-sm text-slate-700">{nutzer.email}</span>
        <button
          onClick={abmelden}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
        >
          Abmelden
        </button>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-24">
        <p className="text-sm text-slate-400">Hier entsteht der Budgetplaner.</p>
      </main>
    </div>
  )
}

function App() {
  return (
    <GeschuetzteHuelle>
      <AngemeldeterBereich />
    </GeschuetzteHuelle>
  )
}

export default App
