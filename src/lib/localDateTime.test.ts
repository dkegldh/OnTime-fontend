import { describe, expect, it } from 'vitest'
import { formatLocalDate, formatLocalTime } from './localDateTime'

/** 한국 시각 2026-12-17 12:00 */
const NOW = new Date('2026-12-17T03:00:00Z')

describe('formatLocalDate', () => {
  it('올해 날짜는 월·일·요일만 보여준다', () => {
    expect(formatLocalDate('2026-12-04', NOW)).toBe('12월 4일 (금)')
    expect(formatLocalDate('2026-03-01', NOW)).toBe('3월 1일 (일)')
  })

  it('다른 해의 날짜는 연도를 붙인다', () => {
    expect(formatLocalDate('2027-01-08', NOW)).toBe('2027년 1월 8일 (금)')
    expect(formatLocalDate('2025-12-31', NOW)).toBe('2025년 12월 31일 (수)')
  })

  it('올해인지는 한국 날짜로 정한다 (UTC 로는 아직 지난해여도)', () => {
    // UTC 2026-12-31T15:00Z = 한국 2027-01-01 00:00
    const newYearInSeoul = new Date('2026-12-31T15:00:00Z')
    expect(formatLocalDate('2027-01-01', newYearInSeoul)).toBe('1월 1일 (금)')
    expect(formatLocalDate('2026-12-31', newYearInSeoul)).toBe('2026년 12월 31일 (목)')
  })

  it('시간대를 바꾸지 않고 받은 날짜 그대로 쓴다', () => {
    // UTC 로 바꾸면 하루 전으로 밀리는 값
    expect(formatLocalDate('2026-12-01', NOW)).toBe('12월 1일 (화)')
  })

  it('형식이 맞지 않거나 달력에 없는 날짜는 받은 값을 그대로 돌려준다', () => {
    expect(formatLocalDate('2026-02-30', NOW)).toBe('2026-02-30')
    expect(formatLocalDate('2026/12/04', NOW)).toBe('2026/12/04')
    expect(formatLocalDate('', NOW)).toBe('')
  })
})

describe('formatLocalTime', () => {
  it('시와 분만 보여준다', () => {
    expect(formatLocalTime('19:00')).toBe('19:00')
    expect(formatLocalTime('07:30:00')).toBe('07:30')
    expect(formatLocalTime('23:59:59.123')).toBe('23:59')
  })

  it('형식이 맞지 않으면 받은 값을 그대로 돌려준다', () => {
    expect(formatLocalTime('7:30')).toBe('7:30')
    expect(formatLocalTime('저녁')).toBe('저녁')
  })
})
