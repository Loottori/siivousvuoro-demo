// Tietomalli. Sama rakenne on kuvattu relaatiotietokantana tiedostossa schema.sql.
//
// Päivämäärät ovat ISO-muotoisia merkkijonoja ("2026-12-07") ja kellonajat muotoa "HH:MM".
// Näin vältetään aikavyöhykeongelmat, ja ISO-päivämääriä voi verrata suoraan merkkijonoina.

/** ISO-päivämäärä, esim. "2026-12-07" */
export type IsoDate = string

/** Kellonaika muodossa "HH:MM", esim. "08:30" */
export type ClockTime = string

/** Kielikoodi (ISO 639-1) */
export type Language = 'fi' | 'sv' | 'en' | 'et' | 'ru'

export type QualificationType =
  | 'occupational_safety_card' // Työturvallisuuskortti
  | 'deep_cleaning_training' // Tehosiivouskoulutus
  | 'security_clearance' // Turvallisuusselvitys
  | 'hygiene_passport' // Hygieniapassi

export interface Area {
  id: string
  name: string
  /** Pysäköintiin ja kohteeseen kävelyyn kuluva lisäaika alueella (min) */
  parkingMinutes: number
}

/** Kahden alueen välinen ajoaika. Symmetrinen: sama aika kumpaankin suuntaan. */
export interface TravelTime {
  fromAreaId: string
  toAreaId: string
  minutes: number
}

export interface Qualification {
  type: QualificationType
  /** Viimeinen voimassaolopäivä (päivä mukaan lukien) */
  validUntil: IsoDate
}

export interface Employee {
  id: string
  name: string
  homeAreaId: string
  languages: Language[]
  /** Työajan alku ja loppu käyntipäivänä */
  workStart: ClockTime
  workEnd: ClockTime
  qualifications: Qualification[]
}

export interface Site {
  id: string
  customerName: string
  areaId: string
  /** Pätevyydet, jotka siivoojalla on oltava voimassa käyntipäivänä */
  requiredQualifications: QualificationType[]
  /** Asiakkaan toivoma asiointikieli, jos sellainen on */
  preferredLanguage: Language | null
  /** Työntekijä, jolla on kohteen avain. null = avain säilytetään toimistolla. */
  keyHolderId: string | null
}

export type VisitStatus =
  | 'scheduled' // Suunniteltu
  | 'reassigned' // Siirretty korvaajalle
  | 'to_reschedule' // Siirrettävä – ota yhteys asiakkaaseen
  | 'completed' // Tehty (aiemmat käynnit)

export interface Visit {
  id: string
  siteId: string
  date: IsoDate
  start: ClockTime
  durationMinutes: number
  /** Siivooja. null, jos käynti odottaa uutta ajankohtaa (to_reschedule). */
  employeeId: string | null
  /** Alkuperäinen siivooja, jos käynti on siirretty toiselle tai jäänyt ilman tekijää */
  originalEmployeeId: string | null
  status: VisitStatus
}

export type AbsenceReason =
  | 'sick' // Sairaus
  | 'child_sick' // Lapsen sairaus
  | 'other' // Muu

export interface Absence {
  employeeId: string
  date: IsoDate
  reason: AbsenceReason
}

/**
 * Aiempi käynti kohteessa. Tätä käytetään pisteytyksessä: kohteen jo tunteva siivooja on parempi korvaaja.
 * Tietokannassa nämä ovat tavallisia visit-rivejä tilassa 'completed'. Demossa riittää kevyt lista.
 */
export interface PastVisit {
  siteId: string
  employeeId: string
  date: IsoDate
}

/** Koko sovelluksen data yhtenä kokonaisuutena (tallennetaan localStorageen). */
export interface DemoState {
  areas: Area[]
  travelTimes: TravelTime[]
  employees: Employee[]
  sites: Site[]
  visits: Visit[]
  absences: Absence[]
  pastVisits: PastVisit[]
}
