// Päivänäkymä: jokainen siivooja on oma rivinsä, ja hänen käyntinsä näkyvät palkkeina aikajanalla.
// Aikajanalta näkee suoraan, missä on vapaata aikaa. Korvaajan etsintä perustuu samaan tietoon.

import { needsSubstitute } from '../domain/substitutes'
import { toMinutes } from '../domain/time'
import type { DemoState, IsoDate, Visit } from '../domain/types'
import {
  absenceLabels,
  formatTime,
  formatTimeRange,
  languageLabels,
  qualificationLabels,
  statusLabels,
} from './labels'

interface DayViewProps {
  state: DemoState
  date: IsoDate
  onMarkSick: (employeeId: string) => void
}

export function DayView({ state, date, onMarkSick }: DayViewProps) {
  const areaById = new Map(state.areas.map((a) => [a.id, a]))
  const siteById = new Map(state.sites.map((s) => [s.id, s]))
  const employeeById = new Map(state.employees.map((e) => [e.id, e]))
  const dayVisits = state.visits.filter((v) => v.date === date)

  // Aikajanan alku ja loppu kokonaisina tunteina työaikojen perusteella
  const dayStart = Math.floor(Math.min(...state.employees.map((e) => toMinutes(e.workStart))) / 60) * 60
  const dayEnd = Math.ceil(Math.max(...state.employees.map((e) => toMinutes(e.workEnd))) / 60) * 60
  const hours: number[] = []
  for (let m = dayStart; m <= dayEnd; m += 60) hours.push(m)

  /** Minuutit → vaakasijainti prosentteina aikajanalla */
  const toPercent = (minutes: number) => ((minutes - dayStart) / (dayEnd - dayStart)) * 100

  return (
    <section className="day-view" aria-label="Päivän käynnit siivoojittain">
      <div className="timeline-scroll">
        <div className="timeline">
          <div className="timeline-header">
            <div className="employee-cell" />
            <div className="track hour-scale">
              {hours.map((m) => (
                <span key={m} className="hour-label" style={{ left: `${toPercent(m)}%` }}>
                  {m / 60}
                </span>
              ))}
            </div>
          </div>

          {state.employees.map((employee) => {
            const visits = dayVisits
              .filter((v) => v.employeeId === employee.id)
              .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))
            const absence = state.absences.find((a) => a.employeeId === employee.id && a.date === date)
            const workStart = toMinutes(employee.workStart)
            const workEnd = toMinutes(employee.workEnd)

            return (
              <div key={employee.id} className={`timeline-row${absence ? ' is-absent' : ''}`}>
                <div className="employee-cell">
                  <strong>{employee.name}</strong>
                  <span className="meta">
                    {areaById.get(employee.homeAreaId)?.name} · {formatTime(employee.workStart)}–
                    {formatTime(employee.workEnd)}
                  </span>
                  <span className="meta">{employee.languages.map((l) => languageLabels[l]).join(', ')}</span>
                  {absence ? (
                    <span className="badge badge-danger">{absenceLabels[absence.reason]}</span>
                  ) : (
                    <button
                      type="button"
                      className="sick-button"
                      onClick={() => onMarkSick(employee.id)}
                      aria-label={`Merkitse ${employee.name} sairaaksi`}
                    >
                      Merkitse sairaaksi
                    </button>
                  )}
                </div>

                <div className="track">
                  {hours.map((m) => (
                    <span key={m} className="hour-line" style={{ left: `${toPercent(m)}%` }} />
                  ))}
                  <span
                    className="work-hours"
                    style={{ left: `${toPercent(workStart)}%`, width: `${toPercent(workEnd) - toPercent(workStart)}%` }}
                    title="Työaika"
                  />
                  {visits.map((visit) => {
                    const site = siteById.get(visit.siteId)
                    const start = toMinutes(visit.start)
                    return (
                      <VisitBlock
                        key={visit.id}
                        visit={visit}
                        customerName={site?.customerName ?? visit.siteId}
                        areaName={site ? (areaById.get(site.areaId)?.name ?? '') : ''}
                        requirements={site?.requiredQualifications.map((q) => qualificationLabels[q]) ?? []}
                        originalEmployeeName={
                          visit.originalEmployeeId ? employeeById.get(visit.originalEmployeeId)?.name : undefined
                        }
                        waitingForSubstitute={needsSubstitute(state, visit)}
                        left={toPercent(start)}
                        width={toPercent(start + visit.durationMinutes) - toPercent(start)}
                      />
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

interface VisitBlockProps {
  visit: Visit
  customerName: string
  areaName: string
  requirements: string[]
  originalEmployeeName?: string
  waitingForSubstitute: boolean
  left: number
  width: number
}

function VisitBlock({
  visit,
  customerName,
  areaName,
  requirements,
  originalEmployeeName,
  waitingForSubstitute,
  left,
  width,
}: VisitBlockProps) {
  const timeRange = formatTimeRange(visit.start, visit.durationMinutes)
  // Työkaluvihje näyttää kaikki tiedot, vaikka kapeaan palkkiin ei mahdu kaikki teksti
  const details = [
    `${timeRange} ${customerName} (${areaName})`,
    `Tila: ${waitingForSubstitute ? 'Korvaajaa odottaa' : statusLabels[visit.status]}`,
    requirements.length > 0 ? `Vaatii: ${requirements.join(', ')}` : 'Ei pätevyysvaatimuksia',
    originalEmployeeName ? `Alun perin: ${originalEmployeeName}` : null,
  ]
    .filter(Boolean)
    .join('\n')

  return (
    <div
      className={`visit-block status-${visit.status}${waitingForSubstitute ? ' is-waiting' : ''}`}
      style={{ left: `${left}%`, width: `${width}%` }}
      title={details}
    >
      <span className="visit-time">{timeRange}</span>
      <span className="visit-customer">{customerName}</span>
      <span className="visit-area">{areaName}</span>
    </div>
  )
}
