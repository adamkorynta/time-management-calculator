import { describe, expect, it } from 'vitest'
import { allocationStatus, burnUpVariance, computeBurnUp, computePlan, computeRemaining, computeWeeklyTargets, computeWhatIfCurve, DEFAULT_PLAN, DEFAULT_STATUS, paceStatus } from './calc'

// Expected values are the cached results saved in the original workbook.
describe('computePlan (workbook defaults)', () => {
  const r = computePlan(DEFAULT_PLAN)
  const row = (k: string) => r.rows.find((x) => x.key === k)!

  it('matches annual hours and totals', () => {
    expect(r.hoursPerYear).toBe(2080)
    expect(r.total.hoursPerYear).toBeCloseTo(2080, 6)
    expect(r.total.hoursPerWeek).toBeCloseTo(40, 9)
    expect(r.total.pct).toBeCloseTo(1, 12)
  })

  it('matches individual rows', () => {
    expect(row('holiday').hoursPerWeek).toBeCloseTo(1.0769230769230769, 12)
    expect(row('ppl').pct).toBeCloseTo(0.10576923076923077, 12)
    expect(row('meetings').hoursPerYear).toBe(52)
    expect(row('meetings').pct).toBeCloseTo(0.025, 12)
    expect(row('billable').hoursPerYear).toBe(1664)
    expect(row('profdev').hoursPerWeek).toBeCloseTo(1.2, 12)
    expect(row('practice').hoursPerYear).toBeCloseTo(20.8, 12)
  })
})

describe('computeRemaining (workbook defaults)', () => {
  const r = computeRemaining(DEFAULT_PLAN, DEFAULT_STATUS)

  it('matches YTD derived values', () => {
    expect(r.ytdBillableHours).toBeCloseTo(181.08, 9)
    expect(r.ytdNonBillableHours).toBeCloseTo(178.92, 9)
    expect(r.hoursRemaining).toBe(1720)
    expect(r.originalBillableHours).toBe(1664)
  })

  it('matches revised targets', () => {
    // Deliberately differs from the workbook's B36 (0.926825, workable hours only): the % applies to all remaining hours.
    const pct = (1664 - 181.08) / 1720
    expect(r.revisedBillablePct).toBeCloseTo(pct, 9)
    expect(r.revisedBillableHoursPerWeek).toBeCloseTo(pct * 40, 9)
    expect(r.revisedNonBillablePct).toBeCloseTo(1 - pct, 9)
    expect(r.revisedNonBillableHoursPerWeek).toBeCloseTo((1 - pct) * 40, 9)
  })

  it('matches adjusted what-if column', () => {
    expect(r.adjustedBillableHoursPerWeek).toBeCloseTo(32, 9)
    expect(r.adjustedNonBillableHoursPerWeek).toBeCloseTo(8, 9)
    // Deliberately differs from the workbook's D36 (0.70244, workable hours only): what-if applies to all remaining hours.
    expect(r.yearEndBillablePct).toBeCloseTo((181.08 + 0.8 * 1720) / 2080, 12)
  })
})

describe('edge cases', () => {
  it('returns null revised target when no hours remain', () => {
    const r = computeRemaining(DEFAULT_PLAN, { ...DEFAULT_STATUS, ytdTotalHours: 2080 })
    expect(r.revisedBillablePct).toBeNull()
    expect(r.revisedBillableHoursPerWeek).toBeNull()
  })
  it('handles zero schedule without NaN', () => {
    const p = computePlan({ ...DEFAULT_PLAN, hoursPerWeek: 0 })
    expect(Number.isFinite(p.total.pct)).toBe(true)
  })
})

describe('allocationStatus', () => {
  const at = (extraPct: number) => allocationStatus(computePlan({ ...DEFAULT_PLAN, billablePct: 0.8 + 0.0023 + extraPct }))
  it('treats small gaps as balanced', () => {
    expect(at(0.0006)).toBe('balanced') // ~100.06%
    expect(at(-0.004)).toBe('balanced')
  })
  it('flags real gaps', () => {
    expect(at(0.02)).toBe('over')
    expect(at(-0.05)).toBe('under')
  })
})

describe('computeWeeklyTargets', () => {
  // 75% of 40 h × 52 = 1560 billable h; workable = 2080 − 220 PPL − 56 holidays = 1804 h.
  const plan = { ...DEFAULT_PLAN, billablePct: 0.75, pplHoursPerYear: 220 }

  it('spreads the same billable hours over the weeks worked (PPL and holidays excluded)', () => {
    const w = computeWeeklyTargets(plan)
    expect(w.fullYearPct).toBeCloseTo(1560 / 1804, 12)
    expect(w.fullYearHoursPerWeek).toBeCloseTo((1560 / 1804) * 40, 9)
    expect(w.averageHoursPerWeek).toBeCloseTo(30, 12)
  })
})

describe('pace and achievability', () => {
  it('flags behind pace and an infeasible target', () => {
    // User's real YTD: 1,680 h at 71.1% vs 75% goal, 16 holiday hours left.
    const r = computeRemaining({ ...DEFAULT_PLAN, billablePct: 0.75 }, { ...DEFAULT_STATUS, ytdTotalHours: 1680, ytdBillablePct: 0.711, plannedPplRemaining: 0, plannedHolidayRemaining: 16 })
    expect(r.revisedBillablePct).toBeCloseTo((0.75 * 2080 - 0.711 * 1680) / 400, 9) // of all 400 remaining hours
    expect(r.pace).toBe('onPace') // 3.9 points under: within the 5-point band
    expect(r.paceDeltaHours).toBeCloseTo(-65.52, 6)
    expect(r.targetStatus).toBe('achievable')
    expect(r.ytdNonBillablePct).toBeCloseTo(0.289, 9)
  })
  it('reports not achievable when revised % exceeds 100%', () => {
    const r = computeRemaining({ ...DEFAULT_PLAN, billablePct: 0.8 }, { ...DEFAULT_STATUS, ytdTotalHours: 1680, ytdBillablePct: 0.711, plannedPplRemaining: 0, plannedHolidayRemaining: 16 })
    expect(r.targetStatus).toBe('impossible')
    expect(r.shortfallHours).toBeCloseTo(0.8 * 2080 - 0.711 * 1680 - 400, 6)
    expect(r.maxYearEndBillablePct).toBeCloseTo((0.711 * 1680 + 400) / 2080, 9)
  })
  it('reports met when already ahead of target hours', () => {
    const r = computeRemaining(DEFAULT_PLAN, { ...DEFAULT_STATUS, ytdTotalHours: 2000, ytdBillablePct: 0.9 })
    expect(r.targetStatus).toBe('met')
    expect(r.pace).toBe('ahead')
  })
  it('flags leave conflict when billable hours needed exceed hours left after planned leave', () => {
    // 400 h remain, 150 h of leave planned, so 250 workable hours; 300 billable hours still needed.
    const base = { ...DEFAULT_STATUS, ytdTotalHours: 1680, ytdBillablePct: 0.711, plannedPplRemaining: 0, plannedHolidayRemaining: 150 }
    const plan = { ...DEFAULT_PLAN, billablePct: 0.75 }
    const conflict = computeRemaining(plan, base)
    expect(conflict.leaveConflict).toBe(true)
    expect(conflict.revisedNonBillablePct! - 150 / 400).toBeLessThan(0)
    expect(computeRemaining(plan, { ...base, plannedHolidayRemaining: 16 }).leaveConflict).toBe(false)
  })
})

describe('paceStatus bands', () => {
  it('uses ±5 / −10 point bands', () => {
    expect(paceStatus(0.06)).toBe('ahead')
    expect(paceStatus(0.05)).toBe('onPace')
    expect(paceStatus(-0.05)).toBe('onPace')
    expect(paceStatus(-0.051)).toBe('atRisk')
    expect(paceStatus(-0.1)).toBe('atRisk')
    expect(paceStatus(-0.101)).toBe('behind')
  })
})

describe('PPL remaining note', () => {
  it('derives unused PPL from accrual and YTD PPL %', () => {
    const r = computeRemaining({ ...DEFAULT_PLAN, pplHoursPerYear: 220 }, { ...DEFAULT_STATUS, ytdTotalHours: 1680, ytdPplPct: 0.08 })
    expect(r.pplUsedYtdHours).toBeCloseTo(134.4, 9)
    expect(r.pplUnusedHours).toBeCloseTo(85.6, 9)
  })
  it('goes negative when more PPL was used than accrued', () => {
    const r = computeRemaining({ ...DEFAULT_PLAN, pplHoursPerYear: 100 }, { ...DEFAULT_STATUS, ytdTotalHours: 1000, ytdPplPct: 0.2 })
    expect(r.pplUnusedHours).toBeCloseTo(-100, 9)
  })
})

describe('what-if ignores planned PPL/holidays but warns when it conflicts', () => {
  const plan = { ...DEFAULT_PLAN, billablePct: 0.75 }
  const status = { ...DEFAULT_STATUS, ytdTotalHours: 1680, ytdBillablePct: 0.711, plannedPplRemaining: 80, plannedHolidayRemaining: 16 }

  it('applies the what-if % to all remaining hours', () => {
    const r = computeRemaining(plan, { ...status, adjustedBillablePct: 1 })
    expect(r.yearEndBillablePct).toBeCloseTo((0.711 * 1680 + 400) / 2080, 12) // 100% of all 400 h, not just the 304 workable
  })
  it('flags the hours of planned time off a high what-if would consume', () => {
    const r = computeRemaining(plan, { ...status, adjustedBillablePct: 0.9 })
    expect(r.whatIfLeaveConflictHours).toBeCloseTo(0.9 * 400 - 304, 9) // 56 h
    expect(r.whatIfMaxPctKeepingLeave).toBeCloseTo(0.76, 12)
  })
  it('does not warn within the leave-respecting limit', () => {
    expect(computeRemaining(plan, { ...status, adjustedBillablePct: 0.76 }).whatIfLeaveConflictHours).toBeCloseTo(0, 9)
    expect(computeRemaining(plan, { ...status, adjustedBillablePct: 0.5 }).whatIfLeaveConflictHours).toBe(0)
  })
})

describe('computeWhatIfCurve', () => {
  it('reaches the original % when the what-if equals the revised %', () => {
    const r = computeRemaining(DEFAULT_PLAN, DEFAULT_STATUS)
    const at = computeRemaining(DEFAULT_PLAN, { ...DEFAULT_STATUS, adjustedBillablePct: r.revisedBillablePct! })
    expect(at.yearEndBillablePct).toBeCloseTo(DEFAULT_PLAN.billablePct, 9)
  })

  it('is monotonic in the adjusted % and flips keepsLeave at the leave-respecting limit', () => {
    const curve = computeWhatIfCurve(DEFAULT_PLAN, DEFAULT_STATUS)
    expect(curve).toHaveLength(51)
    const ends = curve.map((p) => p.yearEndPct!)
    expect(ends.every((v, i) => i === 0 || v > ends[i - 1])).toBe(true)
    const max = computeRemaining(DEFAULT_PLAN, DEFAULT_STATUS).whatIfMaxPctKeepingLeave!
    expect(curve.find((p) => p.adjustedPct > max + 1e-9)!.keepsLeave).toBe(false)
    expect(curve.find((p) => p.adjustedPct < max - 1e-9)!.keepsLeave).toBe(true)
  })
})

describe('computeBurnUp', () => {
  const r = computeRemaining(DEFAULT_PLAN, DEFAULT_STATUS)

  it('projects the required pace to land on the original annual target', () => {
    const points = computeBurnUp(DEFAULT_PLAN, DEFAULT_STATUS, r)
    const last = points[points.length - 1]
    expect(last.requiredPace).toBeCloseTo(r.originalBillableHours, 6)
    expect(last.originalPace).toBeCloseTo(r.ytdBillableHours + DEFAULT_PLAN.billablePct * r.hoursRemaining, 6)
  })

  it('projects the what-if pace at the adjusted % over the remaining hours', () => {
    const points = computeBurnUp(DEFAULT_PLAN, DEFAULT_STATUS, r)
    const last = points[points.length - 1]
    expect(last.whatIfPace).toBeCloseTo(r.ytdBillableHours + DEFAULT_STATUS.adjustedBillablePct * r.hoursRemaining, 6)
  })

  it('joins actual and projected lines at the as-of week', () => {
    const points = computeBurnUp(DEFAULT_PLAN, DEFAULT_STATUS, r)
    const now = points.find((p) => p.actual !== undefined && p.requiredPace !== undefined)!
    expect(now.actual).toBeCloseTo(r.ytdBillableHours, 6)
    expect(now.requiredPace).toBeCloseTo(r.ytdBillableHours, 6)
  })

  it('is empty for an invalid as-of date', () => {
    expect(computeBurnUp(DEFAULT_PLAN, { ...DEFAULT_STATUS, asOf: 'not-a-date' }, r)).toEqual([])
  })

  it('never projects a revised pace that lands on target when it is not achievable', () => {
    const plan = { ...DEFAULT_PLAN, billablePct: 0.8 }
    const status = { ...DEFAULT_STATUS, ytdTotalHours: 1680, ytdBillablePct: 0.711, plannedPplRemaining: 0, plannedHolidayRemaining: 16 }
    const impossible = computeRemaining(plan, status)
    const points = computeBurnUp(plan, status, impossible)
    expect(points.every((p) => p.requiredPace === undefined)).toBe(true)
    expect(points[points.length - 1].maxPace).toBeCloseTo(impossible.ytdBillableHours + impossible.hoursRemaining, 6)
  })

  it('measures variance from a straight line to the target, so the revised pace ends on zero', () => {
    const points = computeBurnUp(DEFAULT_PLAN, DEFAULT_STATUS, r)
    const annual = DEFAULT_STATUS.ytdTotalHours + r.hoursRemaining
    const variance = burnUpVariance(points, r.originalBillableHours, annual)
    const last = variance[variance.length - 1]
    expect(last.requiredPace).toBeCloseTo(0, 6)
    expect(last.originalPace).toBeCloseTo((points[points.length - 1].originalPace! - r.originalBillableHours) / annual, 6)
    expect(variance[0].actual).toBeCloseTo(0, 6)
  })
})
