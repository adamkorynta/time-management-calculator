import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, type TooltipContentProps } from 'recharts'
import type { RemainingResult } from '../lib/calc'
import { fmtPct } from '../lib/format'

const FILL = { ahead: '#007390', onPace: '#003e53', atRisk: '#ecb83c', behind: '#b0122a' } as const
const TRACK = '#e3ded3'
const TICK = '#ecb83c'
/** Half the width of the target tick, as a fraction of the semicircle. */
const TICK_HALF = 0.012
const CHART_HEIGHT = 170
const CY = 150
const BAR = { innerRadius: 72, outerRadius: 90 }
const TICK_RING = { innerRadius: 66, outerRadius: 96 }
/** Pie sweeps counter-clockwise from 9 o'clock to 3 o'clock, giving a semicircle. */
const SWEEP = { startAngle: 180, endAngle: 0 }

interface Props {
  actual: number
  target: number
  pace: RemainingResult['pace']
}

interface Segment {
  /** Tooltip text; segments without it are spacers and show no tooltip. */
  detail?: string
  value: number
  fill: string
}

/** Shows the hovered segment's detail; spacers render nothing. */
function Readout({ active, payload }: TooltipContentProps) {
  const detail = active ? payload?.[0]?.payload?.detail : undefined
  if (!detail) return null
  return <div className="chart-tooltip">{detail}</div>
}

const clamp = (v: number) => Math.min(Math.max(v, 0), 1)

/** Semicircle gauge of YTD billable % with the original target as a tick. */
export default function BillableGauge({ actual, target, pace }: Props) {
  const f = clamp(actual)
  const lo = Math.max(clamp(target) - TICK_HALF, 0)
  const hi = Math.min(clamp(target) + TICK_HALF, 1)

  const bar: Segment[] = [
    { detail: `YTD billable ${fmtPct(actual)}`, value: f, fill: FILL[pace] },
    { value: 1 - f, fill: 'none' },
  ]
  const tick: Segment[] = [
    { value: lo, fill: 'none' },
    { detail: `Original target ${fmtPct(target)}`, value: hi - lo, fill: TICK },
    { value: 1 - hi, fill: 'none' },
  ]

  return (
    <div className="gauge-frame" role="img" aria-label={`YTD billable ${fmtPct(actual)} against a target of ${fmtPct(target)}`}>
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <PieChart>
          <Pie data={[{ value: 1 }]} dataKey="value" cx="50%" cy={CY} {...BAR} {...SWEEP} stroke="none" isAnimationActive={false}>
            <Cell fill={TRACK} />
          </Pie>
          <Pie data={bar} dataKey="value" cx="50%" cy={CY} {...BAR} {...SWEEP} stroke="none">
            {bar.map((s, i) => (
              <Cell key={i} fill={s.fill} />
            ))}
          </Pie>
          <Pie data={tick} dataKey="value" cx="50%" cy={CY} {...TICK_RING} {...SWEEP} stroke="none">
            {tick.map((s, i) => (
              <Cell key={i} fill={s.fill} />
            ))}
          </Pie>
          <Tooltip content={Readout} />
        </PieChart>
      </ResponsiveContainer>
      <div className="chart-center chart-center-bottom">
        <div className="chart-center-big">{fmtPct(actual)}</div>
        <div className="chart-center-small">YTD billable · target {fmtPct(target, 0)}</div>
      </div>
    </div>
  )
}
