// Korvaajalogiikka. Puhtaita funktioita: data tulee parametrina ja tulos palautetaan uutena arvona.
// Moduuli ei tiedÃ¤ Reactista eikÃ¤ selaimesta, joten sitÃ¤ voi testata suoraan ja siirtÃ¤Ã¤ myÃ¶hemmin backendiin.
//
// Toimintaperiaate:
//  1. Pakolliset ehdot karsivat ehdokkaat. Kaikki syyt kerÃ¤tÃ¤Ã¤n, jotta tyÃ¶njohtaja nÃ¤kee koko kuvan.
//  2. JÃ¤ljelle jÃ¤Ã¤neet pisteytetÃ¤Ã¤n, ja pisteet palautetaan eriteltyinÃ¤.
//  3. Ehdokkaat lasketaan aina nykyisestÃ¤ tilasta, joten jo vahvistetut korvaukset nÃ¤kyvÃ¤t varauksina.

import { fromMinutes, overlaps, toMinutes } from './time'
import type {
  AbsenceReason,
  ClockTime,
  DemoState,
  Employee,
  IsoDate,
  QualificationType,
  Site,
  Visit,
} from './types'

// Pisteytyksen painot. Sama alue painaa eniten, koska siirtymÃ¤t ovat siivousyrityksen suurin
// piilokustannus. Kuormitus vain tasaa: +30 vastaa kuuden tunnin kuormituseroa.
export const SCORE_SAME_AREA = 30
export const SCORE_LANGUAGE = 20
export const SCORE_PER_PAST_VISIT = 10
export const SCORE_PAST_VISITS_MAX = 30
export const SCORE_PER_BOOKED_HOUR = -5

/** Syy, miksi tyÃ¶ntekijÃ¤ ei kÃ¤y korvaajaksi. KÃ¤yttÃ¶liittymÃ¤ muotoilee nÃ¤istÃ¤ tekstin. */
export type RejectionReason =
  | { kind: 'absent' }
  | { kind: 'outside_work_hours'; workStart: ClockTime; workEnd: ClockTime }
  | { kind: 'missing_qualification'; type: QualificationType }
  | { kind: 'expired_qualification'; type: QualificationType; validUntil: IsoDate }
  | { kind: 'overlap'; visitId: string; start: ClockTime; end: ClockTime }
  /** EdelliseltÃ¤ kÃ¤ynniltÃ¤ ehtisi perille vasta ajassa `arrival` */
  | { kind: 'travel_from_previous'; visitId: string; arrival: ClockTime }
  /** Seuraavalle kÃ¤ynnille ehtisi vasta ajassa `arrival`, vaikka se alkaa `nextStart` */
  | { kind: 'travel_to_next'; visitId: string; arrival: ClockTime; nextStart: ClockTime }

export type ScorePart =
  | { kind: 'same_area'; points: number }
  | { kind: 'language'; points: number }
  | { kind: 'past_visits'; points: number; count: number }
  | { kind: 'workload'; points: number; bookedMinutes: number }

export interface Candidate {
  employeeId: string
  score: number
  scoreParts: ScorePart[]
}

export interface Rejected {
  employeeId: string
  reasons: RejectionReason[]
}

/** Huomio, joka ei vaikuta pisteisiin, mutta tyÃ¶njohtajan on hyvÃ¤ tietÃ¤Ã¤. */
export type Warning = { kind: 'key_with_absent_employee'; employeeId: string }

export interface CandidateResult {
  /** Sopivat korvaajat parhaasta alkaen */
  eligible: Candidate[]
  rejected: Rejected[]
  warnings: Warning[]
}

// --- Apufunktiot ------------------------------------------------------------

/** Ajoaika alueiden vÃ¤lillÃ¤. Taulukossa jokainen pari on vain kerran, joten haetaan kumpaankin suuntaan. */
export function travelMinutes(state: DemoState, fromAreaId: string, toAreaId: string): number {
  const row = state.travelTimes.find(
    (t) =>
      (t.fromAreaId === fromAreaId && t.toAreaId === toAreaId) ||
      (t.fromAreaId === toAreaId && t.toAreaId === fromAreaId),
  )
  if (!row) throw new Error(`Ajoaika puuttuu: ${fromAreaId} â†’ ${toAreaId}`)
  return row.minutes
}

function parkingMinutes(state: DemoState, areaId: string): number {
  return state.areas.find((a) => a.id === areaId)?.parkingMinutes ?? 0
}

function getSite(state: DemoState, siteId: string): Site {
  const site = state.sites.find((s) => s.id === siteId)
  if (!site) throw new Error(`Kohdetta ei lÃ¶ydy: ${siteId}`)
  return site
}

function isAbsent(state: DemoState, employeeId: string, date: IsoDate): boolean {
  return state.absences.some((a) => a.employeeId === employeeId && a.date === date)
}

/** TyÃ¶ntekijÃ¤n muut kÃ¤ynnit samana pÃ¤ivÃ¤nÃ¤ aikajÃ¤rjestyksessÃ¤. */
function otherVisitsOfDay(state: DemoState, employeeId: string, visit: Visit): Visit[] {
  return state.visits
    .filter((v) => v.employeeId === employeeId && v.date === visit.date && v.id !== visit.id)
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))
}

/** Tarvitseeko kÃ¤ynti korvaajan: sen siivooja on poissa, eikÃ¤ kÃ¤yntiÃ¤ ole vielÃ¤ siirretty siirrettÃ¤vÃ¤ksi. */
export function needsSubstitute(state: DemoState, visit: Visit): boolean {
  return visit.employeeId !== null && visit.status !== 'completed' && isAbsent(state, visit.employeeId, visit.date)
}

// --- Pakolliset ehdot ---------------------------------------------------------

function rejectionReasons(state: DemoState, employee: Employee, visit: Visit, site: Site): RejectionReason[] {
  const reasons: RejectionReason[] = []
  const start = toMinutes(visit.start)
  const end = start + visit.durationMinutes

  if (isAbsent(state, employee.id, visit.date)) reasons.push({ kind: 'absent' })

  if (start < toMinutes(employee.workStart) || end > toMinutes(employee.workEnd)) {
    reasons.push({ kind: 'outside_work_hours', workStart: employee.workStart, workEnd: employee.workEnd })
  }

  // PÃ¤tevyyden on oltava voimassa kÃ¤yntipÃ¤ivÃ¤nÃ¤. validUntil on viimeinen voimassaolopÃ¤ivÃ¤.
  for (const type of site.requiredQualifications) {
    const qualification = employee.qualifications.find((q) => q.type === type)
    if (!qualification) {
      reasons.push({ kind: 'missing_qualification', type })
    } else if (qualification.validUntil < visit.date) {
      reasons.push({ kind: 'expired_qualification', type, validUntil: qualification.validUntil })
    }
  }

  const others = otherVisitsOfDay(state, employee.id, visit)
  let previous: { visit: Visit; end: number } | null = null
  let next: { visit: Visit; start: number } | null = null

  for (const other of others) {
    const otherStart = toMinutes(other.start)
    const otherEnd = otherStart + other.durationMinutes
    if (overlaps(start, end, otherStart, otherEnd)) {
      reasons.push({ kind: 'overlap', visitId: other.id, start: other.start, end: fromMinutes(otherEnd) })
    } else if (otherEnd <= start) {
      // Lista on aikajÃ¤rjestyksessÃ¤, joten viimeinen ennen kÃ¤yntiÃ¤ pÃ¤Ã¤ttyvÃ¤ jÃ¤Ã¤ voimaan
      if (!previous || otherEnd > previous.end) previous = { visit: other, end: otherEnd }
    } else if (!next) {
      next = { visit: other, start: otherStart }
    }
  }

  // SiirtymÃ¤ tarkistetaan vain kÃ¤yntien vÃ¤lillÃ¤: ajo + mÃ¤Ã¤rÃ¤npÃ¤Ã¤n pysÃ¤kÃ¶inti.
  // Aamun ensimmÃ¤istÃ¤ matkaa kotoa ei lasketa (kÃ¤yttÃ¤jÃ¤n pÃ¤Ã¤tÃ¶s 1.12.2026).
  if (previous) {
    const fromArea = getSite(state, previous.visit.siteId).areaId
    const arrival = previous.end + travelMinutes(state, fromArea, site.areaId) + parkingMinutes(state, site.areaId)
    if (arrival > start) {
      reasons.push({ kind: 'travel_from_previous', visitId: previous.visit.id, arrival: fromMinutes(arrival) })
    }
  }
  if (next) {
    const toArea = getSite(state, next.visit.siteId).areaId
    const arrival = end + travelMinutes(state, site.areaId, toArea) + parkingMinutes(state, toArea)
    if (arrival > next.start) {
      reasons.push({
        kind: 'travel_to_next',
        visitId: next.visit.id,
        arrival: fromMinutes(arrival),
        nextStart: next.visit.start,
      })
    }
  }

  return reasons
}

// --- Pisteytys --------------------------------------------------------------

function scoreParts(state: DemoState, employee: Employee, visit: Visit, site: Site): ScorePart[] {
  const parts: ScorePart[] = []

  if (employee.homeAreaId === site.areaId) parts.push({ kind: 'same_area', points: SCORE_SAME_AREA })

  if (site.preferredLanguage && employee.languages.includes(site.preferredLanguage)) {
    parts.push({ kind: 'language', points: SCORE_LANGUAGE })
  }

  const pastCount = state.pastVisits.filter(
    (p) => p.siteId === site.id && p.employeeId === employee.id && p.date < visit.date,
  ).length
  if (pastCount > 0) {
    parts.push({
      kind: 'past_visits',
      points: Math.min(pastCount * SCORE_PER_PAST_VISIT, SCORE_PAST_VISITS_MAX),
      count: pastCount,
    })
  }

  // Tasainen kuormitus: jokainen jo varattu tunti vÃ¤hentÃ¤Ã¤ pisteitÃ¤
  const bookedMinutes = otherVisitsOfDay(state, employee.id, visit).reduce((sum, v) => sum + v.durationMinutes, 0)
  if (bookedMinutes > 0) {
    parts.push({ kind: 'workload', points: (bookedMinutes / 60) * SCORE_PER_BOOKED_HOUR, bookedMinutes })
  }

  return parts
}

// --- Julkinen rajapinta -----------------------------------------------------

/** Korvaajaehdokkaat kÃ¤ynnille: sopivat pisteineen, karsitut syineen sekÃ¤ varoitukset. */
export function findCandidates(state: DemoState, visit: Visit): CandidateResult {
  const site = getSite(state, visit.siteId)
  const eligible: Candidate[] = []
  const rejected: Rejected[] = []

  // KÃ¤ynnin nykyinen (poissa oleva) siivooja ei ole oma korvaajansa
  for (const employee of state.employees.filter((e) => e.id !== visit.employeeId)) {
    const reasons = rejectionReasons(state, employee, visit, site)
    if (reasons.length > 0) {
      rejected.push({ employeeId: employee.id, reasons })
    } else {
      const parts = scoreParts(state, employee, visit, site)
      eligible.push({ employeeId: employee.id, score: parts.reduce((sum, p) => sum + p.points, 0), scoreParts: parts })
    }
  }

  // Paras ensin. TasapisteissÃ¤ nimen mukaan, jotta jÃ¤rjestys on aina sama.
  const nameOf = (id: string) => state.employees.find((e) => e.id === id)?.name ?? id
  eligible.sort((a, b) => b.score - a.score || nameOf(a.employeeId).localeCompare(nameOf(b.employeeId), 'fi'))

  const warnings: Warning[] = []
  if (site.keyHolderId && isAbsent(state, site.keyHolderId, visit.date)) {
    warnings.push({ kind: 'key_with_absent_employee', employeeId: site.keyHolderId })
  }

  return { eligible, rejected, warnings }
}

/**
 * Merkitsee tyÃ¶ntekijÃ¤n poissaolevaksi. HÃ¤nen pÃ¤ivÃ¤n kÃ¤ynneistÃ¤Ã¤n ne, joille ei lÃ¶ydy yhtÃ¤Ã¤n
 * korvaajaa, siirretÃ¤Ã¤n heti tilaan "SiirrettÃ¤vÃ¤". Muut jÃ¤Ã¤vÃ¤t odottamaan tyÃ¶njohtajan valintaa.
 */
export function markSick(
  state: DemoState,
  employeeId: string,
  date: IsoDate,
  reason: AbsenceReason = 'sick',
): DemoState {
  let next: DemoState = isAbsent(state, employeeId, date)
    ? state
    : { ...state, absences: [...state.absences, { employeeId, date, reason }] }

  const affected = next.visits
    .filter((v) => v.employeeId === employeeId && v.date === date && v.status !== 'completed')
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))

  for (const visit of affected) {
    if (findCandidates(next, visit).eligible.length === 0) next = markToReschedule(next, visit.id)
  }
  return next
}

/** Vahvistaa korvaajan. HylkÃ¤Ã¤ valinnan, jos tyÃ¶ntekijÃ¤ ei tÃ¤ytÃ¤ pakollisia ehtoja. */
export function assignSubstitute(state: DemoState, visitId: string, employeeId: string): DemoState {
  const visit = state.visits.find((v) => v.id === visitId)
  if (!visit) throw new Error(`KÃ¤yntiÃ¤ ei lÃ¶ydy: ${visitId}`)
  if (!findCandidates(state, visit).eligible.some((c) => c.employeeId === employeeId)) {
    throw new Error(`${employeeId} ei sovi kÃ¤ynnin ${visitId} korvaajaksi`)
  }
  return updateVisit(state, visitId, (v) => ({
    ...v,
    employeeId,
    // AlkuperÃ¤inen tekijÃ¤ sÃ¤ilyy, vaikka kÃ¤ynti siirtyisi useamman kerran
    originalEmployeeId: v.originalEmployeeId ?? v.employeeId,
    status: 'reassigned',
  }))
}

/** SiirtÃ¤Ã¤ kÃ¤ynnin tilaan "SiirrettÃ¤vÃ¤ â€“ ota yhteys asiakkaaseen". */
export function markToReschedule(state: DemoState, visitId: string): DemoState {
  return updateVisit(state, visitId, (v) => ({
    ...v,
    employeeId: null,
    originalEmployeeId: v.originalEmployeeId ?? v.employeeId,
    status: 'to_reschedule',
  }))
}

function updateVisit(state: DemoState, visitId: string, change: (visit: Visit) => Visit): DemoState {
  return { ...state, visits: state.visits.map((v) => (v.id === visitId ? change(v) : v)) }
}
