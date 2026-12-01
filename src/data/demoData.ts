// Kuvitteellinen esimerkkidata. Kaikki nimet, asiakkaat ja tiedot on keksitty.
//
// Data on rakennettu niin, että Aino Virtasen sairastuminen näyttää kaikki korvaajalogiikan tapaukset:
//  - Kalliontorni 07.30: kaksi sopivaa korvaajaa (Kati on käynyt kohteessa ennenkin, Mikko ei).
//    Sannan työturvallisuuskortti on vanhentunut 3/2026. Kohteen avain on Ainolla.
//  - Remonttikohteen loppusiivous 09.30: tehosiivouskoulutus on vain Jonaksella, joka puhuu myös
//    asiakkaan toivomaa ruotsia.
//  - Hammaslääkäriasema 13.00: ei korvaajaa. Tiina ehtisi Herttoniemestä vasta 13.15
//    (ajo 15 min + Kallion pysäköinti 15 min), ja Olga on varattu. Käynti siirtyy siirrettäviin.

import type { Area, DemoState, Employee, PastVisit, Site, TravelTime, Visit } from '../domain/types'

/**
 * Demopäivä. Kiinteä päivä, jotta demo toimii samoin katselupäivästä riippumatta.
 * Kaikki demon käynnit ovat tälle päivälle, ja pätevyyksiä verrataan käyntipäivään.
 */
export const DEMO_DATE = '2026-12-07' // maanantai

const areas: Area[] = [
  { id: 'kallio', name: 'Kallio', parkingMinutes: 15 },
  { id: 'kamppi', name: 'Kamppi', parkingMinutes: 15 },
  { id: 'pasila', name: 'Pasila', parkingMinutes: 10 },
  { id: 'herttoniemi', name: 'Herttoniemi', parkingMinutes: 5 },
  { id: 'leppavaara', name: 'Leppävaara', parkingMinutes: 5 },
  { id: 'tikkurila', name: 'Tikkurila', parkingMinutes: 5 },
]

// Ajoajat minuutteina. Jokainen pari on listassa kerran, ja haku tehdään kumpaankin suuntaan.
const travelTimes: TravelTime[] = [
  // Saman alueen sisällä
  ...areas.map((a) => ({ fromAreaId: a.id, toAreaId: a.id, minutes: 5 })),
  { fromAreaId: 'kallio', toAreaId: 'kamppi', minutes: 10 },
  { fromAreaId: 'kallio', toAreaId: 'pasila', minutes: 10 },
  { fromAreaId: 'kallio', toAreaId: 'herttoniemi', minutes: 15 },
  { fromAreaId: 'kallio', toAreaId: 'leppavaara', minutes: 25 },
  { fromAreaId: 'kallio', toAreaId: 'tikkurila', minutes: 25 },
  { fromAreaId: 'kamppi', toAreaId: 'pasila', minutes: 10 },
  { fromAreaId: 'kamppi', toAreaId: 'herttoniemi', minutes: 20 },
  { fromAreaId: 'kamppi', toAreaId: 'leppavaara', minutes: 20 },
  { fromAreaId: 'kamppi', toAreaId: 'tikkurila', minutes: 30 },
  { fromAreaId: 'pasila', toAreaId: 'herttoniemi', minutes: 20 },
  { fromAreaId: 'pasila', toAreaId: 'leppavaara', minutes: 20 },
  { fromAreaId: 'pasila', toAreaId: 'tikkurila', minutes: 20 },
  { fromAreaId: 'herttoniemi', toAreaId: 'leppavaara', minutes: 35 },
  { fromAreaId: 'herttoniemi', toAreaId: 'tikkurila', minutes: 25 },
  { fromAreaId: 'leppavaara', toAreaId: 'tikkurila', minutes: 30 },
]

const employees: Employee[] = [
  {
    id: 'e1',
    name: 'Aino Virtanen',
    homeAreaId: 'kallio',
    languages: ['fi', 'sv'],
    workStart: '07:00',
    workEnd: '15:00',
    qualifications: [
      { type: 'occupational_safety_card', validUntil: '2028-05-31' },
      { type: 'deep_cleaning_training', validUntil: '2027-09-30' },
      { type: 'hygiene_passport', validUntil: '2029-01-31' },
    ],
  },
  {
    id: 'e2',
    name: 'Mikko Laine',
    homeAreaId: 'kamppi',
    languages: ['fi', 'en'],
    workStart: '07:00',
    workEnd: '15:00',
    qualifications: [
      { type: 'occupational_safety_card', validUntil: '2027-11-30' },
      { type: 'security_clearance', validUntil: '2028-02-29' },
    ],
  },
  {
    id: 'e3',
    name: 'Sanna Heikkilä',
    homeAreaId: 'kallio',
    languages: ['fi'],
    workStart: '07:00',
    workEnd: '15:00',
    qualifications: [
      { type: 'occupational_safety_card', validUntil: '2026-03-31' }, // vanhentunut
      { type: 'deep_cleaning_training', validUntil: '2027-06-30' },
    ],
  },
  {
    id: 'e4',
    name: 'Olga Petrova',
    homeAreaId: 'pasila',
    languages: ['ru', 'fi', 'en'],
    workStart: '08:00',
    workEnd: '16:00',
    qualifications: [
      { type: 'occupational_safety_card', validUntil: '2027-08-31' },
      { type: 'hygiene_passport', validUntil: '2027-04-30' },
    ],
  },
  {
    id: 'e5',
    name: 'Jonas Lindqvist',
    homeAreaId: 'pasila',
    languages: ['sv', 'fi'],
    workStart: '07:00',
    workEnd: '15:00',
    qualifications: [
      { type: 'occupational_safety_card', validUntil: '2028-01-31' },
      { type: 'deep_cleaning_training', validUntil: '2027-12-31' },
    ],
  },
  {
    id: 'e6',
    name: 'Kati Mäkelä',
    homeAreaId: 'herttoniemi',
    languages: ['fi'],
    workStart: '07:00',
    workEnd: '15:00',
    qualifications: [
      { type: 'occupational_safety_card', validUntil: '2027-10-31' },
      { type: 'security_clearance', validUntil: '2027-01-15' },
    ],
  },
  {
    id: 'e7',
    name: 'Tiina Saar',
    homeAreaId: 'tikkurila',
    languages: ['et', 'fi'],
    workStart: '07:00',
    workEnd: '15:00',
    qualifications: [
      { type: 'occupational_safety_card', validUntil: '2028-03-31' },
      { type: 'hygiene_passport', validUntil: '2028-06-30' },
    ],
  },
  {
    id: 'e8',
    name: 'Samuel Ahonen',
    homeAreaId: 'leppavaara',
    languages: ['fi', 'en'],
    workStart: '10:00',
    workEnd: '14:00', // osa-aikainen
    qualifications: [{ type: 'occupational_safety_card', validUntil: '2027-05-31' }],
  },
]

const sites: Site[] = [
  {
    id: 's1',
    customerName: 'As Oy Kalliontorni',
    areaId: 'kallio',
    requiredQualifications: ['occupational_safety_card'],
    preferredLanguage: 'fi',
    keyHolderId: 'e1',
  },
  {
    id: 's2',
    customerName: 'Hammaslääkäriasema Hymyhuuli',
    areaId: 'kallio',
    requiredQualifications: ['occupational_safety_card', 'hygiene_passport'],
    preferredLanguage: 'fi',
    keyHolderId: null,
  },
  {
    id: 's3',
    customerName: 'Arkkitehtitoimisto Kaari Oy',
    areaId: 'kamppi',
    requiredQualifications: ['occupational_safety_card'],
    preferredLanguage: 'en',
    keyHolderId: null,
  },
  {
    id: 's4',
    customerName: 'Ravintola Saaristo',
    areaId: 'kamppi',
    requiredQualifications: ['occupational_safety_card', 'hygiene_passport'],
    preferredLanguage: 'sv',
    keyHolderId: null,
  },
  {
    id: 's5',
    customerName: 'Ohjelmistotalo Bittiranta Oy',
    areaId: 'pasila',
    requiredQualifications: ['occupational_safety_card', 'security_clearance'],
    preferredLanguage: 'en',
    keyHolderId: 'e2',
  },
  {
    id: 's6',
    customerName: 'Päiväkoti Satakieli',
    areaId: 'pasila',
    requiredQualifications: ['hygiene_passport'],
    preferredLanguage: 'fi',
    keyHolderId: null,
  },
  {
    id: 's7',
    customerName: 'Lääkärikeskus Itäranta',
    areaId: 'herttoniemi',
    requiredQualifications: ['occupational_safety_card', 'hygiene_passport'],
    preferredLanguage: 'fi',
    keyHolderId: null,
  },
  {
    id: 's8',
    customerName: 'Logistiikkavarasto Itä Oy',
    areaId: 'herttoniemi',
    requiredQualifications: ['occupational_safety_card', 'security_clearance'],
    preferredLanguage: 'fi',
    keyHolderId: 'e6',
  },
  {
    id: 's9',
    customerName: 'Kuntosali Voimala',
    areaId: 'leppavaara',
    requiredQualifications: [],
    preferredLanguage: 'fi',
    keyHolderId: null,
  },
  {
    id: 's10',
    customerName: 'As Oy Sellonpiha',
    areaId: 'leppavaara',
    requiredQualifications: [],
    preferredLanguage: null,
    keyHolderId: null,
  },
  {
    id: 's11',
    customerName: 'Tilitoimisto Tikkula Ky',
    areaId: 'tikkurila',
    requiredQualifications: ['occupational_safety_card'],
    preferredLanguage: 'fi',
    keyHolderId: null,
  },
  {
    id: 's12',
    customerName: 'Remonttikohde Hämeentie (loppusiivous)',
    areaId: 'kallio',
    requiredQualifications: ['occupational_safety_card', 'deep_cleaning_training'],
    preferredLanguage: 'sv',
    keyHolderId: null,
  },
]

/** Lyhenne demopäivän käynnin luomiseen. */
function visit(id: string, siteId: string, employeeId: string, start: string, durationMinutes: number): Visit {
  return {
    id,
    siteId,
    date: DEMO_DATE,
    start,
    durationMinutes,
    employeeId,
    originalEmployeeId: null,
    status: 'scheduled',
  }
}

const visits: Visit[] = [
  // Aino Virtanen
  visit('v01', 's1', 'e1', '07:30', 90),
  visit('v02', 's12', 'e1', '09:30', 180),
  visit('v03', 's2', 'e1', '13:00', 90),
  // Mikko Laine
  visit('v04', 's5', 'e2', '09:30', 120),
  visit('v05', 's3', 'e2', '12:30', 90),
  // Sanna Heikkilä (vain kohteita, jotka eivät vaadi pätevyyksiä)
  visit('v06', 's9', 'e3', '08:00', 90),
  // Olga Petrova
  visit('v07', 's4', 'e4', '08:00', 90),
  visit('v08', 's6', 'e4', '13:00', 120),
  // Jonas Lindqvist
  visit('v09', 's3', 'e5', '07:00', 90),
  visit('v10', 's10', 'e5', '13:30', 90),
  // Kati Mäkelä
  visit('v11', 's8', 'e6', '10:00', 120),
  visit('v12', 's9', 'e6', '13:00', 90),
  // Tiina Saar
  visit('v13', 's11', 'e7', '07:30', 120),
  visit('v14', 's7', 'e7', '10:45', 120),
  // Samuel Ahonen
  visit('v15', 's10', 'e8', '10:30', 120),
]

// Aiemmat käynnit pisteytystä varten ("tuntee kohteen").
const pastVisits: PastVisit[] = [
  { siteId: 's1', employeeId: 'e6', date: '2026-11-02' },
  { siteId: 's1', employeeId: 'e6', date: '2026-11-16' },
  { siteId: 's1', employeeId: 'e6', date: '2026-11-30' },
  { siteId: 's1', employeeId: 'e2', date: '2026-10-19' },
  { siteId: 's2', employeeId: 'e4', date: '2026-11-09' },
  { siteId: 's2', employeeId: 'e4', date: '2026-11-23' },
  { siteId: 's2', employeeId: 'e7', date: '2026-10-26' },
  { siteId: 's3', employeeId: 'e5', date: '2026-11-30' },
  { siteId: 's5', employeeId: 'e2', date: '2026-11-30' },
  { siteId: 's7', employeeId: 'e7', date: '2026-11-30' },
  { siteId: 's11', employeeId: 'e7', date: '2026-11-30' },
]

/** Luo uuden, muokkaamattoman kopion demodatasta. Käytetään alussa ja "Palauta demodata" -painikkeessa. */
export function createDemoState(): DemoState {
  return structuredClone({
    areas,
    travelTimes,
    employees,
    sites,
    visits,
    absences: [],
    pastVisits,
  })
}
