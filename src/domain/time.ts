// Aika-apurit. Kellonajat käsitellään minuutteina vuorokauden alusta, jolloin vertailu ja laskeminen on suoraviivaista.

import type { ClockTime } from './types'

/** "08:30" → 510 */
export function toMinutes(time: ClockTime): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

/** 510 → "08:30" */
export function fromMinutes(totalMinutes: number): ClockTime {
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

/** Käynnin päättymisaika alkuajan ja keston perusteella. */
export function endTime(start: ClockTime, durationMinutes: number): ClockTime {
  return fromMinutes(toMinutes(start) + durationMinutes)
}

/** Ovatko kaksi aikaväliä päällekkäin? Välit ovat puoliavoimia: 8–9 ja 9–10 eivät ole päällekkäin. */
export function overlaps(startA: number, endA: number, startB: number, endB: number): boolean {
  return startA < endB && startB < endA
}
