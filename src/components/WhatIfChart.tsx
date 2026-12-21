import { CartesianGrid, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, ComposedChart } from 'recharts'
import { computeWhatIfCurve, type PlanInputs, type RemainingResult, type StatusInputs } from '../lib/calc'
import { fmtPct } from '../lib/format'

interface Props {
  plan: PlanInputs
  status: StatusInputs
  result: RemainingResult
}

const COLORS = { keeps: '#007390', cuts: '#b0122a', target: '#ecb83c', current: '#003e53', axis: '#003e53' } as const
const TICK = { fontSize: 12, fontWeight: 600, fill: COLORS.axis } as const
const MIN_PCT = 0.5
const MAX_PCT = 1

/** Year-end billable % for each adjusted (what-if) billable %, against the original target. */
export default function WhatIfChart({ plan, status, result }: Props) {
  const curve = computeWhatIfCurve(plan, status, MIN_PCT, MAX_PCT)
  // Split the line at the leave-respecting limit so the part that eats into planned leave shows in red.
  const data = curve.map((p) => ({
    adjusted: p.adjustedPct,
    keeps: p.keepsLeave ? p.yearEndPct : undefined,
    cuts: p.keepsLeave ? undefined : p.yearEndPct,
  }))
  const current = result.yearEndBillablePct
  const maxKeeping = result.whatIfMaxPctKeepingLeave

  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={data} margin={{ top: 16, right: 24, bottom: 8, left: 8 }}>
        <CartesianGrid stroke="#e3ded3" strokeDasharray="3 3" />
        <XAxis dataKey="adjusted" type="number" domain={[MIN_PCT, MAX_PCT]} tickFormatter={(v) => fmtPct(Number(v))} tick={TICK} label={{ value: 'Billable % of remaining hours', position: 'insideBottom', offset: -2, ...TICK }} height={44} />
        <YAxis domain={['auto', 'auto']} tickFormatter={(v) => fmtPct(Number(v))} tick={TICK} width={56} />
        <Tooltip
          formatter={(v, name) => [fmtPct(typeof v === 'number' ? v : null), name]}
          labelFormatter={(v) => `Remaining-year billable ${fmtPct(Number(v))}`}
        />
        <ReferenceLine y={plan.billablePct} stroke={COLORS.target} strokeWidth={2} strokeDasharray="6 4" label={{ value: `Original ${fmtPct(plan.billablePct)}`, position: 'insideTopLeft', ...TICK }} />
        {maxKeeping !== null && <ReferenceLine x={maxKeeping} stroke="#6c757d" strokeDasharray="2 4" label={{ value: 'Leave limit', position: 'insideTopRight', ...TICK }} />}
        <Line dataKey="keeps" name="Year-end % (within leave room)" stroke={COLORS.keeps} strokeWidth={3} dot={false} isAnimationActive={false} />
        <Line dataKey="cuts" name="Year-end % (above leave room)" stroke={COLORS.cuts} strokeWidth={3} dot={false} isAnimationActive={false} />
        {current !== null && <ReferenceDot x={status.adjustedBillablePct} y={current} r={6} fill={COLORS.current} stroke="#fff" strokeWidth={2} />}
      </ComposedChart>
    </ResponsiveContainer>
  )
}
