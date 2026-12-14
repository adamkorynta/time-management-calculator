import type { StatusInputs, YtdKey } from '../lib/calc'
import { fmtHours, fmtPct } from '../lib/format'
import type { FieldErrors } from '../lib/validate'
import Tip from './Tip'
import { Calc, Cell, RowLabel } from './TableCell'

type PctField = 'ytdBillablePct' | 'ytdPplPct' | 'ytdAdminPct' | 'ytdBdPct'

const ROWS: { key: YtdKey; label: string; pctField: PctField; tip: string }[] = [
  { key: 'billable', label: 'Billable', pctField: 'ytdBillablePct', tip: "Year-to-date billable ('Chargeable') time from your utilization report. This is the number that drives the pace check and revised targets." },
  { key: 'ppl', label: 'PPL', pctField: 'ytdPplPct', tip: 'PPL used year to date. Also used to work out how much of your annual PPL accrual is still unused.' },
  { key: 'admin', label: 'Admin', pctField: 'ytdAdminPct', tip: 'Reference only: administration time year to date.' },
  { key: 'bd', label: 'Business Development', pctField: 'ytdBdPct', tip: 'Reference only: business development time year to date.' },
]

interface Props {
  status: StatusInputs
  /** Status with the auto switches applied (the YTD total and percentages actually used). */
  effective: StatusInputs
  hoursPerWeek: number
  yearElapsed: number | null
  errors: FieldErrors
  onChange: (patch: Partial<StatusInputs>) => void
}

/** Year-to-date time: type hours or % on any row; the other column follows, using the YTD total as the base. */
export default function YtdTable({ status, effective, hoursPerWeek, yearElapsed, errors, onChange }: Props) {
  const total = effective.ytdTotalHours
  const billablePct = effective.ytdBillablePct
  const otherPct = 1 - billablePct - effective.ytdPplPct - effective.ytdAdminPct - effective.ytdBdPct
  const otherBad = otherPct < -0.0051
  const messages = [errors.ytdTotalHours, errors.ytdBillablePct, errors.ytdPplPct, errors.ytdAdminPct, errors.ytdBdPct].filter((m): m is string => Boolean(m))

  const setRow = (key: YtdKey, pctField: PctField, col: 'hours' | 'pct', value: number) =>
    onChange(
      col === 'hours'
        ? { ytdBasis: { ...status.ytdBasis, [key]: 'hours' }, ytdHours: { ...status.ytdHours, [key]: value } }
        : { ytdBasis: { ...status.ytdBasis, [key]: 'pct' }, [pctField]: value },
    )

  return (
    <div className="table-responsive">
      <table className="table table-sm align-middle mb-2 input-table">
        <thead>
          <tr>
            <th>Year to date</th>
            <th className="text-end num-col">Hours</th>
            <th className="text-end num-col">%</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <RowLabel text="Total hours" hint="Regular hours year to date (utilization report 'Reg Hours', YTD row). All percentages below are shares of this." />
            </td>
            <td>
              {status.ytdHoursAuto ? (
                <Calc label="Total – hours" value={fmtHours(total)} />
              ) : (
                <Cell label="Total – hours" value={total} source invalid={Boolean(errors.ytdTotalHours)} onCommit={(v) => onChange({ ytdTotalHours: v })} />
              )}
            </td>
            <td>
              <Calc label="Total – percent" value="100.00" />
            </td>
          </tr>
          {ROWS.map((r) => {
            const pct = effective[r.pctField]
            const bad = Boolean(errors[r.pctField])
            return (
              <tr key={r.key}>
                <td>
                  <RowLabel text={r.label} hint={r.tip} />
                </td>
                <td>
                  <Cell label={`${r.label} – hours`} value={pct * total} source={status.ytdBasis[r.key] === 'hours'} invalid={bad} onCommit={(v) => setRow(r.key, r.pctField, 'hours', v)} />
                </td>
                <td>
                  <Cell label={`${r.label} – percent`} value={pct} scale={100} source={status.ytdBasis[r.key] === 'pct'} invalid={bad} onCommit={(v) => setRow(r.key, r.pctField, 'pct', v)} />
                </td>
              </tr>
            )
          })}
          <tr>
            <td>
              <RowLabel text="Other non-billable" hint="Calculated: non-billable time (100% − billable) not covered by PPL, Admin or BD." />
            </td>
            <td>
              <Calc label="Other non-billable – hours" value={fmtHours(otherPct * total)} invalid={otherBad} />
            </td>
            <td>
              <Calc label="Other non-billable – percent" value={(otherPct * 100).toFixed(2)} invalid={otherBad} />
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr className="fw-semibold">
            <td>
              Non-billable subtotal <Tip text="Calculated as 100% − billable. As in the original workbook, only the total hours and the billable row drive the calculation." />
            </td>
            <td className="text-end">{fmtHours(total * (1 - billablePct))}</td>
            <td className="text-end">{fmtPct(1 - billablePct, 2)}</td>
          </tr>
        </tfoot>
      </table>
      {otherBad && (
        <div className="alert alert-warning py-2" role="status">
          PPL + Admin + BD add up to {fmtPct(effective.ytdPplPct + effective.ytdAdminPct + effective.ytdBdPct)}, which is {fmtPct(-otherPct)} more than the non-billable total ({fmtPct(1 - billablePct)}).
        </div>
      )}
      {messages.map((m) => (
        <div key={m} className="text-danger small">
          {m}
        </div>
      ))}
      <div className="form-check">
        <input
          id="ytd-auto"
          className="form-check-input"
          type="checkbox"
          checked={status.ytdHoursAuto}
          onChange={(e) => onChange({ ytdHoursAuto: e.target.checked, ytdTotalHours: e.target.checked ? status.ytdTotalHours : total })}
        />
        <label htmlFor="ytd-auto" className="form-check-label small">
          Estimate total hours from date &amp; schedule{status.ytdHoursAuto && yearElapsed !== null ? ` (${(yearElapsed * 100).toFixed(1)}% of the year × ${hoursPerWeek * 52} h)` : ''}
        </label>
      </div>
      <div className="form-text">Type hours or % on any row; the other column updates. The column you typed in (bold) stays fixed if the total changes.</div>
    </div>
  )
}
