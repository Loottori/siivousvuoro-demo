// Korvaajan valinta: jokaisesta korvaajaa odottavasta käynnistä oma kortti.
// Kortissa näkyvät pisteytetyt ehdokkaat, varoitukset ja karsitut ehdokkaat syineen.

import { findCandidates, needsSubstitute } from '../domain/substitutes'
import { toMinutes } from '../domain/time'
import type { DemoState, IsoDate, Visit } from '../domain/types'
import {
  formatPoints,
  formatReason,
  formatScorePart,
  formatTimeRange,
  formatWarning,
  languageLabels,
  qualificationLabels,
} from './labels'

interface CandidatePanelProps {
  state: DemoState
  date: IsoDate
  onAssign: (visitId: string, employeeId: string) => void
  onReschedule: (visitId: string) => void
}

export function CandidatePanel({ state, date, onAssign, onReschedule }: CandidatePanelProps) {
  const openVisits = state.visits
    .filter((v) => v.date === date && needsSubstitute(state, v))
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))

  if (openVisits.length === 0) return null

  return (
    <section className="panel" aria-labelledby="candidate-panel-title">
      <h2 id="candidate-panel-title">Korvaajaa odottaa ({openVisits.length})</h2>
      <div className="visit-cards">
        {openVisits.map((visit) => (
          <VisitCandidates
            key={visit.id}
            state={state}
            visit={visit}
            onAssign={onAssign}
            onReschedule={onReschedule}
          />
        ))}
      </div>
    </section>
  )
}

interface VisitCandidatesProps {
  state: DemoState
  visit: Visit
  onAssign: (visitId: string, employeeId: string) => void
  onReschedule: (visitId: string) => void
}

function VisitCandidates({ state, visit, onAssign, onReschedule }: VisitCandidatesProps) {
  const { eligible, rejected, warnings } = findCandidates(state, visit)
  const site = state.sites.find((s) => s.id === visit.siteId)
  const areaName = (areaId: string) => state.areas.find((a) => a.id === areaId)?.name ?? areaId
  const employeeOf = (id: string) => state.employees.find((e) => e.id === id)
  const absentName = employeeOf(visit.employeeId ?? '')?.name
  const noCandidates = eligible.length === 0

  return (
    <article className="visit-card">
      <header className="visit-card-header">
        <div>
          <h3>
            {formatTimeRange(visit.start, visit.durationMinutes)} {site?.customerName}
          </h3>
          <p className="meta">
            {site && areaName(site.areaId)} · poissa: {absentName}
            {site?.preferredLanguage && ` · kielitoive: ${languageLabels[site.preferredLanguage]}`}
          </p>
        </div>
        {site && site.requiredQualifications.length > 0 && (
          <ul className="chips" aria-label="Vaaditut pätevyydet">
            {site.requiredQualifications.map((q) => (
              <li key={q} className="chip">
                {qualificationLabels[q]}
              </li>
            ))}
          </ul>
        )}
      </header>

      {warnings.map((w) => (
        <p key={w.kind} className="callout callout-warning">
          {formatWarning(w, state)}
        </p>
      ))}

      {noCandidates ? (
        <div className="callout callout-danger">
          <p>
            <strong>Sopivaa korvaajaa ei löydy.</strong> Siirrä käynti siirrettäväksi ja ota yhteys
            asiakkaaseen. Syyt näkyvät alla.
          </p>
          <button type="button" className="primary" onClick={() => onReschedule(visit.id)}>
            Siirrä siirrettäväksi
          </button>
        </div>
      ) : (
        <ol className="candidates" aria-label="Sopivat korvaajat parhaasta alkaen">
          {eligible.map((candidate, index) => {
            const employee = employeeOf(candidate.employeeId)
            return (
              <li key={candidate.employeeId} className={`candidate${index === 0 ? ' is-best' : ''}`}>
                <div className="candidate-main">
                  <span className="candidate-name">
                    {employee?.name}
                    {index === 0 && <span className="badge badge-ok">Paras</span>}
                  </span>
                  <span className="meta">{employee && areaName(employee.homeAreaId)}</span>
                </div>
                <ul className="score-parts" aria-label="Pisteiden erittely">
                  {candidate.scoreParts.length === 0 && <li className="meta">Ei lisäpisteitä</li>}
                  {candidate.scoreParts.map((part) => (
                    <li key={part.kind}>
                      {formatScorePart(part)}{' '}
                      <span className={part.points < 0 ? 'points-negative' : 'points-positive'}>
                        {formatPoints(part.points)}
                      </span>
                    </li>
                  ))}
                </ul>
                <span className="score" title="Pisteet yhteensä">
                  {formatPoints(candidate.score)}
                </span>
                <button type="button" className="primary" onClick={() => onAssign(visit.id, candidate.employeeId)}>
                  Vahvista
                </button>
              </li>
            )
          })}
        </ol>
      )}

      {rejected.length > 0 && (
        // key vaihtuu, kun ehdokkaat loppuvat: silloin lista avautuu automaattisesti uudelleen
        <details className="rejected" open={noCandidates} key={noCandidates ? 'open' : 'closed'}>
          <summary>Karsitut ({rejected.length}) – näytä syyt</summary>
          <ul>
            {rejected.map((r) => (
              <li key={r.employeeId}>
                <strong>{employeeOf(r.employeeId)?.name}</strong>
                <ul className="reasons">
                  {r.reasons.map((reason, i) => (
                    <li key={i}>{formatReason(reason, state)}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </details>
      )}

      {!noCandidates && (
        <div className="visit-card-footer">
          <button type="button" className="link-button" onClick={() => onReschedule(visit.id)}>
            Ei korvaajaa – siirrä siirrettäväksi
          </button>
        </div>
      )}
    </article>
  )
}
