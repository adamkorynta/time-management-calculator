import { useRef, useState, type MouseEvent } from 'react'
import { CartesianGrid, ComposedChart, Legend, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { computeBurnUp, type PlanInputs, type RemainingResult, type StatusInputs } from '../lib/calc'
import { fmtHours } from '../lib/format'

interface Props {
  plan: PlanInputs
  status: StatusInputs
  result: RemainingResult
}

const COLORS = { actual: '#003e53', required: '#007390', original: '#8fa6ae', whatIf: '#2e7d32', target: '#ecb83c', axis: '#003e53' } as const
const TICK = { fontSize: 12, fontWeight: 600, fill: COLORS.axis } as const
/** Week offset of the first day of each month in a non-leap year (1 Jan = 0). */
const MONTH_STARTS = Array.from({ length: 12 }, (_, m) => (Date.UTC(2001, m, 1) - Date.UTC(2001, 0, 1)) / (7 * 86400000))

/** Month name for a week offset from 1 January (a week is 7 days; the year is irrelevant to the name). */
const monthLabel = (week: number) => new Date(2000, 0, 1 + Math.round(week * 7)).toLocaleString('en-US', { month: 'short' })

/** Cumulative billable hours through the year: actual YTD, then projected at the revised, original, and what-if billable %. */
export default function BurnUpChart({ plan, status, result }: Props) {
  // Zoom window in week units (null = full year) and the week span of an in-progress drag.
  const [zoom, setZoom] = useState<{ lo: number; hi: number } | null>(null)
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null)
  const plotRef = useRef<HTMLDivElement>(null)
  const points = computeBurnUp(plan, status, result)
  const target = result.originalBillableHours
  const hoursFmt = (v: unknown) => fmtHours(typeof v === 'number' ? v : null)

  if (points.length === 0) {
    return <div className="text-body-secondary small">Enter a valid as-of date to see the projection.</div>
  }

  const weekLo = zoom?.lo ?? 0
  const weekHi = zoom?.hi ?? 52
  const ticks = MONTH_STARTS.filter((w) => w >= weekLo && w <= weekHi)
  // Plot-area insets from the chart margins plus the Y-axis width (see the margin and width props below).
  const PLOT_LEFT = 8 + 64
  const PLOT_RIGHT = 24
  /** Week under a pointer X position (client px), clamped to the visible window. */
  const weekAtClientX = (clientX: number): number | null => {
    const box = plotRef.current?.getBoundingClientRect()
    if (!box || box.width <= PLOT_LEFT + PLOT_RIGHT) return null
    const frac = (clientX - box.left - PLOT_LEFT) / (box.width - PLOT_LEFT - PLOT_RIGHT)
    return Math.min(weekHi, Math.max(weekLo, weekLo + frac * (weekHi - weekLo)))
  }

  // Drag across the chart to zoom to that week span; a click without a drag does nothing.
  const onDown = (e: MouseEvent) => {
    const w = weekAtClientX(e.clientX)
    if (w !== null) setDrag({ from: w, to: w })
  }
  const onMove = (e: MouseEvent) => {
    const w = weekAtClientX(e.clientX)
    if (drag && w !== null) setDrag({ from: drag.from, to: w })
  }
  const onUp = () => {
    if (drag && Math.abs(drag.from - drag.to) >= 1) {
      setZoom({ lo: Math.min(drag.from, drag.to), hi: Math.max(drag.from, drag.to) })
    }
    setDrag(null)
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center small text-body-secondary mb-1">
        <span>Drag across the chart to zoom the time axis.</span>
        {zoom && (
          <button type="button" className="btn btn-sm btn-outline-secondary py-0" onClick={() => setZoom(null)}>
            Reset zoom
          </button>
        )}
      </div>
    <div ref={plotRef} onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={() => setDrag(null)} style={{ userSelect: 'none' }}>
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart
        data={points}
        margin={{ top: 16, right: PLOT_RIGHT, bottom: 8, left: 8 }}
      >

        <CartesianGrid stroke="#e3ded3" strokeDasharray="3 3" />
        <XAxis dataKey="week" type="number" domain={[weekLo, weekHi]} allowDataOverflow ticks={ticks} tickFormatter={monthLabel} tick={TICK} height={28} />
        <YAxis domain={[0, 'auto']} tickFormatter={(v) => fmtHours(Number(v))} tick={TICK} width={64} />
        <Tooltip formatter={(v, name) => [`${hoursFmt(v)} h`, name]} labelFormatter={(v) => `Week ${Math.round(Number(v))} (${monthLabel(Number(v))})`} />
        <Legend wrapperStyle={{ fontSize: 12, fontWeight: 600 }} />
        <ReferenceLine y={target} stroke={COLORS.target} strokeWidth={2} strokeDasharray="6 4" label={{ value: `Target ${fmtHours(target)} h`, position: 'insideTopLeft', ...TICK }} />
        <Line dataKey="actual" name="YTD billable (actual)" stroke={COLORS.actual} strokeWidth={3} dot={false} isAnimationActive={false} />
        <Line dataKey="requiredPace" name="Projected at revised %" stroke={COLORS.required} strokeWidth={3} dot={false} isAnimationActive={false} />
        <Line dataKey="originalPace" name="Projected at original %" stroke={COLORS.original} strokeWidth={3} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
        <Line dataKey="whatIfPace" name="Projected at what-if %" stroke={COLORS.whatIf} strokeWidth={3} strokeDasharray="2 3" dot={false} isAnimationActive={false} />
        {drag && drag.from !== drag.to && (
          <ReferenceArea x1={Math.min(drag.from, drag.to)} x2={Math.max(drag.from, drag.to)} strokeOpacity={0.3} fill={COLORS.actual} fillOpacity={0.12} />
        )}
      </ComposedChart>
    </ResponsiveContainer>
    </div>
    </>
  )
}
