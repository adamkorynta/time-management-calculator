import type { OverheadBasis, OverheadRow, PlanInputs, PlanResult } from '../lib/calc'
import { fmtHours, fmtPct } from '../lib/format'
import { newRowId } from '../lib/plan'
import type { FieldErrors } from '../lib/validate'
import { Calc, Cell, RowLabel } from './TableCell'

interface Props {
  plan: PlanInputs
  result: PlanResult
  errors: FieldErrors
  onChange: (patch: Partial<PlanInputs>) => void
}

export default function OverheadTable({ plan, result, errors, onChange }: Props) {
  const byKey = Object.fromEntries(result.rows.map((r) => [r.key, r]))
  const fixed = result.rows.filter((r) => r.group === 'fixed')
  const billable = byKey.billable
  const flex = byKey.flex
  const other = result.rows.filter((r) => r.group === 'overhead')
  const sum = (rows: typeof fixed) => ({
    week: rows.reduce((t, r) => t + r.hoursPerWeek, 0),
    year: rows.reduce((t, r) => t + r.hoursPerYear, 0),
    pct: rows.reduce((t, r) => t + r.pct, 0),
  })
  const fixedSum = sum(fixed)
  const otherSum = sum(other)
  const nb = sum([...fixed, ...other, flex])
  const subtotals = [
    { label: 'Non-billable subtotal', s: nb, part: false },
    { label: 'PPL + holiday', s: fixedSum, part: true },
    { label: 'Other non-billable', s: otherSum, part: true },
  ]

  const update = (id: string, patch: Partial<OverheadRow>) => onChange({ overhead: plan.overhead.map((r) => (r.id === id ? { ...r, ...patch } : r)) })
  const setCell = (id: string, basis: OverheadBasis, value: number) => update(id, { basis, value })

  return (
    <div className="table-responsive">
      <table className="table table-sm align-middle mb-2 input-table">
        <thead>
          <tr>
            <th>Category</th>
            <th className="text-end num-col">Hours/week</th>
            <th className="text-end num-col">Hours/year</th>
            <th className="text-end num-col">%</th>
            <th className="x-col" />
          </tr>
        </thead>
        <tbody>
          {fixed.map((r) => (
            <tr key={r.key}>
              <td>
                <RowLabel text={r.label} hint={r.key === 'ppl' ? 'Annual paid personal leave accrual: enter hours/year (the selector below looks it up from the accrual table).' : r.label} />
              </td>
              <td>
                <Calc label={`${r.label} hours per week`} value={fmtHours(r.hoursPerWeek)} />
              </td>
              <td>
                {r.key === 'ppl' ? (
                  <Cell label="PPL hours per year" value={r.hoursPerYear} source invalid={Boolean(errors.pplHoursPerYear)} onCommit={(v) => onChange({ pplHoursPerYear: v })} />
                ) : (
                  <Calc label={`${r.label} hours per year`} value={fmtHours(r.hoursPerYear)} />
                )}
              </td>
              <td>
                <Calc label={`${r.label} percent`} value={fmtPct(r.pct).replace('%', '')} />
              </td>
              <td />
            </tr>
          ))}
          {plan.overhead.map((o) => {
            const r = byKey[o.id]
            const bad = Boolean(errors.rows?.[o.id])
            return (
              <tr key={o.id}>
                <td>
                  <input
                    className={`form-control form-control-sm ${bad && !o.label.trim() ? 'is-invalid' : ''}`}
                    aria-label="Category name"
                    value={o.label}
                    title={o.label}
                    maxLength={80}
                    onChange={(e) => update(o.id, { label: e.target.value })}
                  />
                </td>
                <td>
                  <Cell label={`${o.label} hours per week`} value={r.hoursPerWeek} source={o.basis === 'week'} invalid={bad} onCommit={(v) => setCell(o.id, 'week', v)} />
                </td>
                <td>
                  <Cell label={`${o.label} hours per year`} value={r.hoursPerYear} source={o.basis === 'year'} invalid={bad} onCommit={(v) => setCell(o.id, 'year', v)} />
                </td>
                <td>
                  <Cell label={`${o.label} percent`} value={r.pct} scale={100} source={o.basis === 'pct'} invalid={bad} onCommit={(v) => setCell(o.id, 'pct', v)} />
                </td>
                <td className="text-end">
                  <button type="button" className="btn btn-sm btn-outline-danger border-0" aria-label={`Remove ${o.label}`} title="Remove this row" onClick={() => onChange({ overhead: plan.overhead.filter((x) => x.id !== o.id) })}>
                    ×
                  </button>
                </td>
              </tr>
            )
          })}
          <tr key={flex.key}>
            <td>
              <RowLabel text={flex.label} hint="Calculated: whatever the schedule has left after the rows above. Turns red when you are over-allocated." />
            </td>
            <td>
              <Calc label={`${flex.label} hours per week`} value={fmtHours(flex.hoursPerWeek)} danger={flex.hoursPerYear < 0} />
            </td>
            <td>
              <Calc label={`${flex.label} hours per year`} value={fmtHours(flex.hoursPerYear)} danger={flex.hoursPerYear < 0} />
            </td>
            <td>
              <Calc label={`${flex.label} percent`} value={fmtPct(flex.pct).replace('%', '')} danger={flex.hoursPerYear < 0} />
            </td>
            <td />
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={5}>
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => onChange({ overhead: [...plan.overhead, { id: newRowId(), label: 'New category', basis: 'pct', value: 0 }] })}>
                + Add category
              </button>
            </td>
          </tr>
          {subtotals.map(({ label, s, part }) => (
            <tr key={label} className={part ? 'text-muted small' : 'fw-semibold'}>
              <td className={part ? 'ps-4' : undefined}>{label}</td>
              <td className="text-end">{fmtHours(s.week)}</td>
              <td className="text-end">{fmtHours(s.year)}</td>
              <td className="text-end">{fmtPct(s.pct)}</td>
              <td />
            </tr>
          ))}
          <tr className="fw-semibold">
            <td>Project Billable</td>
            <td className="text-end">{fmtHours(billable.hoursPerWeek)}</td>
            <td className="text-end">{fmtHours(billable.hoursPerYear)}</td>
            <td className="text-end">{fmtPct(billable.pct)}</td>
            <td />
          </tr>
          <tr className="fw-bold">
            <td>Total</td>
            <td className="text-end">{fmtHours(result.total.hoursPerWeek)}</td>
            <td className="text-end">{fmtHours(result.total.hoursPerYear)}</td>
            <td className="text-end">{fmtPct(result.total.pct)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
      {errors.pplHoursPerYear && <div className="text-danger small">{errors.pplHoursPerYear}</div>}
      {Object.values(errors.rows ?? {}).map((m) => (
        <div key={m} className="text-danger small">
          {m}
        </div>
      ))}
      <div className="form-text">Type into any column of a row; the other two update. The column you typed in (bold) stays fixed if your schedule changes. Gray cells are calculated; PPL is entered as hours/year.</div>
    </div>
  )
}
