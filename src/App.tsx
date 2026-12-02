import { useEffect, useState } from 'react'
import { CandidatePanel } from './components/CandidateList'
import { DayView } from './components/DayView'
import { formatDateLong } from './components/labels'
import { ToRescheduleList } from './components/ToRescheduleList'
import { DEMO_DATE } from './data/demoData'
import { loadState, resetState, saveState } from './data/storage'
import { assignSubstitute, markSick, markToReschedule } from './domain/substitutes'
import './App.css'

function App() {
  // Tila luetaan localStoragesta vain kerran käynnistyksessä
  const [state, setState] = useState(loadState)
  // Ohjeruutu näkyy jokaisella latauksella ja palautuksen jälkeen, jotta arvioija löytää aloituskohdan
  const [showIntro, setShowIntro] = useState(true)

  // Jokainen muutos tallennetaan automaattisesti
  useEffect(() => {
    saveState(state)
  }, [state])

  const visitCount = state.visits.filter((v) => v.date === DEMO_DATE).length

  const handleReset = () => {
    setState(resetState())
    setShowIntro(true)
  }

  return (
    <main className="app">
      <header className="app-header">
        <div>
          <h1>Siivousvuoro</h1>
          <p className="subtitle">
            <span className="date">{formatDateLong(DEMO_DATE)}</span> · {visitCount} käyntiä ·{' '}
            {state.employees.length} siivoojaa
          </p>
        </div>
        <button type="button" className="reset-button" onClick={handleReset}>
          ↺ Palauta demodata
        </button>
      </header>

      {showIntro && (
        <aside className="intro" aria-label="Ohje arvioijalle">
          <p>
            <strong>Kokeile:</strong> merkitse Aino sairaaksi. Näet, miten korvaajat pisteytetään, miksi osa
            ehdokkaista karsiutuu ja mitä tapahtuu, kun sopivaa korvaajaa ei löydy. ”Palauta demodata” aloittaa
            alusta.
          </p>
          <button type="button" className="close-button" onClick={() => setShowIntro(false)} aria-label="Sulje ohje">
            ×
          </button>
        </aside>
      )}

      <CandidatePanel
        state={state}
        date={DEMO_DATE}
        onAssign={(visitId, employeeId) => setState((s) => assignSubstitute(s, visitId, employeeId))}
        onReschedule={(visitId) => setState((s) => markToReschedule(s, visitId))}
      />

      <ToRescheduleList state={state} date={DEMO_DATE} />

      <DayView state={state} date={DEMO_DATE} onMarkSick={(id) => setState((s) => markSick(s, id, DEMO_DATE))} />

      <p className="note">Kaikki henkilöt, asiakkaat ja tiedot ovat kuvitteellisia.</p>
    </main>
  )
}

export default App
