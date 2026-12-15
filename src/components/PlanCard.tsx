import { PPL_TABLE, pplForTier } from '../lib/pplTable'
import { allocationStatus } from '../lib/calc'
import type { PlanInputs, PlanResult } from '../lib/calc'
import { fmtHours } from '../lib/format'
import type { FieldErrors } from '../lib/validate'
import NumField from './NumField'
import OverheadTable from './OverheadTable'

interface Props {
  plan: PlanInputs
  result: PlanResult
  errors: FieldErrors
  tierIdx: number
  onTierChange: (i: number) => void
  onChange: (patch: Partial<PlanInputs>) => void
}

export default function PlanCard({ plan, result, errors, tierIdx, onTierChange, onChange }: Props) {
  const suggested = pplForTier(PPL_TABLE[tierIdx] ?? PPL_TABLE[0], plan.hoursPerWeek)
  const status = allocationStatus(result)
  const annual = result.hoursPerYear
  const otherYear = result.rows.filter((r) => r.group !== 'billable' && r.group !== 'fixed').reduce((t, r) => t + r.hoursPerYear, 0)
  const billable = result.rows.find((r) => r.key === 'billable')!

  return (
    <div className="card h-100">
      <div className="card-header fw-semibold">1 · Annual plan</div>
      <div className="card-body">
        <div className="row">
          <div className="col-sm-6">
            <NumField label="Schedule (hours/week)" unit="h" value={plan.hoursPerWeek} error={errors.hoursPerWeek} tip="Your standard weekly schedule. Drives annual hours (× 52) and every percentage below." onChange={(v) => onChange({ hoursPerWeek: v })} help={`= ${fmtHours(annual)} hours/year`} />
          </div>
          <div className="col-sm-6">
            <NumField
              label="Project billable target %"
              unit="pct"
              max={100}
              value={plan.billablePct}
              error={errors.billablePct}
              tip="Your target share of the annual schedule spent on billable project work, agreed with your supervisor."
              help={`= ${fmtHours(billable.hoursPerWeek)} h/week · ${fmtHours(billable.hoursPerYear)} h/year`}
              onChange={(v) => onChange({ billablePct: v })}
            />
          </div>
        </div>

        <h6 className="mt-2">Non-billable time</h6>
        <OverheadTable plan={plan} result={result} errors={errors} onChange={onChange} />

        <div className="input-group input-group-sm mb-3">
          <span className="input-group-text">PPL accrual: years at GEI + prior credit</span>
          <select className="form-select" value={tierIdx} onChange={(e) => onTierChange(Number(e.target.value))} aria-label="Years of service tier">
            {PPL_TABLE.map((t, i) => (
              <option key={t.label} value={i}>
                {t.label}
              </option>
            ))}
          </select>
          <button className="btn btn-outline-primary" disabled={suggested === null} onClick={() => suggested !== null && onChange({ pplHoursPerYear: suggested })}>
            {suggested === null ? 'No table (<30 h/wk)' : `Use ${suggested} h`}
          </button>
        </div>

        {status === 'balanced' ? (
          <div className="text-success small" role="status">
            ✓ Fully allocated (within ±0.5% of {fmtHours(annual)} h).
          </div>
        ) : (
          <div className={`alert ${status === 'over' ? 'alert-danger' : 'alert-warning'} py-2 mb-0`} role="status">
            {status === 'over'
              ? `Over-allocated by ${fmtHours(-result.unallocatedHours)} hours/year (${fmtHours(-result.unallocatedHours / 52)} h/week). Reduce other non-billable from ${fmtHours(otherYear)} to ${fmtHours(Math.max(0, otherYear + result.unallocatedHours))} hours/year to fit.`
              : `${fmtHours(result.unallocatedHours)} hours/year (${fmtHours(result.unallocatedHours / 52)} h/week) are not allocated. Other non-billable could grow to ${fmtHours(otherYear + result.unallocatedHours)} hours/year.`}
          </div>
        )}
      </div>
    </div>
  )
}
