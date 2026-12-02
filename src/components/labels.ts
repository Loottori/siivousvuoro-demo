// Käyttöliittymän suomenkieliset nimet ja tekstit tietomallin tunnisteille.
// Logiikka palauttaa rakenteisia tietoja, ja tekstit muodostetaan vasta täällä.

import type { RejectionReason, ScorePart, Warning } from '../domain/substitutes'
import { endTime } from '../domain/time'
import type { AbsenceReason, DemoState, IsoDate, Language, QualificationType, VisitStatus } from '../domain/types'

export const qualificationLabels: Record<QualificationType, string> = {
  occupational_safety_card: 'Työturvallisuuskortti',
  deep_cleaning_training: 'Tehosiivouskoulutus',
  security_clearance: 'Turvallisuusselvitys',
  hygiene_passport: 'Hygieniapassi',
}

export const statusLabels: Record<VisitStatus, string> = {
  scheduled: 'Suunniteltu',
  reassigned: 'Siirretty korvaajalle',
  to_reschedule: 'Siirrettävä – ota yhteys asiakkaaseen',
  completed: 'Tehty',
}

export const languageLabels: Record<Language, string> = {
  fi: 'suomi',
  sv: 'ruotsi',
  en: 'englanti',
  et: 'viro',
  ru: 'venäjä',
}

/**
 * "2026-12-07" → "Maanantai 7.12.2026". Päivä luodaan paikallisena, jotta aikavyöhyke ei siirrä sitä.
 * Viikonpäivä muotoillaan erikseen, koska koko päiväyksen muotoilu antaisi muodon "maanantaina".
 */
export function formatDateLong(date: IsoDate): string {
  const [year, month, day] = date.split('-').map(Number)
  const weekday = new Intl.DateTimeFormat('fi-FI', { weekday: 'long' }).format(new Date(year, month - 1, day))
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${day}.${month}.${year}`
}

export const absenceLabels: Record<AbsenceReason, string> = {
  sick: 'Sairas',
  child_sick: 'Lapsi sairas',
  other: 'Poissa',
}

/** "08:30" → "8.30" (suomalainen kellonaikamerkintä) */
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(':')
  return `${Number(hours)}.${minutes}`
}

/** Käynnin aikaväli, esim. "7.30–9.00" */
export function formatTimeRange(start: string, durationMinutes: number): string {
  return `${formatTime(start)}–${formatTime(endTime(start, durationMinutes))}`
}

/** "2026-03-31" → "3/2026" */
function formatMonthYear(date: IsoDate): string {
  const [year, month] = date.split('-')
  return `${Number(month)}/${year}`
}

const numberFormat = new Intl.NumberFormat('fi-FI', { maximumFractionDigits: 1 })
const pointsFormat = new Intl.NumberFormat('fi-FI', { maximumFractionDigits: 1, signDisplay: 'exceptZero' })

/** Pisteet etumerkillä, esim. "+20" tai "−17,5" */
export function formatPoints(points: number): string {
  return pointsFormat.format(points)
}

export function formatScorePart(part: ScorePart): string {
  switch (part.kind) {
    case 'same_area':
      return 'Sama alue'
    case 'language':
      return 'Asiakkaan kieli'
    case 'past_visits':
      return `Aiemmat käynnit kohteessa (${part.count})`
    case 'workload':
      return `Kuormitus tänään ${numberFormat.format(part.bookedMinutes / 60)} h`
  }
}

/** Karsintasyy luettavana tekstinä. Tila tarvitaan, jotta muiden käyntien kohteet saadaan nimellä. */
export function formatReason(reason: RejectionReason, state: DemoState): string {
  const customerOf = (visitId: string) => {
    const visit = state.visits.find((v) => v.id === visitId)
    return state.sites.find((s) => s.id === visit?.siteId)?.customerName ?? visitId
  }

  switch (reason.kind) {
    case 'absent':
      return 'Poissa tänään'
    case 'outside_work_hours':
      return `Käynti ei mahdu työaikaan ${formatTime(reason.workStart)}–${formatTime(reason.workEnd)}`
    case 'missing_qualification':
      return `${qualificationLabels[reason.type]} puuttuu`
    case 'expired_qualification':
      return `${qualificationLabels[reason.type]} vanhentunut ${formatMonthYear(reason.validUntil)}`
    case 'overlap':
      return `Päällekkäinen käynti ${formatTime(reason.start)}–${formatTime(reason.end)} (${customerOf(reason.visitId)})`
    case 'travel_from_previous':
      return `Ei ehdi edelliseltä käynniltä (${customerOf(reason.visitId)}): perillä vasta ${formatTime(reason.arrival)} pysäköinteineen`
    case 'travel_to_next':
      return `Ei ehdi seuraavalle käynnille (${customerOf(reason.visitId)}, alkaa ${formatTime(reason.nextStart)}): perillä vasta ${formatTime(reason.arrival)}`
  }
}

export function formatWarning(warning: Warning, state: DemoState): string {
  switch (warning.kind) {
    case 'key_with_absent_employee': {
      const name = state.employees.find((e) => e.id === warning.employeeId)?.name
      return `Avain on sairastuneella${name ? ` (${name})` : ''} – sovi avaimen luovutus`
    }
  }
}
