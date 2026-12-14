import type { RemainingResult } from '../lib/calc'
import { fmtPct } from '../lib/format'

const CX = 100
const CY = 100
const R = 80

/** Point on the semicircle for a 0–1 fraction (0 = left end, 1 = right end). */
const pt = (f: number, r = R) => {
  const t = Math.PI * (1 - f)
  return { x: CX + r * Math.cos(t), y: CY - r * Math.sin(t) }
}
const arc = (from: number, to: number) => {
  const a = pt(from)
  const b = pt(to)
  return `M ${a.x} ${a.y} A ${R} ${R} 0 0 1 ${b.x} ${b.y}`
}

const FILL = { ahead: '#007390', onPace: '#003e53', atRisk: '#ecb83c', behind: '#b0122a' } as const

interface Props {
  actual: number
  target: number
  pace: RemainingResult['pace']
  /** Projected year-end billable % at the what-if rate (shown as a dashed extension and a marker). */
  projected: number | null
}

/** Semicircle gauge of YTD billable % with the original target as a tick. */
export default function BillableGauge({ actual, target, pace, projected }: Props) {
  const f = Math.min(Math.max(actual, 0), 1)
  const t = Math.min(Math.max(target, 0), 1)
  const tickIn = pt(t, R - 20)
  const tickOut = pt(t, R + 10)
  const label = pt(t, R + 20)
  const p = projected === null ? null : Math.min(Math.max(projected, 0), 1)
  const pIn = p === null ? null : pt(p, R - 14)
  const pOut = p === null ? null : pt(p, R + 14)

  return (
    <svg
      viewBox="0 0 200 135"
      role="img"
      aria-label={`YTD billable ${fmtPct(actual)} against a target of ${fmtPct(target)}${projected === null ? '' : `, projected year-end ${fmtPct(projected)}`}`}
      className="gauge"
    >
      <path d={arc(0, 1)} fill="none" stroke="#e3ded3" strokeWidth="18" strokeLinecap="butt" />
      {f > 0 && <path d={arc(0, f)} fill="none" stroke={FILL[pace]} strokeWidth="18" strokeLinecap="butt" />}
      {p !== null && Math.abs(p - f) > 0.0005 && <path d={arc(Math.min(f, p), Math.max(f, p))} fill="none" stroke={FILL[pace]} strokeOpacity="0.4" strokeWidth="18" strokeDasharray="3 3" />}
      {p !== null && pIn && pOut && (
        <line x1={pIn.x} y1={pIn.y} x2={pOut.x} y2={pOut.y} stroke="#003e53" strokeWidth="3">
          <title>{`Projected year-end ${fmtPct(projected ?? 0)} at your what-if rate`}</title>
        </line>
      )}
      <line x1={tickIn.x} y1={tickIn.y} x2={tickOut.x} y2={tickOut.y} stroke="#ecb83c" strokeWidth="3.5">
        <title>{`Original target ${fmtPct(target)}`}</title>
      </line>
      <text x={label.x} y={label.y} textAnchor="middle" className="gauge-tick">
        {fmtPct(target, 0)}
      </text>
      <text x={CX} y="94" textAnchor="middle" className="donut-big">
        {fmtPct(actual)}
      </text>
      <text x={CX} y="112" textAnchor="middle" className="donut-small">
        YTD billable
      </text>
      <text x={pt(0).x} y="122" textAnchor="middle" className="donut-small">
        0%
      </text>
      <text x={pt(1).x} y="122" textAnchor="middle" className="donut-small">
        100%
      </text>
    </svg>
  )
}
