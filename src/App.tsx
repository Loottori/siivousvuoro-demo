import { useEffect, useState } from 'react'
import { DayView } from './components/DayView'
import { formatDateLong } from './components/labels'
import { DEMO_DATE } from './data/demoData'
import { loadState, resetState, saveState } from './data/storage'
import './App.css'

function App() {
  // Tila luetaan localStoragesta vain kerran käynnistyksessä
  const [state, setState] = useState(loadState)

  // Jokainen muutos tallennetaan automaattisesti
  useEffect(() => {
    saveState(state)
  }, [state])

  const visitCount = state.visits.filter((v) => v.date === DEMO_DATE).length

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
        <button type="button" className="secondary" onClick={() => setState(resetState())}>
          Palauta demodata
        </button>
      </header>

      <DayView state={state} date={DEMO_DATE} />

      <p className="note">Kaikki henkilöt, asiakkaat ja tiedot ovat kuvitteellisia.</p>
    </main>
  )
}

export default App
