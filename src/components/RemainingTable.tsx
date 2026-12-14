import type { RemainingResult, StatusInputs } from '../lib/calc'
import { fmtHours } from '../lib/format'
import { HOLIDAY_HOURS } from '../lib/holidays'
import type { FieldErrors } from '../lib/validate'
import { Calc, Cell, RowLabel } from './TableCell'

interface Props {
  status: StatusInputs
  effective: StatusInputs
  result: RemainingResult
  errors: FieldErrors
  onChange: (patch: Partial<StatusInputs>) => void
}

/** Planned time off for the rest of the year, as days, hours or % of the hours remaining. */
export default function RemainingTable({ status, effective, result, errors, onChange }: Props) {
  const remaining = result.hoursRemaining
  const pplHours = effective.plannedPplRemaining
  const holidayHours = effective.plannedHolidayRemaining
  const share = (hours: number) => (remaining > 0 ? hours / remaining : 0)
  const days = (hours: number) => fmtHours(hours / HOLIDAY_HOURS)
  const pct = (hours: number) => (share(hours) * 100).toFixed(2)
  const messages = [errors.plannedPplRemaining, errors.plannedHolidayRemaining].filter((m): m is string => Boolean(m))

  return (
    <div className="table-responsive">
      <table className="table table-sm align-middle mb-2 input-table">
        <thead>
          <tr>
            <th>Remainder of the year</th>
            <th className="text-end num-col" title="Days of 8 hours">
              Days
            </th>
            <th className="text-end num-col">Hours</th>
            <th className="text-end num-col">%</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <RowLabel text="Hours remaining" hint="Annual hours minus YTD total hours. Percentages in this table are shares of it." />
            </td>
            <td>
              <Calc label="Hours remaining – days" value={days(remaining)} />
            </td>
            <td>
              <Calc label="Hours remaining – hours" value={fmtHours(remaining)} />
            </td>
            <td>
              <Calc label="Hours remaining – percent" value="100.00" />
            </td>
          </tr>
          <tr>
            <td>
              <RowLabel text="Planned PPL" hint="PPL you expect to take between now and year end. Reduces the hours you can bill." />
            </td>
            <td>
              <Cell label="Planned PPL – days" value={pplHours / HOLIDAY_HOURS} invalid={Boolean(errors.plannedPplRemaining)} onCommit={(v) => onChange({ plannedPplRemaining: v * HOLIDAY_HOURS })} />
            </td>
            <td>
              <Cell label="Planned PPL – hours" value={pplHours} invalid={Boolean(errors.plannedPplRemaining)} onCommit={(v) => onChange({ plannedPplRemaining: v })} />
            </td>
            <td>
              <Cell label="Planned PPL – percent" value={share(pplHours)} scale={100} invalid={Boolean(errors.plannedPplRemaining)} onCommit={(v) => onChange({ plannedPplRemaining: v * remaining })} />
            </td>
          </tr>
          <tr>
            <td>
              <RowLabel text="Planned holidays" hint="Whole company holidays only (8 h each). Estimated from the GEI calendar unless you turn that off." />
            </td>
            <td>
              {status.holidayAuto ? (
                <Calc label="Planned holidays – days" value={days(holidayHours)} />
              ) : (
                <Cell label="Planned holidays – days" value={holidayHours / HOLIDAY_HOURS} invalid={Boolean(errors.plannedHolidayRemaining)} onCommit={(v) => onChange({ plannedHolidayRemaining: Math.max(0, Math.round(v)) * HOLIDAY_HOURS })} />
              )}
            </td>
            <td>
              <Calc label="Planned holidays – hours" value={fmtHours(holidayHours)} />
            </td>
            <td>
              <Calc label="Planned holidays – percent" value={pct(holidayHours)} />
            </td>
          </tr>
          <tr>
            <td>
              <RowLabel text="Workable hours" hint="Hours remaining minus planned PPL and holidays: the hours left to bill." />
            </td>
            <td>
              <Calc label="Workable – days" value={days(result.workableHoursRemaining)} />
            </td>
            <td>
              <Calc label="Workable – hours" value={fmtHours(result.workableHoursRemaining)} />
            </td>
            <td>
              <Calc label="Workable – percent" value={pct(result.workableHoursRemaining)} />
            </td>
          </tr>
        </tbody>
      </table>
      {messages.map((m) => (
        <div key={m} className="text-danger small">
          {m}
        </div>
      ))}
    </div>
  )
}
