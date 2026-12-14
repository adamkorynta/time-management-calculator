import type { RemainingResult, StatusInputs } from '../lib/calc'
import { yearTiming } from '../lib/dates'
import { fmtHours, fmtHours1, fmtPct } from '../lib/format'
import { remainingHolidays } from '../lib/holidays'
import type { FieldErrors } from '../lib/validate'
import RemainingTable from './RemainingTable'
import Tip from './Tip'
import YtdTable from './YtdTable'

interface Props {
  status: StatusInputs
  /** Status with the auto switches applied (as-of date, YTD hours and holidays actually used). */
  effective: StatusInputs
  hoursPerWeek: number
  result: RemainingResult
  errors: FieldErrors
  onChange: (patch: Partial<StatusInputs>) => void
}

export default function StatusCard({ status, effective, hoursPerWeek, result, errors, onChange }: Props) {
  const asOf = effective.asOf
  const holidaysLeft = remainingHolidays(asOf)

  return (
    <div className="card h-100">
      <div className="card-header fw-semibold">2 · Status update (from your utilization report)</div>
      <div className="card-body">
        <div className="mb-3">
          <label htmlFor="asof" className="form-label mb-1">
            Status update as of
            <Tip text="The date your utilization numbers are current through. Defaults to today; turn off to enter a report date." />
          </label>
          <div className="input-group">
            <input id="asof" type="date" className="form-control" value={asOf} disabled={status.asOfAuto} onChange={(e) => e.target.value && onChange({ asOf: e.target.value })} />
            <div className="input-group-text">
              <input id="asof-auto" className="form-check-input mt-0 me-2" type="checkbox" checked={status.asOfAuto} onChange={(e) => onChange({ asOfAuto: e.target.checked, asOf: e.target.checked ? status.asOf : asOf })} />
              <label htmlFor="asof-auto" className="mb-0">
                Use today
              </label>
            </div>
          </div>
          {result.weeksRemaining !== null && <div className="form-text">{fmtHours1(result.weeksRemaining)} calendar weeks left in the year</div>}
        </div>

        <YtdTable status={status} effective={effective} hoursPerWeek={hoursPerWeek} yearElapsed={yearTiming(asOf)?.fractionElapsed ?? null} errors={errors} onChange={onChange} />

        <div className="mt-4">
          <RemainingTable status={status} effective={effective} result={result} errors={errors} onChange={onChange} />
        </div>

        <div className="form-text mb-2">
          {result.pplUnusedHours >= 0 ? (
            <>
              PPL: {fmtHours(result.pplUnusedHours + result.pplUsedYtdHours)} h accrued for the year − {fmtHours1(result.pplUsedYtdHours)} h used YTD ({fmtPct(effective.ytdPplPct)} of {fmtHours(effective.ytdTotalHours)} h) ={' '}
              <strong>{fmtHours1(result.pplUnusedHours)} h still unused</strong> (excludes any carryover).{' '}
              <button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={() => onChange({ plannedPplRemaining: Math.round(result.pplUnusedHours * 10) / 10 })}>
                Use {fmtHours1(result.pplUnusedHours)} h
              </button>
            </>
          ) : (
            <>
              PPL used YTD ({fmtHours1(result.pplUsedYtdHours)} h) already exceeds the annual accrual by <strong>{fmtHours1(-result.pplUnusedHours)} h</strong> (carryover not included).
            </>
          )}
        </div>
        <div className="form-check">
          <input
            id="holiday-auto"
            className="form-check-input"
            type="checkbox"
            checked={status.holidayAuto}
            onChange={(e) => onChange({ holidayAuto: e.target.checked, plannedHolidayRemaining: e.target.checked ? status.plannedHolidayRemaining : effective.plannedHolidayRemaining })}
          />
          <label htmlFor="holiday-auto" className="form-check-label small">
            Estimate holidays from the GEI calendar
          </label>
        </div>
        {status.holidayAuto && (
          <>
            <div className="form-check">
              <input id="floating-used" className="form-check-input" type="checkbox" checked={status.floatingUsed} onChange={(e) => onChange({ floatingUsed: e.target.checked })} />
              <label htmlFor="floating-used" className="form-check-label small">
                Floating holiday already used this year
              </label>
            </div>
            <div className="form-text">
              Remaining: {holidaysLeft.length ? holidaysLeft.map((h) => `${h.name} (${h.date.slice(5)})`).join(', ') : 'no fixed holidays'}
              {status.floatingUsed ? '' : ' + floating holiday'}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
