import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { HOLIDAY_HOURS_PER_YEAR } from '../lib/calc'
import type { PlanInputs, WeeklyTargets } from '../lib/calc'
import { fmtHours, fmtPct } from '../lib/format'

interface Props {
  plan: PlanInputs
  targets: WeeklyTargets
}

const COLORS = { average: '#8fa6ae', fullYear: '#003e53' } as const
const LABEL = { fontSize: 12, fontWeight: 600, fill: '#003e53' } as const

/** What a normal week (no PPL or holidays) must bill to hit the original billable % for the full year. */
export default function WeeklyTargetCard({ plan, targets }: Props) {
  const { fullYearHoursPerWeek, fullYearPct, averageHoursPerWeek } = targets
  const data = [
    { name: 'Calendar-average week', hours: averageHoursPerWeek, pct: plan.billablePct, fill: COLORS.average },
    { name: 'Normal week, full year', hours: fullYearHoursPerWeek ?? 0, pct: fullYearPct, fill: COLORS.fullYear },
  ]

  return (
    <div className="card h-100">
      <div className="card-header fw-semibold">Adjusted weekly billable target</div>
      <div className="card-body">
        {fullYearHoursPerWeek === null ? (
          <div className="fs-3 fw-semibold text-body-secondary">—</div>
        ) : (
          <>
            <div className="fs-3 fw-semibold text-primary-emphasis">
              {fmtHours(fullYearHoursPerWeek)} h <span className="fs-6 fw-normal text-body-secondary">({fmtPct(fullYearPct)})</span>
            </div>
            <div className="chart-bars" role="img" aria-label={`Billable hours per week: normal full-year week ${fmtHours(fullYearHoursPerWeek)} h, calendar-average week ${fmtHours(averageHoursPerWeek)} h`}>
              <ResponsiveContainer width="100%" height={130}>
                <BarChart data={data} layout="vertical" margin={{ top: 4, right: 56, bottom: 4, left: 4 }}>
                  <XAxis type="number" hide domain={[0, 'dataMax']} />
                  <YAxis type="category" dataKey="name" width={140} tick={LABEL} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={false}
                    formatter={(value, _name, item) => [`${fmtHours(Number(value))} h (${fmtPct(item.payload.pct)})`, 'Billable per week']}
                  />
                  <Bar dataKey="hours" barSize={18} radius={4}>
                    {data.map((d) => <Cell key={d.name} fill={d.fill} />)}
                    <LabelList dataKey="hours" position="right" formatter={(v: unknown) => `${fmtHours(Number(v))} h`} style={LABEL} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
        <div className="small text-body-secondary mt-2">
          PPL ({fmtHours(plan.pplHoursPerYear)} h/yr) and holidays ({HOLIDAY_HOURS_PER_YEAR} h/yr) are removed from the
          year before the billable target is spread over the weeks you work.
        </div>
      </div>
    </div>
  )
}
