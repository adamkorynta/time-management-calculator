import { Brush, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { computeBurnUp, type PlanInputs, type RemainingResult, type StatusInputs } from '../lib/calc'
import { fmtHours } from '../lib/format'

interface Props {
  plan: PlanInputs
  status: StatusInputs
  result: RemainingResult
}

const COLORS = { actual: '#003e53', required: '#007390', original: '#8fa6ae', whatIf: '#2e7d32', target: '#ecb83c', axis: '#003e53' } as const
const TICK = { fontSize: 12, fontWeight: 600, fill: COLORS.axis } as const
const MONTH_TICKS = [0, 13, 26, 39, 52]

/** Month name for a week offset from 1 January (a week is 7 days; the year is irrelevant to the name). */
const monthLabel = (week: number) => new Date(2000, 0, 1 + Math.round(week * 7)).toLocaleString('en-US', { month: 'short' })

/** Cumulative billable hours through the year: actual YTD, then projected at the revised, original, and what-if billable %. */
export default function BurnUpChart({ plan, status, result }: Props) {
  const points = computeBurnUp(plan, status, result)
  const target = result.originalBillableHours
  const yMax = Math.max(target, ...points.map((p) => Math.max(p.requiredPace ?? 0, p.originalPace ?? 0, p.whatIfPace ?? 0)))
  const hoursFmt = (v: unknown) => fmtHours(typeof v === 'number' ? v : null)

  if (points.length === 0) {
    return <div className="text-body-secondary small">Enter a valid as-of date to see the projection.</div>
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={points} margin={{ top: 16, right: 24, bottom: 8, left: 8 }}>
        <CartesianGrid stroke="#e3ded3" strokeDasharray="3 3" />
        <XAxis dataKey="week" type="number" domain={[0, 'dataMax']} ticks={MONTH_TICKS} tickFormatter={monthLabel} tick={TICK} height={28} />
        <YAxis domain={[0, yMax * 1.05]} tickFormatter={(v) => fmtHours(Number(v))} tick={TICK} width={64} />
        <Tooltip formatter={(v, name) => [`${hoursFmt(v)} h`, name]} labelFormatter={(v) => `Week ${Math.round(Number(v))} (${monthLabel(Number(v))})`} />
        <Legend wrapperStyle={{ fontSize: 12, fontWeight: 600 }} />
        <ReferenceLine y={target} stroke={COLORS.target} strokeWidth={2} strokeDasharray="6 4" label={{ value: `Target ${fmtHours(target)} h`, position: 'insideTopLeft', ...TICK }} />
        <Line dataKey="actual" name="YTD billable (actual)" stroke={COLORS.actual} strokeWidth={3} dot={false} isAnimationActive={false} />
        <Line dataKey="requiredPace" name="Projected at revised %" stroke={COLORS.required} strokeWidth={3} dot={false} isAnimationActive={false} />
        <Line dataKey="originalPace" name="Projected at original %" stroke={COLORS.original} strokeWidth={3} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
        <Line dataKey="whatIfPace" name="Projected at what-if %" stroke={COLORS.whatIf} strokeWidth={3} strokeDasharray="2 3" dot={false} isAnimationActive={false} />
        <Brush dataKey="week" height={24} stroke={COLORS.actual} tickFormatter={monthLabel} travellerWidth={8} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
