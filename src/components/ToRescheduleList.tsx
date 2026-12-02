// Siirrettävät käynnit: näille ei löytynyt korvaajaa, joten asiakkaan kanssa sovitaan uusi aika.

import { toMinutes } from '../domain/time'
import type { DemoState, IsoDate } from '../domain/types'
import { formatTimeRange, statusLabels } from './labels'

interface ToRescheduleListProps {
  state: DemoState
  date: IsoDate
}

export function ToRescheduleList({ state, date }: ToRescheduleListProps) {
  const visits = state.visits
    .filter((v) => v.date === date && v.status === 'to_reschedule')
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))

  if (visits.length === 0) return null

  return (
    <section className="panel panel-warning" aria-labelledby="reschedule-title">
      <h2 id="reschedule-title">
        {statusLabels.to_reschedule} ({visits.length})
      </h2>
      <ul className="reschedule-list">
        {visits.map((visit) => {
          const site = state.sites.find((s) => s.id === visit.siteId)
          const area = state.areas.find((a) => a.id === site?.areaId)
          const original = state.employees.find((e) => e.id === visit.originalEmployeeId)
          return (
            <li key={visit.id}>
              <strong>{formatTimeRange(visit.start, visit.durationMinutes)}</strong> {site?.customerName}
              <span className="meta">
                {' '}
                · {area?.name}
                {original && ` · alun perin ${original.name}`}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
