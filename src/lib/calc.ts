/**
 * Pure calculation model reverse-engineered from
 * docs/reference/TimeManagementCalculator_RemainingTime_EnvBranch.xlsx (Sheet1).
 * Cell references in comments point at the original workbook.
 */

import { estimateHolidayHours } from './holidays'
import { todayISO, yearTiming } from './dates'

export const WEEKS_PER_YEAR = 52
/** D3: =(7*8)/G3 — 7 holidays of 8 hours, fixed. */
export const HOLIDAY_HOURS_PER_YEAR = 7 * 8

/** Which column the user last typed into; that value is kept when the schedule changes. */
export type OverheadBasis = 'week' | 'year' | 'pct'

/**
 * A user-editable non-billable category. The user can enter hours/week, hours/year or % and the other
 * two columns are derived. Workbook rows B5 (meetings, hours/week) and D7:D9 (percentages) map to this.
 */
export interface OverheadRow {
  id: string
  label: string
  basis: OverheadBasis
  /** hours/week, hours/year, or a 0–1 share, depending on basis */
  value: number
}

export interface PlanInputs {
  hoursPerWeek: number // G2
  pplHoursPerYear: number // G4
  billablePct: number // D6 (0–1)
  overhead: OverheadRow[] // B5, D7:D9 plus user rows
}

/** Resolve an overhead row to hours/year for a given annual schedule. */
export function overheadHoursPerYear(r: OverheadRow, annualHours: number): number {
  if (r.basis === 'week') return r.value * WEEKS_PER_YEAR
  if (r.basis === 'pct') return r.value * annualHours
  return r.value
}

/** New hours/year → the row value to store for a given basis. */
export function overheadValueFromYear(basis: OverheadBasis, hoursPerYear: number, annualHours: number): number {
  if (basis === 'week') return hoursPerYear / WEEKS_PER_YEAR
  if (basis === 'pct') return annualHours > 0 ? hoursPerYear / annualHours : 0
  return hoursPerYear
}

/** Rows of the year-to-date table whose share of YTD hours the user can enter as hours or %. */
export type YtdKey = 'billable' | 'ppl' | 'admin' | 'bd'
export const YTD_KEYS: readonly YtdKey[] = ['billable', 'ppl', 'admin', 'bd']
export type YtdBasis = 'hours' | 'pct'

export interface StatusInputs {
  asOf: string // B19 (ISO date); ignored while asOfAuto is on
  /** Use today's date as the as-of date (new; the workbook date was typed by hand). */
  asOfAuto: boolean
  /** Estimate YTD total hours as the elapsed share of the year × annual hours instead of typing it in. */
  ytdHoursAuto: boolean
  /** Estimate holiday hours remaining from GEI's holiday calendar and the as-of date. */
  holidayAuto: boolean
  /** Floating holiday already taken this year (only matters while holidayAuto is on). */
  floatingUsed: boolean
  ytdTotalHours: number // B27
  ytdBillablePct: number // B25 (0–1)
  ytdPplPct: number // B20 (informational)
  ytdAdminPct: number // B21 (informational)
  ytdBdPct: number // B22 (informational)
  plannedPplRemaining: number // B33
  plannedHolidayRemaining: number // B34
  adjustedBillablePct: number // C36 (what-if, 0–1)
  /**
   * Which column the user last typed for each YTD row. The *Pct fields above are used for 'pct' rows;
   * rows entered as hours keep that value in ytdHours and are converted at the current YTD total, so
   * an estimated YTD total changing doesn't silently change hours the user typed.
   */
  ytdBasis: Record<YtdKey, YtdBasis>
  ytdHours: Record<YtdKey, number>
}

export type AllocationGroup = 'fixed' | 'billable' | 'overhead' | 'flex'

export interface AllocationRow {
  key: string
  group: AllocationGroup
  label: string
  hoursPerWeek: number
  hoursPerYear: number
  pct: number
}

export interface PlanResult {
  hoursPerYear: number // G3
  /** Ends with the 'flex' row, so the total always equals the annual schedule. */
  rows: AllocationRow[]
  total: { hoursPerWeek: number; hoursPerYear: number; pct: number }
  /** Hours left for the flexible overhead row (+ = room to allocate, − = over-allocated). */
  unallocatedHours: number
}

/** Allocations within ±0.5% of the annual schedule count as balanced (exact 100% is impractical to hit). */
export const ALLOCATION_TOLERANCE = 0.005

export type AllocationStatus = 'balanced' | 'over' | 'under'

export function allocationStatus(plan: PlanResult): AllocationStatus {
  if (plan.hoursPerYear <= 0) return 'balanced'
  const gap = plan.unallocatedHours / plan.hoursPerYear
  return Math.abs(gap) <= ALLOCATION_TOLERANCE ? 'balanced' : gap < 0 ? 'over' : 'under'
}

/** Divide, returning null instead of Infinity/NaN. */
const div = (a: number, b: number): number | null => (b === 0 || !Number.isFinite(a / b) ? null : a / b)

export function computePlan(p: PlanInputs): PlanResult {
  const g3 = p.hoursPerWeek * WEEKS_PER_YEAR
  const fromYear = (key: string, group: AllocationGroup, label: string, hoursPerYear: number): AllocationRow => ({
    key,
    group,
    label,
    hoursPerWeek: hoursPerYear / WEEKS_PER_YEAR,
    hoursPerYear,
    pct: div(hoursPerYear, g3) ?? 0,
  })

  const entered: AllocationRow[] = [
    fromYear('holiday', 'fixed', 'Holiday (7 days/year)', HOLIDAY_HOURS_PER_YEAR),
    fromYear('ppl', 'fixed', 'PPL', p.pplHoursPerYear),
    fromYear('billable', 'billable', 'Project Billable', p.billablePct * g3),
    ...p.overhead.map((r) => fromYear(r.id, 'overhead', r.label, overheadHoursPerYear(r, g3))),
  ]
  // Flexible overhead absorbs whatever the schedule has left, so the user never has to balance to 100% by hand.
  const unallocatedHours = g3 - entered.reduce((t, r) => t + r.hoursPerYear, 0)
  const rows: AllocationRow[] = [...entered, fromYear('flex', 'flex', 'Flexible overhead', unallocatedHours)]
  const total = rows.reduce(
    (t, r) => ({
      hoursPerWeek: t.hoursPerWeek + r.hoursPerWeek,
      hoursPerYear: t.hoursPerYear + r.hoursPerYear,
      pct: t.pct + r.pct,
    }),
    { hoursPerWeek: 0, hoursPerYear: 0, pct: 0 },
  )
  return { hoursPerYear: g3, rows, total, unallocatedHours }
}

export type PaceStatus = 'ahead' | 'onPace' | 'atRisk' | 'behind'
export type TargetStatus = 'achievable' | 'met' | 'impossible'

/**
 * Pace bands, in percentage points of YTD billable % vs. the original target:
 * within 5 points either way is fine; 5–10 points under is at risk; more than 10 under is behind.
 */
export const PACE_OK_POINTS = 0.05
export const PACE_BEHIND_POINTS = 0.1

export function paceStatus(deltaPct: number): PaceStatus {
  const d = Math.round(deltaPct * 1e9) / 1e9 // absorb float noise at the band edges
  if (d > PACE_OK_POINTS) return 'ahead'
  if (d >= -PACE_OK_POINTS) return 'onPace'
  if (d >= -PACE_BEHIND_POINTS) return 'atRisk'
  return 'behind'
}

export interface RemainingResult {
  ytdBillableHours: number // B26
  ytdNonBillableHours: number // B24
  /** B23, now derived: 100% − YTD billable % */
  ytdNonBillablePct: number
  hoursRemaining: number // B30
  originalBillablePct: number // B31
  originalBillableHours: number // B32
  /** Hours left to work after planned PPL and holidays: B30-B33-B34 */
  workableHoursRemaining: number
  /** Billable hours still needed to hit the original target: B32-B26 */
  billableHoursStillNeeded: number
  /** B36, changed: billable hours still needed ÷ ALL hours remaining (planned PPL/holidays not carved out). */
  revisedBillablePct: number | null
  revisedBillableHoursPerWeek: number | null // B37
  revisedNonBillablePct: number | null // B38
  revisedNonBillableHoursPerWeek: number | null // B39
  /**
   * True when the billable hours still needed exceed the hours left after planned PPL and holidays, so
   * "other non-billable" would have to go negative. Not achievable once that leave is taken.
   */
  leaveConflict: boolean
  adjustedBillableHoursPerWeek: number // C37
  adjustedNonBillablePct: number // C38
  adjustedNonBillableHoursPerWeek: number // C39
  /**
   * D36, changed: full-year billable % if you bill the what-if % of ALL remaining hours (planned PPL and
   * holidays are not carved out first; the workbook applied it to the workable hours only).
   */
  yearEndBillablePct: number | null
  /** Hours the what-if asks you to bill beyond the workable hours, i.e. planned PPL/holiday you would have to give up. */
  whatIfLeaveConflictHours: number
  /** Highest what-if % that still leaves your planned PPL and holidays untouched (workable ÷ hours remaining). */
  whatIfMaxPctKeepingLeave: number | null
  /** Calendar weeks left in the as-of year (null when the date is invalid). */
  weeksRemaining: number | null
  pace: PaceStatus
  /** YTD billable % minus the original target % (percentage points as a 0–1 fraction). */
  paceDeltaPct: number
  /** YTD billable hours minus (target % × YTD total hours). */
  paceDeltaHours: number
  targetStatus: TargetStatus
  /** Billable hours short of the target even at 100% billable for all remaining hours (0 if achievable). */
  shortfallHours: number
  /** Best possible year-end billable % (100% billable for all remaining hours). */
  maxYearEndBillablePct: number | null
  /** Sum of the informational YTD PPL + Admin + BD percentages (compare with YTD non-billable total). */
  ytdBreakdownPct: number
  /** PPL hours used YTD: YTD PPL % × YTD total hours (informational). */
  pplUsedYtdHours: number
  /** Annual PPL accrual minus PPL used YTD; negative means more used than accrued. Excludes carryover. */
  pplUnusedHours: number
}

/**
 * Estimated YTD hours: the annual hours (hours/week × 52) minus the calendar share of the year still to come,
 * rounded to whole working days.
 * Calendar-based rather than weekday-based, so the hours left in the year don't depend on which days
 * someone works (weekends included) and always add up to the annual total used elsewhere.
 */
export function estimateYtdHours(hoursPerWeek: number, asOf: string): number | null {
  const timing = yearTiming(asOf)
  if (timing === null) return null
  // Round what's left to whole working days (hours/week ÷ 5, i.e. 8 h on a 40 h schedule).
  const annual = hoursPerWeek * WEEKS_PER_YEAR
  const hoursPerDay = hoursPerWeek / 5
  const remaining = hoursPerDay > 0 ? Math.round(((1 - timing.fractionElapsed) * annual) / hoursPerDay) * hoursPerDay : 0
  return Math.max(0, annual - remaining)
}

/** Apply the "use today" and "estimate YTD hours" switches to produce the values the calculation uses. */
export function resolveStatus(p: PlanInputs, s: StatusInputs, today: string = todayISO()): StatusInputs {
  const asOf = s.asOfAuto ? today : s.asOf
  const estimate = s.ytdHoursAuto ? estimateYtdHours(p.hoursPerWeek, asOf) : null
  const total = estimate ?? s.ytdTotalHours
  const pct = (k: YtdKey, stored: number) => (s.ytdBasis[k] === 'hours' ? (total > 0 ? s.ytdHours[k] / total : 0) : stored)
  return {
    ...s,
    asOf,
    ytdTotalHours: total,
    ytdBillablePct: pct('billable', s.ytdBillablePct),
    ytdPplPct: pct('ppl', s.ytdPplPct),
    ytdAdminPct: pct('admin', s.ytdAdminPct),
    ytdBdPct: pct('bd', s.ytdBdPct),
    plannedHolidayRemaining: s.holidayAuto ? estimateHolidayHours(asOf, s.floatingUsed) : s.plannedHolidayRemaining,
  }
}

export function computeRemaining(p: PlanInputs, s: StatusInputs): RemainingResult {
  const g3 = p.hoursPerWeek * WEEKS_PER_YEAR
  const ytdBillableHours = s.ytdBillablePct * s.ytdTotalHours
  const hoursRemaining = g3 - s.ytdTotalHours
  const originalBillableHours = p.billablePct * g3
  const workable = hoursRemaining - s.plannedPplRemaining - s.plannedHolidayRemaining
  const billableHoursStillNeeded = originalBillableHours - ytdBillableHours

  // B36, changed: as a share of ALL remaining hours (billable % is of total hours; planned PPL/holidays are not removed first).
  const revised = hoursRemaining > 0 ? div(billableHoursStillNeeded, hoursRemaining) : null
  const perWeek = (v: number | null) => (v === null ? null : v * p.hoursPerWeek)
  const nonBillable = revised === null ? null : 1 - revised
  const timing = yearTiming(s.asOf)
  const paceDeltaPct = s.ytdBillablePct - p.billablePct
  const targetStatus: TargetStatus =
    billableHoursStillNeeded <= 0 ? 'met' : revised === null || revised > 1 ? 'impossible' : 'achievable'

  return {
    ytdBillableHours,
    ytdNonBillableHours: s.ytdTotalHours - ytdBillableHours,
    ytdNonBillablePct: 1 - s.ytdBillablePct,
    hoursRemaining,
    originalBillablePct: p.billablePct,
    originalBillableHours,
    workableHoursRemaining: workable,
    billableHoursStillNeeded,
    revisedBillablePct: revised,
    revisedBillableHoursPerWeek: perWeek(revised),
    revisedNonBillablePct: nonBillable,
    revisedNonBillableHoursPerWeek: perWeek(nonBillable),
    leaveConflict: billableHoursStillNeeded > 0 && billableHoursStillNeeded > workable,
    adjustedBillableHoursPerWeek: s.adjustedBillablePct * p.hoursPerWeek,
    adjustedNonBillablePct: 1 - s.adjustedBillablePct,
    adjustedNonBillableHoursPerWeek: (1 - s.adjustedBillablePct) * p.hoursPerWeek,
    yearEndBillablePct: div(ytdBillableHours + hoursRemaining * s.adjustedBillablePct, g3),
    whatIfLeaveConflictHours: Math.max(0, hoursRemaining * s.adjustedBillablePct - Math.max(workable, 0)),
    whatIfMaxPctKeepingLeave: hoursRemaining > 0 ? Math.max(workable, 0) / hoursRemaining : null,
    weeksRemaining: timing?.weeksRemaining ?? null,
    pace: paceStatus(paceDeltaPct),
    paceDeltaPct,
    paceDeltaHours: ytdBillableHours - p.billablePct * s.ytdTotalHours,
    targetStatus,
    shortfallHours: targetStatus === 'impossible' ? billableHoursStillNeeded - Math.max(hoursRemaining, 0) : 0,
    maxYearEndBillablePct: div(ytdBillableHours + Math.max(hoursRemaining, 0), g3),
    ytdBreakdownPct: s.ytdPplPct + s.ytdAdminPct + s.ytdBdPct,
    pplUsedYtdHours: s.ytdPplPct * s.ytdTotalHours,
    pplUnusedHours: p.pplHoursPerYear - s.ytdPplPct * s.ytdTotalHours,
  }
}

export interface WhatIfPoint {
  adjustedPct: number
  yearEndPct: number | null
  /** False once the what-if % would push billable hours past the workable hours (into planned leave). */
  keepsLeave: boolean
}

/** What-if curve: year-end billable % for each adjusted billable % from `from` to `to` (0–1). */
export function computeWhatIfCurve(p: PlanInputs, s: StatusInputs, from = 0.5, to = 1, steps = 50): WhatIfPoint[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const adjustedPct = from + ((to - from) * i) / steps
    const r = computeRemaining(p, { ...s, adjustedBillablePct: adjustedPct })
    return { adjustedPct, yearEndPct: r.yearEndBillablePct, keepsLeave: r.whatIfLeaveConflictHours <= 0 }
  })
}

export interface BurnUpPoint {
  /** Weeks elapsed since 1 January. */
  week: number
  /** YTD billable hours (drawn up to the as-of date). */
  actual?: number
  /** Billable hours if the rest of the year is billed at the revised % (lands on the original target). Omitted when not achievable. */
  requiredPace?: number
  /** Billable hours if 100% of the rest of the year is billable: the ceiling. Drawn only when the revised target is not achievable. */
  maxPace?: number
  /** Billable hours if the rest of the year is billed at the original %. */
  originalPace?: number
  /** Billable hours if the rest of the year is billed at the current what-if (adjusted) %. */
  whatIfPace?: number
}

/**
 * Burn-up: cumulative billable hours by week of the year. Actual hours run from 1 January to the as-of date;
 * the projections spread the remaining billable hours evenly over the remaining weeks. Empty when the as-of
 * date is invalid or the year is over.
 */
export function computeBurnUp(p: PlanInputs, s: StatusInputs, r: RemainingResult): BurnUpPoint[] {
  const timing = yearTiming(s.asOf)
  if (timing === null || timing.weeksRemaining <= 0) return []
  const elapsed = timing.weeksElapsed
  const remaining = timing.weeksRemaining
  const ytd = r.ytdBillableHours
  const requiredRemaining = Math.max(r.billableHoursStillNeeded, 0)
  const originalRemaining = p.billablePct * r.hoursRemaining
  const whatIfRemaining = s.adjustedBillablePct * r.hoursRemaining
  // Past 100% billable the revised pace can't be billed, so show the ceiling instead of a pace that lands on target.
  const achievable = r.targetStatus !== 'impossible'

  const weeks = new Set<number>([0, elapsed, elapsed + remaining])
  for (let w = Math.ceil(elapsed); w < elapsed + remaining; w++) weeks.add(w)
  return [...weeks]
    .sort((a, b) => a - b)
    .map((week) => {
      const point: BurnUpPoint = { week }
      if (week <= elapsed) point.actual = elapsed > 0 ? (ytd * week) / elapsed : 0
      if (week >= elapsed) {
        const share = (week - elapsed) / remaining
        if (achievable) point.requiredPace = ytd + requiredRemaining * share
        else point.maxPace = ytd + r.hoursRemaining * share
        point.originalPace = ytd + originalRemaining * share
        point.whatIfPace = ytd + whatIfRemaining * share
      }
      return point
    })
}

/**
 * Burn-up as a share of annual hours above (+) or below (−) a straight line from 0 to the annual target at the
 * end of the year. Each series keeps its own shape, so the gaps between projections are easier to see.
 */
export function burnUpVariance(points: BurnUpPoint[], target: number, annualHours: number): BurnUpPoint[] {
  const end = Math.max(...points.map((p) => p.week))
  const series = ['actual', 'requiredPace', 'maxPace', 'originalPace', 'whatIfPace'] as const
  return points.map((p) => {
    const plan = (target * p.week) / end
    const out: BurnUpPoint = { week: p.week }
    for (const k of series) if (p[k] !== undefined) out[k] = (p[k] - plan) / annualHours
    return out
  })
}

export interface WeeklyTargets {
  /** Billable hours a normal week (no PPL or holidays) must bill to hit the original % for the full year. */
  fullYearHoursPerWeek: number | null
  fullYearPct: number | null
  /** The original % spread evenly over every week, time off included. */
  averageHoursPerWeek: number
}

/**
 * Weekly billable targets with time off excluded. The billable % is a share of all annual hours, so the same
 * billable hours have to come from the weeks you actually work: annual hours minus PPL and holidays.
 */
export function computeWeeklyTargets(p: PlanInputs): WeeklyTargets {
  const g3 = p.hoursPerWeek * WEEKS_PER_YEAR
  const workableYear = g3 - p.pplHoursPerYear - HOLIDAY_HOURS_PER_YEAR
  const fullYearPct = workableYear > 0 ? div(p.billablePct * g3, workableYear) : null

  return {
    fullYearHoursPerWeek: fullYearPct === null ? null : fullYearPct * p.hoursPerWeek,
    fullYearPct,
    averageHoursPerWeek: p.billablePct * p.hoursPerWeek,
  }
}

/** Spreadsheet defaults (the values saved in the workbook). */
/** Workbook rows plus the two administration rows (zero by default so totals match the workbook). */
export const DEFAULT_OVERHEAD: OverheadRow[] = [
  { id: 'meetings', label: 'Company/Office/Group Meetings', basis: 'week', value: 1 },
  { id: 'bd', label: 'Business Development', basis: 'pct', value: 0 },
  { id: 'profdev', label: 'Professional Development/Training', basis: 'pct', value: 0.03 },
  { id: 'practice', label: 'Practice Development/Leadership', basis: 'pct', value: 0.01 },
  { id: 'admin-computer', label: 'Administration - Computer', basis: 'pct', value: 0 },
  { id: 'admin-general', label: 'General Administration', basis: 'pct', value: 0 },
]

export const DEFAULT_PLAN: PlanInputs = {
  hoursPerWeek: 40,
  pplHoursPerYear: 220,
  billablePct: 0.8,
  overhead: DEFAULT_OVERHEAD,
}

export const DEFAULT_STATUS: StatusInputs = {
  asOf: '2026-03-09', // workbook value; only used when asOfAuto is off
  asOfAuto: true,
  ytdHoursAuto: true,
  holidayAuto: true,
  floatingUsed: false,
  ytdTotalHours: 360,
  ytdBillablePct: 0.503,
  ytdPplPct: 0.123,
  ytdAdminPct: 0.178,
  ytdBdPct: 0.127,
  plannedPplRemaining: 80,
  plannedHolidayRemaining: 40,
  adjustedBillablePct: 0.8,
  ytdBasis: { billable: 'pct', ppl: 'pct', admin: 'pct', bd: 'pct' },
  ytdHours: { billable: 0, ppl: 0, admin: 0, bd: 0 },
}
