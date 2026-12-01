// Tallennus selaimen localStorageen.
//
// localStorage voi olla estetty (esim. yksityinen ikkuna tai evästeasetukset) tai sisältää
// vanhan version dataa. Siksi jokainen käyttö on try/catchin sisällä, ja virhetilanteessa
// palataan demodataan. Sovellus toimii aina, vaikka tallennus ei onnistuisi.

import type { DemoState } from '../domain/types'
import { createDemoState } from './demoData'

// Versio avaimessa: jos tietomalli muuttuu, vanha tallennus ohitetaan automaattisesti.
const STORAGE_KEY = 'siivousvuoro-demo:v1'

export function loadState(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (looksLikeDemoState(parsed)) return parsed
    }
  } catch {
    // Lukeminen tai jäsennys epäonnistui – käytetään demodataa
  }
  return createDemoState()
}

export function saveState(state: DemoState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Tallennus ei onnistunut (esim. estetty tai tila täynnä). Demo toimii silti tämän istunnon ajan.
  }
}

/** Poistaa tallennuksen ja palauttaa alkuperäisen demodatan. */
export function resetState(): DemoState {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ei haittaa – palautetaan demodata joka tapauksessa
  }
  return createDemoState()
}

/** Kevyt rakennetarkistus: kaikki odotetut listat ovat olemassa. */
function looksLikeDemoState(value: unknown): value is DemoState {
  if (typeof value !== 'object' || value === null) return false
  const keys: (keyof DemoState)[] = [
    'areas',
    'travelTimes',
    'employees',
    'sites',
    'visits',
    'absences',
    'pastVisits',
  ]
  return keys.every((key) => Array.isArray((value as Record<string, unknown>)[key]))
}
