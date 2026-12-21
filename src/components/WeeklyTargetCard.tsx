import { HOLIDAY_HOURS_PER_YEAR } from '../lib/calc'
import type { PlanInputs, WeeklyTargets } from '../lib/calc'
import { fmtHours, fmtPct } from '../lib/format'

interface Props {
  plan: PlanInputs
  targets: WeeklyTargets
}

/** What a normal week (no PPL or holidays) must bill to hit the original billable % for the full year. */
export default function WeeklyTargetCard({ plan, targets }: Props) {
  const { fullYearHoursPerWeek, fullYearPct, averageHoursPerWeek } = targets

  return (
    <div className="card h-100">
      <div className="card-header fw-semibold">Adjusted weekly billable target</div>
      <div className="card-body">
        <div className="fs-3 fw-semibold text-primary-emphasis">
          {fmtHours(fullYearHoursPerWeek)} h <span className="fs-6 fw-normal text-body-secondary">({fmtPct(fullYearPct)})</span>
        </div>
        <div className="small text-body-secondary">
          Normal week, full year, vs. {fmtHours(averageHoursPerWeek)} h ({fmtPct(plan.billablePct, 0)}) on a calendar-average week
        </div>
        <div className="small text-body-secondary mt-3">
          PPL ({fmtHours(plan.pplHoursPerYear)} h/yr) and holidays ({HOLIDAY_HOURS_PER_YEAR} h/yr) are removed from the
          year before the billable target is spread over the weeks you work.
        </div>
      </div>
    </div>
  )
}
