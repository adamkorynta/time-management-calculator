import { useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Sector, Tooltip, type PieSectorShapeProps } from 'recharts'
import type { PlanResult } from '../lib/calc'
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

type GroupKey = (typeof GROUPS)[number]['key']

const INNER = 56
const OUTER = 84
const HOVER_GROW = 6

export default function AllocationDonut({ plan }: { plan: PlanResult }) {
  const [active, setActive] = useState<GroupKey | null>(null)
  const status = allocationStatus(plan)
  const sum = (pred: (r: PlanResult['rows'][number]) => boolean) => plan.rows.filter(pred).reduce((t, r) => t + r.hoursPerYear, 0)
  const hours: Record<GroupKey, number> = {
    leave: sum((r) => r.group === 'fixed'),
    billable: sum((r) => r.group === 'billable'),
    bd: sum((r) => r.key === 'bd'),
    other: sum((r) => r.group === 'overhead' && r.key !== 'bd'),
    unallocated: Math.max(0, plan.unallocatedHours),
  }
  // Recharts normalises slice values to their total, so an over-allocated plan still closes the ring.
  const slices = GROUPS.map((g) => ({ ...g, hours: g.key === 'unallocated' && status === 'balanced' ? 0 : hours[g.key] })).filter((s) => s.hours > 0)
  const data = slices.map((s) => ({ key: s.key, name: s.label, value: s.hours, fill: s.color }))

  // A custom shape lets the chart and the legend share one highlight state.
  const renderSlice = (props: PieSectorShapeProps) => {
    const isActive = props.payload?.key === active
    return <Sector {...props} outerRadius={isActive ? OUTER + HOVER_GROW : OUTER} />
  }

  return (
    <div className="row align-items-center g-3" onMouseLeave={() => setActive(null)}>
      <div className="col-sm-5 text-center">
        <div className="chart-frame" role="img" aria-label={`Annual time allocation: ${data.map((d) => `${d.name} ${fmtHours(d.value)} hours`).join(', ')}`}>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={[{ value: 1 }]} dataKey="value" cx="50%" cy="50%" innerRadius={INNER} outerRadius={OUTER} isAnimationActive={false}>
                <Cell fill="#f1eee7" />
              </Pie>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={INNER}
                outerRadius={OUTER}
                startAngle={90}
                endAngle={-270}
                stroke="#fff"
                strokeWidth={1}
                shape={renderSlice}
                onMouseEnter={(d) => setActive(d.payload.key)}
                onMouseLeave={() => setActive(null)}
              >
                {data.map((d) => (
                  <Cell key={d.key} fill={d.fill} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => `${fmtHours(Number(value))} h · ${fmtPct(Number(value) / plan.hoursPerYear)}`} />
            </PieChart>
          </ResponsiveContainer>
          <div className="chart-center">
            <div className="chart-center-big">{fmtPct(plan.total.pct, 1)}</div>
            <div className="chart-center-small">of {fmtHours(plan.hoursPerYear)} h allocated</div>
          </div>
        </div>
        {status === 'over' && <div className="badge text-bg-danger mt-1">Over-allocated</div>}
      </div>
      <div className="col-sm-7">
        <ul className="list-unstyled mb-0 legend">
          {GROUPS.map((g) => (
            <li
              key={g.key}
              className={`d-flex align-items-center gap-2${active === g.key ? ' is-active' : ''}`}
              onMouseEnter={() => setActive(g.key)}
              onMouseLeave={() => setActive(null)}
            >
              <span className="swatch" style={{ background: g.color }} />
              <span className="flex-grow-1">{g.label}</span>
              <span className="text-nowrap">
                {fmtHours(hours[g.key])} h · {fmtPct(hours[g.key] / plan.hoursPerYear)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
