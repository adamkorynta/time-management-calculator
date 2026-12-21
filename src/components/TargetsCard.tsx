import type { PlanInputs, RemainingResult, StatusInputs } from '../lib/calc'
import { fmtHours, fmtPct } from '../lib/format'
import Tip from './Tip'
import NumField from './NumField'
import PaceBadge from './PaceBadge'
import type { FieldErrors } from '../lib/validate'

interface Props {
  plan: PlanInputs
  status: StatusInputs
  result: RemainingResult
  errors: FieldErrors
  onChange: (patch: Partial<StatusInputs>) => void
}

export default function TargetsCard({ plan, status, result, errors, onChange }: Props) {
  const r = result
  const infeasible = r.targetStatus === 'impossible'
  // Planned PPL + holidays as a share of the hours remaining; the rest of the non-billable share is "other".
  const leavePct = r.hoursRemaining > 0 ? (status.plannedPplRemaining + status.plannedHolidayRemaining) / r.hoursRemaining : null
  const sub = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b)
  const perWeek = (v: number | null) => (v === null ? null : v * plan.hoursPerWeek)
  /** A share of the schedule shown as % plus hours/week in one cell. */
  const both = (pct: number | null, cls = '') => (
    <>
      <span className={cls}>{fmtPct(pct)}</span> <span className="text-body-secondary small">· {fmtHours(perWeek(pct))} h/wk</span>
    </>
  )
  /** Non-billable shares can't be negative; a negative one means the target can't be met with the planned leave. */
  const shown = (pct: number | null) =>
    pct !== null && pct < -1e-9 ? <span className="text-danger small fw-semibold">not achievable</span> : both(pct)
  const split = (label: string, revised: number | null, adjusted: number | null) => (
    <tr className="text-muted small">
      <th scope="row" className="ps-4 fw-normal">
        {label}
      </th>
      <td className="text-end">{infeasible ? '—' : shown(revised)}</td>
      <td className="text-end">{shown(adjusted)}</td>
    </tr>
  )
  const met = r.targetStatus === 'met'
  // Planned leave takes more of the year than the non-billable share allows, so no non-billable share can be left over.
  const leaveBlocked = !infeasible && r.leaveConflict
  const headline = infeasible
    ? r.revisedBillablePct === null
      ? 'Not achievable'
      : `${fmtPct(r.revisedBillablePct)} — not achievable`
    : leaveBlocked
      ? `${fmtPct(r.revisedBillablePct)} — not achievable with planned leave`
      : met
        ? 'Target already met'
        : fmtPct(r.revisedBillablePct)

  return (
    <div className="card">
      <div className="card-header fw-semibold">3 · Revised targets for the remainder of the year</div>
      <div className="card-body">
        <div className="mb-3">
          <PaceBadge result={r} />
        </div>
        {infeasible && (
          <div className="alert alert-danger" role="alert">
            <strong>Target not achievable.</strong>{' '}
            {r.hoursRemaining <= 0
              ? 'No hours remain in the year.'
              : `You need ${fmtHours(r.billableHoursStillNeeded)} more billable hours but only ${fmtHours(r.hoursRemaining)} hours remain (${fmtPct(r.revisedBillablePct)} billable required).`}{' '}
            Even at 100% billable for the rest of the year you would finish at {fmtPct(r.maxYearEndBillablePct)} — {fmtHours(r.shortfallHours)} hours short of your {fmtPct(r.originalBillablePct, 0)} target. Consider lowering the original target.
          </div>
        )}
        {met && (
          <div className="alert alert-success" role="status">
            <strong>You've already met your {fmtPct(r.originalBillablePct, 0)} target</strong> ({fmtHours(-r.billableHoursStillNeeded)} hours ahead); any billable % for the rest of the year keeps you at or above it.
          </div>
        )}
        <div className="row g-3 mb-3 text-center">
          <div className="col-6 col-md-3">
            <div className="border rounded p-2 h-100">
              <div className="text-body-secondary small">Total hours remaining</div>
              <div className="fs-4">{fmtHours(r.hoursRemaining)}</div>
              <div className="small text-body-secondary">{fmtHours(r.workableHoursRemaining)} after PPL &amp; holiday</div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="border rounded p-2 h-100">
              <div className="text-body-secondary small">Original target billable</div>
              <div className="fs-4">{fmtPct(r.originalBillablePct)}</div>
              <div className="small text-body-secondary">{fmtHours(r.originalBillableHours)} h</div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="border rounded p-2 h-100">
              <div className="text-body-secondary small">Billable hours still needed</div>
              <div className="fs-4">{fmtHours(r.billableHoursStillNeeded)}</div>
              <div className="small text-body-secondary">{fmtHours(r.ytdBillableHours)} h billed YTD</div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className={`border rounded p-2 h-100 ${infeasible || leaveBlocked ? 'border-danger border-2' : 'border-primary'}`}>
              <div className="text-body-secondary small">Revised target billable %</div>
              <div className={`${infeasible || leaveBlocked || met ? 'fs-5' : 'fs-4'} fw-bold ${infeasible || leaveBlocked ? 'text-danger' : 'text-primary'}`}>{headline}</div>
              <div className="small text-body-secondary">{infeasible || met ? '' : `${fmtHours(r.revisedBillableHoursPerWeek)} h/week`}&nbsp;</div>
            </div>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table align-middle">
            <thead>
              <tr>
                <th />
                <th className="text-end">To hit original target</th>
                <th className="text-end" style={{ minWidth: 180 }}>
                  Adjusted (what-if)
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">
                  Revised target billable <Tip text="The What-if column is the billable % you expect to average for the rest of the year. The year-end result below updates live." />
                </th>
                <td className="text-end">{infeasible && r.revisedBillablePct === null ? '—' : both(r.revisedBillablePct, 'fw-semibold')}</td>
                <td>
                  <div className="d-flex align-items-center justify-content-end gap-2">
                    <NumField compact label="What-if billable %" unit="pct" max={100} error={errors.adjustedBillablePct} value={status.adjustedBillablePct} onChange={(v) => onChange({ adjustedBillablePct: v })} />
                    <span className="text-body-secondary small text-nowrap">· {fmtHours(r.adjustedBillableHoursPerWeek)} h/wk</span>
                  </div>
                </td>
              </tr>
              <tr>
                <th scope="row">Revised target non-billable</th>
                <td className="text-end">{infeasible ? '—' : shown(r.revisedNonBillablePct)}</td>
                <td className="text-end">{shown(r.adjustedNonBillablePct)}</td>
              </tr>
              {split('PPL + holiday', leavePct, leavePct)}
              {split('Other non-billable', sub(r.revisedNonBillablePct, leavePct), sub(r.adjustedNonBillablePct, leavePct))}
              <tr className="table-light">
                <th scope="row">Revised year-end billable %</th>
                <td className="text-end">{fmtPct(plan.billablePct)}</td>
                <td className="text-end fw-semibold">{fmtPct(r.yearEndBillablePct)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        {leaveBlocked && (
          <div className="alert alert-danger" role="alert">
            <strong>Not achievable with your planned time off.</strong> You need {fmtHours(r.billableHoursStillNeeded)} billable hours, but only{' '}
            {fmtHours(r.workableHoursRemaining)} hours remain after planned PPL ({fmtHours(status.plannedPplRemaining)} h) and holidays ({fmtHours(status.plannedHolidayRemaining)} h).
            Reduce the planned leave or lower the original target.
          </div>
        )}
        {r.whatIfLeaveConflictHours > 0.005 && (
          <div className="alert alert-warning py-2" role="status">
            <strong>What-if exceeds your planned time off.</strong> At {fmtPct(status.adjustedBillablePct, 1)} you would bill {fmtHours(status.adjustedBillablePct * r.hoursRemaining)} of the {fmtHours(r.hoursRemaining)} hours remaining, which is{' '}
            {fmtHours(r.whatIfLeaveConflictHours)} h more than the {fmtHours(r.workableHoursRemaining)} h left after your planned PPL ({fmtHours(status.plannedPplRemaining)} h) and holidays ({fmtHours(status.plannedHolidayRemaining)} h). The highest what-if that keeps that time off is {fmtPct(r.whatIfMaxPctKeepingLeave, 1)}.
          </div>
        )}
        <p className="form-text mb-0">
          Revised % = (original billable hours − YTD billable hours) ÷ hours remaining. Like the what-if, it applies to all remaining hours (planned PPL and holidays are not removed first). Weekly hours use your {plan.hoursPerWeek}-hour schedule.
        </p>
      </div>
    </div>
  )
}
