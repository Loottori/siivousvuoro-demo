// Käyttöliittymän suomenkieliset nimet tietomallin tunnisteille.

import type { IsoDate, Language, QualificationType, VisitStatus } from '../domain/types'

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

/** "08:30" → "8.30" (suomalainen kellonaikamerkintä) */
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(':')
  return `${Number(hours)}.${minutes}`
}
