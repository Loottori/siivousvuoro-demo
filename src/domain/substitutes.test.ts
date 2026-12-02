import { describe, expect, it } from 'vitest'
import { createDemoState } from '../data/demoData'
import { assignSubstitute, findCandidates, markSick, markToReschedule } from './substitutes'
import type { DemoState, Employee, Visit } from './types'

// --- Testiaineisto ------------------------------------------------------------
//
// Kaksi aluetta: A (pysäköinti 15 min) ja B (pysäköinti 5 min), välimatka 20 min.
// Kohde "kohde" on alueella A, vaatii työturvallisuuskortin ja toivoo suomea. Avain on Sairaalla.
// Korvattava käynti "kohde" klo 10.00–11.00 maanantaina 7.12.2026. Tekijä Sairas (merkitään poissaolevaksi).

const DATE = '2026-12-07'

function employee(id: string, overrides: Partial<Employee> = {}): Employee {
  return {
    id,
    name: id,
    homeAreaId: 'B',
    languages: ['fi'],
    workStart: '07:00',
    workEnd: '16:00',
    qualifications: [{ type: 'occupational_safety_card', validUntil: '2028-01-01' }],
    ...overrides,
  }
}

function visit(id: string, employeeId: string, start: string, durationMinutes: number, siteId = 'kohde'): Visit {
  return {
    id,
    siteId,
    date: DATE,
    start,
    durationMinutes,
    employeeId,
    originalEmployeeId: null,
    status: 'scheduled',
  }
}

/** Perustila, johon kukin testi lisää tarvitsemansa työntekijät ja käynnit. */
function baseState(employees: Employee[] = [], visits: Visit[] = []): DemoState {
  return {
    areas: [
      { id: 'A', name: 'Alue A', parkingMinutes: 15 },
      { id: 'B', name: 'Alue B', parkingMinutes: 5 },
    ],
    travelTimes: [
      { fromAreaId: 'A', toAreaId: 'A', minutes: 5 },
      { fromAreaId: 'B', toAreaId: 'B', minutes: 5 },
      { fromAreaId: 'A', toAreaId: 'B', minutes: 20 },
    ],
    employees: [employee('Sairas', { homeAreaId: 'A' }), ...employees],
    sites: [
      {
        id: 'kohde',
        customerName: 'Testikohde',
        areaId: 'A',
        requiredQualifications: ['occupational_safety_card'],
        preferredLanguage: 'fi',
        keyHolderId: 'Sairas',
      },
      {
        id: 'muu-A',
        customerName: 'Muu kohde A',
        areaId: 'A',
        requiredQualifications: [],
        preferredLanguage: null,
        keyHolderId: null,
      },
      {
        id: 'muu-B',
        customerName: 'Muu kohde B',
        areaId: 'B',
        requiredQualifications: [],
        preferredLanguage: null,
        keyHolderId: null,
      },
    ],
    visits: [visit('korvattava', 'Sairas', '10:00', 60), ...visits],
    absences: [{ employeeId: 'Sairas', date: DATE, reason: 'sick' }],
    pastVisits: [],
  }
}

function candidatesFor(state: DemoState, visitId = 'korvattava') {
  const target = state.visits.find((v) => v.id === visitId)!
  return findCandidates(state, target)
}

function reasonsOf(state: DemoState, employeeId: string) {
  return candidatesFor(state).rejected.find((r) => r.employeeId === employeeId)?.reasons ?? []
}

// --- Pakolliset ehdot -------------------------------------------------------

describe('pätevyydet', () => {
  it('vanhentunut pätevyys karsii ja kertoo vanhentumispäivän', () => {
    const state = baseState([
      employee('Vanhentunut', {
        qualifications: [{ type: 'occupational_safety_card', validUntil: '2026-03-31' }],
      }),
    ])

    expect(candidatesFor(state).eligible).toEqual([])
    expect(reasonsOf(state, 'Vanhentunut')).toEqual([
      { kind: 'expired_qualification', type: 'occupational_safety_card', validUntil: '2026-03-31' },
    ])
  })

  it('pätevyys kelpaa vielä viimeisenä voimassaolopäivänään', () => {
    const state = baseState([
      employee('Viimeinen', { qualifications: [{ type: 'occupational_safety_card', validUntil: DATE }] }),
    ])

    expect(candidatesFor(state).eligible.map((c) => c.employeeId)).toEqual(['Viimeinen'])
  })

  it('puuttuva pätevyys karsii', () => {
    const state = baseState([employee('Ilman', { qualifications: [] })])

    expect(reasonsOf(state, 'Ilman')).toEqual([
      { kind: 'missing_qualification', type: 'occupational_safety_card' },
    ])
  })
})

describe('aikataulu', () => {
  it('päällekkäinen käynti karsii', () => {
    const state = baseState([employee('Varattu')], [visit('oma', 'Varattu', '10:30', 60, 'muu-A')])

    expect(reasonsOf(state, 'Varattu')).toEqual([
      { kind: 'overlap', visitId: 'oma', start: '10:30', end: '11:30' },
    ])
  })

  it('liian lyhyt siirtymä karsii, kun pysäköinti lasketaan mukaan', () => {
    // Edellinen käynti alueella B päättyy 9.30. Pelkkä ajo (20 min) ehtisi 9.50,
    // mutta alueen A pysäköinti (15 min) siirtää perillepääsyn klo 10.05:een.
    const state = baseState([employee('Kaukana')], [visit('aamu', 'Kaukana', '08:30', 60, 'muu-B')])

    expect(reasonsOf(state, 'Kaukana')).toEqual([
      { kind: 'travel_from_previous', visitId: 'aamu', arrival: '10:05' },
    ])
  })

  it('siirtymä hyväksytään, kun aika riittää pysäköinteineen', () => {
    // Päättyy 9.25 → ajo 20 + pysäköinti 15 → perillä tasan 10.00
    const state = baseState([employee('Ehtii')], [visit('aamu', 'Ehtii', '08:25', 60, 'muu-B')])

    expect(candidatesFor(state).eligible.map((c) => c.employeeId)).toEqual(['Ehtii'])
  })

  it('liian lyhyt siirtymä seuraavalle käynnille karsii', () => {
    // Korvattava päättyy 11.00 → ajo 20 + alueen B pysäköinti 5 → seuraavalla vasta 11.25
    const state = baseState([employee('Kiire')], [visit('ilta', 'Kiire', '11:20', 60, 'muu-B')])

    expect(reasonsOf(state, 'Kiire')).toEqual([
      { kind: 'travel_to_next', visitId: 'ilta', arrival: '11:25', nextStart: '11:20' },
    ])
  })

  it('käynti työajan ulkopuolella karsii', () => {
    const state = baseState([employee('Osa-aikainen', { workStart: '10:30', workEnd: '14:00' })])

    expect(reasonsOf(state, 'Osa-aikainen')).toEqual([
      { kind: 'outside_work_hours', workStart: '10:30', workEnd: '14:00' },
    ])
  })

  it('poissa oleva työntekijä karsitaan, ja kaikki syyt kerätään', () => {
    const state = baseState([employee('Toinen', { qualifications: [] })])
    state.absences.push({ employeeId: 'Toinen', date: DATE, reason: 'child_sick' })

    expect(reasonsOf(state, 'Toinen').map((r) => r.kind)).toEqual(['absent', 'missing_qualification'])
  })

  it('käynnin oma siivooja ei ole ehdokas', () => {
    const result = candidatesFor(baseState())

    expect(result.eligible).toEqual([])
    expect(result.rejected).toEqual([])
  })
})

// --- Pisteytys --------------------------------------------------------------

describe('pisteytys', () => {
  it('järjestää ehdokkaat: alue, kieli, aiemmat käynnit ja kuormitus', () => {
    const state = baseState(
      [
        employee('Vieras', { languages: ['sv'] }), // 0
        employee('Kiireinen', { homeAreaId: 'A' }), // 30 + 20 − 4 h × 5 = 30
        employee('Kokenut'), // 20 + 3 × 10 − 1 h × 5 = 45
        employee('Lähellä', { homeAreaId: 'A' }), // 30 + 20 = 50
      ],
      [
        visit('k1', 'Kiireinen', '07:00', 120, 'muu-A'),
        visit('k2', 'Kiireinen', '12:00', 120, 'muu-A'),
        visit('k3', 'Kokenut', '13:00', 60, 'muu-B'),
      ],
    )
    state.pastVisits = ['2026-11-02', '2026-11-16', '2026-11-30'].map((date) => ({
      siteId: 'kohde',
      employeeId: 'Kokenut',
      date,
    }))

    const eligible = candidatesFor(state).eligible
    expect(eligible.map((c) => [c.employeeId, c.score])).toEqual([
      ['Lähellä', 50],
      ['Kokenut', 45],
      ['Kiireinen', 30],
      ['Vieras', 0],
    ])
    expect(eligible[1].scoreParts).toEqual([
      { kind: 'language', points: 20 },
      { kind: 'past_visits', points: 30, count: 3 },
      { kind: 'workload', points: -5, bookedMinutes: 60 },
    ])
  })

  it('sama alue painaa enemmän kuin usean tunnin kuormitusero', () => {
    // Lähellä on 5 h varattuna (30 − 25 = 5), Kaukana ei mitään (0), kumpikaan ei puhu toivottua kieltä
    const state = baseState(
      [
        employee('Kaukana', { languages: ['en'] }),
        employee('Lähellä', { homeAreaId: 'A', languages: ['en'] }),
      ],
      [visit('aamu', 'Lähellä', '07:00', 120, 'muu-A'), visit('ilta', 'Lähellä', '12:00', 180, 'muu-A')],
    )

    expect(candidatesFor(state).eligible.map((c) => c.employeeId)).toEqual(['Lähellä', 'Kaukana'])
  })

  it('aiempien käyntien pisteet on rajattu ja tulevia käyntejä ei lasketa', () => {
    const state = baseState([employee('Vakio')])
    state.pastVisits = ['2026-09-01', '2026-10-01', '2026-11-01', '2026-11-15', '2026-12-14'].map((date) => ({
      siteId: 'kohde',
      employeeId: 'Vakio',
      date,
    }))

    expect(candidatesFor(state).eligible[0].scoreParts).toContainEqual({ kind: 'past_visits', points: 30, count: 4 })
  })

  it('tasapisteissä järjestys on nimen mukaan', () => {
    const state = baseState([employee('Örö'), employee('Aalto'), employee('Mäki')])

    expect(candidatesFor(state).eligible.map((c) => c.employeeId)).toEqual(['Aalto', 'Mäki', 'Örö'])
  })
})

// --- Avainvaroitus ----------------------------------------------------------

describe('avainvaroitus', () => {
  it('varoittaa, kun kohteen avain on poissa olevalla, eikä vaikuta pisteisiin', () => {
    const withKey = baseState([employee('Korvaaja')])
    const withoutKey = baseState([employee('Korvaaja')])
    withoutKey.sites[0].keyHolderId = null

    expect(candidatesFor(withKey).warnings).toEqual([{ kind: 'key_with_absent_employee', employeeId: 'Sairas' }])
    expect(candidatesFor(withoutKey).warnings).toEqual([])
    expect(candidatesFor(withKey).eligible).toEqual(candidatesFor(withoutKey).eligible)
  })

  it('ei varoita, kun avaimen haltija on töissä', () => {
    const state = baseState([employee('Korvaaja')])
    state.sites[0].keyHolderId = 'Korvaaja'

    expect(candidatesFor(state).warnings).toEqual([])
  })
})

// --- Tilamuutokset ----------------------------------------------------------

describe('sairaaksi merkitseminen ja vahvistus', () => {
  it('ilman ehdokkaita käynti siirtyy siirrettäväksi', () => {
    const state = baseState([employee('Ilman', { qualifications: [] })])
    state.absences = []

    const after = markSick(state, 'Sairas', DATE)
    const target = after.visits.find((v) => v.id === 'korvattava')!

    expect(after.absences).toEqual([{ employeeId: 'Sairas', date: DATE, reason: 'sick' }])
    expect(target).toMatchObject({ status: 'to_reschedule', employeeId: null, originalEmployeeId: 'Sairas' })
  })

  it('jos ehdokas löytyy, käynti jää odottamaan työnjohtajan valintaa', () => {
    const state = baseState([employee('Korvaaja')])
    state.absences = []

    const target = markSick(state, 'Sairas', DATE).visits.find((v) => v.id === 'korvattava')!

    expect(target).toMatchObject({ status: 'scheduled', employeeId: 'Sairas' })
  })

  it('vahvistus siirtää käynnin korvaajalle ja säilyttää alkuperäisen tekijän', () => {
    const after = assignSubstitute(baseState([employee('Korvaaja')]), 'korvattava', 'Korvaaja')

    expect(after.visits.find((v) => v.id === 'korvattava')).toMatchObject({
      status: 'reassigned',
      employeeId: 'Korvaaja',
      originalEmployeeId: 'Sairas',
    })
  })

  it('karsittua työntekijää ei voi vahvistaa korvaajaksi', () => {
    const state = baseState([employee('Ilman', { qualifications: [] })])

    expect(() => assignSubstitute(state, 'korvattava', 'Ilman')).toThrow()
  })

  it('vahvistus varaa korvaajan: toiselta käynniltä loppuvat ehdokkaat', () => {
    // Kaksi päällekkäistä käyntiä ja vain yksi mahdollinen korvaaja
    const state = baseState([employee('Ainoa')], [visit('toinen', 'Sairas', '10:30', 60)])

    expect(candidatesFor(state, 'toinen').eligible).toHaveLength(1)
    const after = assignSubstitute(state, 'korvattava', 'Ainoa')
    expect(candidatesFor(after, 'toinen').eligible).toEqual([])
    expect(markToReschedule(after, 'toinen').visits.find((v) => v.id === 'toinen')).toMatchObject({
      status: 'to_reschedule',
      originalEmployeeId: 'Sairas',
    })
  })
})

// --- Demodatan skenaario päästä päähän ----------------------------------------

describe('demoskenaario: Aino Virtanen sairastuu', () => {
  const state = markSick(createDemoState(), 'e1', '2026-12-07')
  const byId = (id: string) => state.visits.find((v) => v.id === id)!

  it('Kalliontorni: Kati ennen Mikkoa, Sannan kortti vanhentunut ja avainvaroitus', () => {
    const result = findCandidates(state, byId('v01'))

    expect(result.eligible.map((c) => [c.employeeId, c.score])).toEqual([
      ['e6', 32.5], // Kati: kieli 20 + aiemmat käynnit 30 − 3,5 h × 5
      ['e2', 12.5], // Mikko: kieli 20 + aiempi käynti 10 − 3,5 h × 5
    ])
    expect(result.rejected.find((r) => r.employeeId === 'e3')?.reasons).toContainEqual({
      kind: 'expired_qualification',
      type: 'occupational_safety_card',
      validUntil: '2026-03-31',
    })
    expect(result.warnings).toEqual([{ kind: 'key_with_absent_employee', employeeId: 'e1' }])
  })

  it('remonttikohde: ainoa ehdokas on Jonas', () => {
    expect(findCandidates(state, byId('v02')).eligible.map((c) => c.employeeId)).toEqual(['e5'])
  })

  it('hammaslääkäriasema siirtyy siirrettäväksi; Tiina ehtisi vasta 13.15', () => {
    expect(byId('v03')).toMatchObject({ status: 'to_reschedule', employeeId: null, originalEmployeeId: 'e1' })
    expect(findCandidates(state, byId('v03')).rejected.find((r) => r.employeeId === 'e7')?.reasons).toEqual([
      { kind: 'travel_from_previous', visitId: 'v14', arrival: '13:15' },
    ])
  })
})
