import { useState } from 'react'
import type { PlanResult, RemainingResult } from '../lib/calc'
import { allocationStatus } from '../lib/calc'
import { fmtHours, fmtPct } from '../lib/format'

/** The summary shows the major splits only; the full per-row detail lives in the plan table. */
const GROUPS = [
  { key: 'leave', label: 'PPL + Holiday', color: '#899da7' },
  { key: 'billable', label: 'Billable', color: '#007390' },
  { key: 'bd', label: 'Business Development', color: '#b0122a' },
  { key: 'other', label: 'Other overhead', color: '#ecb83c' },
  { key: 'unallocated', label: 'Unallocated', color: '#e3ded3' },
] as const

const R = 70
const C = 2 * Math.PI * R

interface Slice {
  key: string
  label: string
  color: string
  hours: number
}

/** Where the year stands: hours worked so far (billable / non-billable) and the hours still ahead (planned time off / workable). */
function progressSlices(r: RemainingResult): Slice[] {
  const remaining = Math.max(r.hoursRemaining, 0)
  const leave = Math.min(Math.max(r.hoursRemaining - r.workableHoursRemaining, 0), remaining)
  return [
    { key: 'ytdBillable', label: 'Billable so far', color: '#007390', hours: Math.max(r.ytdBillableHours, 0) },
    { key: 'ytdNon', label: 'Non-billable so far', color: '#ecb83c', hours: Math.max(r.ytdNonBillableHours, 0) },
    { key: 'leave', label: 'Planned PPL + holiday ahead', color: '#899da7', hours: leave },
    { key: 'workable', label: 'Workable hours ahead', color: '#e3ded3', hours: remaining - leave },
  ]
}

export default function AllocationDonut({ plan, remaining }: { plan: PlanResult; remaining: RemainingResult }) {
  const [view, setView] = useState<'plan' | 'progress'>('plan')
  const status = allocationStatus(plan)
  const sum = (pred: (r: PlanResult['rows'][number]) => boolean) => plan.rows.filter(pred).reduce((t, r) => t + r.hoursPerYear, 0)
  const hours: Record<(typeof GROUPS)[number]['key'], number> = {
    leave: sum((r) => r.group === 'fixed'),
    billable: sum((r) => r.group === 'billable'),
    bd: sum((r) => r.key === 'bd'),
    other: sum((r) => r.group === 'overhead' && r.key !== 'bd'),
    unallocated: Math.max(0, plan.unallocatedHours),
  }
  const planSlices: Slice[] = GROUPS.map((g) => ({ key: g.key, label: g.label, color: g.color, hours: hours[g.key] }))
  const slicesAll = view === 'plan' ? planSlices : progressSlices(remaining)
  const progress = view === 'progress'
  // If over-allocated, scale to the allocated total so the ring still closes.
  const denom = (progress ? slicesAll.reduce((t, x) => t + x.hours, 0) : Math.max(plan.hoursPerYear, plan.total.hoursPerYear)) || 1
  const base = progress ? denom : plan.hoursPerYear
  const slices = slicesAll.filter((s) => s.hours > 0 && !(view === 'plan' && s.key === 'unallocated' && status === 'balanced'))

  const arcs = slices.map((s, i) => ({
    ...s,
    len: (s.hours / denom) * C,
    offset: slices.slice(0, i).reduce((t, x) => t + (x.hours / denom) * C, 0),
  }))
  const summary = slices.map((s) => `${s.label} ${fmtHours(s.hours)} hours`).join(', ')
  const doneHours = remaining.ytdBillableHours + remaining.ytdNonBillableHours

  return (
    <>
    <div className="btn-group btn-group-sm mb-3 no-print" role="group" aria-label="Chart view">
      <button type="button" className={`btn ${view === 'plan' ? 'btn-primary' : 'btn-outline-primary'}`} aria-pressed={view === 'plan'} onClick={() => setView('plan')}>
        Annual plan
      </button>
      <button type="button" className={`btn ${view === 'progress' ? 'btn-primary' : 'btn-outline-primary'}`} aria-pressed={view === 'progress'} onClick={() => setView('progress')}>
        Year so far &amp; ahead
      </button>
    </div>
    <div className="row align-items-center g-3">
      <div className="col-sm-5 text-center">
        <svg viewBox="0 0 200 200" role="img" aria-label={`${progress ? 'Year so far and ahead' : 'Annual time allocation'}: ${summary}`} className="donut">
          <g transform="rotate(-90 100 100)">
            <circle cx="100" cy="100" r={R} fill="none" stroke="#f1eee7" strokeWidth="28" />
            {arcs.map((a) => (
              <circle key={a.key} cx="100" cy="100" r={R} fill="none" stroke={a.color} strokeWidth="28" strokeDasharray={`${a.len} ${C - a.len}`} strokeDashoffset={-a.offset}>
                <title>{`${a.label}: ${fmtHours(a.hours)} h (${fmtPct(a.hours / base)})`}</title>
              </circle>
            ))}
          </g>
          <text x="100" y="96" textAnchor="middle" className="donut-big">
            {progress ? fmtPct(doneHours / base, 0) : fmtPct(plan.total.pct, 1)}
          </text>
          <text x="100" y="116" textAnchor="middle" className="donut-small">
            {progress ? `of ${fmtHours(base)} h worked` : `of ${fmtHours(plan.hoursPerYear)} h allocated`}
          </text>
        </svg>
        {!progress && status === 'over' && <div className="badge text-bg-danger mt-1">Over-allocated</div>}
      </div>
      <div className="col-sm-7">
        <ul className="list-unstyled mb-0 legend">
          {(progress ? slicesAll : planSlices).map((g) => (
            <li key={g.key} className="d-flex align-items-center gap-2">
              <span className="swatch" style={{ background: g.color }} />
              <span className="flex-grow-1">{g.label}</span>
              <span className="text-nowrap">
                {fmtHours(g.hours)} h · {fmtPct(g.hours / base)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
    </>
  )
}
