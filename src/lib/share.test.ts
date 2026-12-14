import { describe, expect, it } from 'vitest'
import { DEFAULT_PLAN, DEFAULT_STATUS } from './calc'
import { decodeShare, encodeShare } from './share'
import { validateInputs } from './validate'
import { yearTiming, excelSerial } from './dates'
import { estimateYtdHours, resolveStatus } from './calc'
import { estimateHolidayHours, holidaysForYear } from './holidays'

describe('share links', () => {
  it('round-trips state', () => {
    const state = { plan: { ...DEFAULT_PLAN, billablePct: 0.75 }, status: { ...DEFAULT_STATUS, ytdTotalHours: 1680 }, tierIdx: 1 }
    expect(decodeShare('#d=' + encodeShare(state))).toEqual(state)
  })
  it('rejects garbage and drops unknown/mistyped keys', () => {
    expect(decodeShare('#d=!!!')).toBeNull()
    expect(decodeShare('')).toBeNull()
    const raw = btoa(JSON.stringify({ plan: { hoursPerWeek: 'x', evil: 1 } })).replace(/=+$/, '')
    const out = decodeShare('#d=' + raw)!
    expect(out.plan.hoursPerWeek).toBe(DEFAULT_PLAN.hoursPerWeek)
    expect('evil' in out.plan).toBe(false)
  })
})

describe('validation', () => {
  it('passes defaults', () => {
    expect(validateInputs(DEFAULT_PLAN, DEFAULT_STATUS)).toEqual({})
  })
  it('flags out-of-range values', () => {
    const e = validateInputs({ ...DEFAULT_PLAN, billablePct: 1.5, hoursPerWeek: 100 }, { ...DEFAULT_STATUS, ytdTotalHours: 9000, plannedPplRemaining: -1 })
    expect(Object.keys(e)).toEqual(expect.arrayContaining(['billablePct', 'hoursPerWeek', 'ytdTotalHours', 'plannedPplRemaining']))
  })
  it('flags PPL + holiday exceeding hours remaining', () => {
    expect(validateInputs(DEFAULT_PLAN, { ...DEFAULT_STATUS, ytdTotalHours: 2000, plannedPplRemaining: 60, plannedHolidayRemaining: 40 }).plannedHolidayRemaining).toMatch(/exceed/)
  })
})

describe('dates', () => {
  it('computes weeks remaining', () => {
    expect(yearTiming('2026-10-22')!.daysRemaining).toBe(71) // includes the as-of day
    expect(yearTiming('2026-12-31')!.weeksRemaining).toBe(1 / 7)
    expect(yearTiming('nonsense')).toBeNull()
  })
  it('converts to Excel serials', () => {
    expect(excelSerial('2026-03-09')).toBe(46090)
  })
})

describe('estimated YTD hours', () => {
  it('prorates the annual hours by the share of the calendar year elapsed', () => {
    expect(estimateYtdHours(40, '2026-10-22')).toBe(1672) // ≈ the real 1,680 h report; 51 whole days (408 h) left, as-of day not yet worked
    expect(estimateYtdHours(40, '2026-12-31')).toBe(2072)
    expect(estimateYtdHours(40, '2026-12-14')).toBe(1976) // 13 whole days (104 h) left, today still to work, not 80
  })
  it('resolveStatus applies the switches', () => {
    const on = resolveStatus(DEFAULT_PLAN, { ...DEFAULT_STATUS, asOfAuto: true, ytdHoursAuto: true }, '2026-10-22')
    expect(on.asOf).toBe('2026-10-22')
    expect(on.ytdTotalHours).toBe(1672)
    const off = resolveStatus(DEFAULT_PLAN, { ...DEFAULT_STATUS, asOfAuto: false, ytdHoursAuto: false, ytdTotalHours: 1500 }, '2026-10-22')
    expect(off.asOf).toBe(DEFAULT_STATUS.asOf)
    expect(off.ytdTotalHours).toBe(1500)
  })
})

describe('holiday calendar', () => {
  it('reproduces the published 2026 list', () => {
    expect(holidaysForYear(2026).map((h) => h.date)).toEqual(['2026-01-01', '2026-05-25', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25'])
  })
  it('shifts weekend holidays to the nearest weekday', () => {
    const d = holidaysForYear(2027).map((h) => h.date)
    expect(d).toContain('2027-07-05') // Sunday July 4
    expect(d).toContain('2027-12-24') // Saturday Dec 25
  })
  it('estimates remaining holiday hours', () => {
    expect(estimateHolidayHours('2026-10-22', true)).toBe(16) // Thanksgiving + Christmas
    expect(estimateHolidayHours('2026-10-22', false)).toBe(24) // + floating
    expect(estimateHolidayHours('2026-11-26', true)).toBe(8) // Thanksgiving itself already passed
    expect(estimateHolidayHours('2026-12-31', false)).toBe(8) // only the unused floating holiday
  })
})

describe('YTD rows entered as hours', () => {
  const base = { ...DEFAULT_STATUS, asOfAuto: true, ytdHoursAuto: true }
  it('converts hours to a share of the estimated YTD total', () => {
    const s = resolveStatus(DEFAULT_PLAN, { ...base, ytdBasis: { ...base.ytdBasis, billable: 'hours' }, ytdHours: { ...base.ytdHours, billable: 1188.792 } }, '2026-10-22')
    expect(s.ytdTotalHours).toBe(1672)
    expect(s.ytdBillablePct).toBeCloseTo(0.711, 9)
  })
  it('keeps typed hours fixed when the estimated total moves, but lets a typed % scale', () => {
    const st = { ...base, ytdBasis: { ...base.ytdBasis, billable: 'hours' as const }, ytdHours: { ...base.ytdHours, billable: 1200 }, ytdPplPct: 0.1 }
    const earlier = resolveStatus(DEFAULT_PLAN, st, '2026-10-16')
    const later = resolveStatus(DEFAULT_PLAN, st, '2026-10-23')
    expect(earlier.ytdBillablePct * earlier.ytdTotalHours).toBeCloseTo(1200, 9)
    expect(later.ytdBillablePct * later.ytdTotalHours).toBeCloseTo(1200, 9)
    expect(later.ytdPplPct * later.ytdTotalHours).toBeGreaterThan(earlier.ytdPplPct * earlier.ytdTotalHours)
  })
  it('does not divide by a zero total', () => {
    const s = resolveStatus(DEFAULT_PLAN, { ...base, ytdHoursAuto: false, ytdTotalHours: 0, ytdBasis: { ...base.ytdBasis, ppl: 'hours' }, ytdHours: { ...base.ytdHours, ppl: 5 } }, '2026-10-22')
    expect(s.ytdPplPct).toBe(0)
  })
  it('sanitizes the per-row records in shared links', () => {
    const raw = btoa(JSON.stringify({ status: { ytdBasis: { billable: 'hours', ppl: 'bogus', admin: 7 }, ytdHours: { billable: 100, ppl: 'x', bd: null } } })).replace(/=+$/, '')
    const out = decodeShare('#d=' + raw)!
    expect(out.status.ytdBasis).toEqual({ billable: 'hours', ppl: 'pct', admin: 'pct', bd: 'pct' })
    expect(out.status.ytdHours).toEqual({ billable: 100, ppl: 0, admin: 0, bd: 0 })
  })
  it('migrates older saves that lack the records (merged over defaults)', () => {
    const merged = { ...DEFAULT_STATUS, ...{ ytdBillablePct: 0.6 } }
    expect(merged.ytdBasis.billable).toBe('pct')
  })
})
