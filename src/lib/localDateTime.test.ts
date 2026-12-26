import { describe, expect, it } from 'vitest'
import {
  addDays,
  formatDateTime,
  formatLocalDate,
  formatLocalTime,
  formatRelativeDay,
  formatRelativeInstant,
  formatTimeAfter,
  formatWeekdays,
  isLocalDate,
  listWeekdayDates,
  seoulTodayString,
} from './localDateTime'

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

describe('formatRelativeDay', () => {
  it('한국 날짜 기준 오늘·내일·N일 뒤(6일 뒤까지)를 알려준다', () => {
    expect(formatRelativeDay('2026-12-17', NOW)).toBe('오늘')
    expect(formatRelativeDay('2026-12-18', NOW)).toBe('내일')
    expect(formatRelativeDay('2026-12-19', NOW)).toBe('2일 뒤')
    expect(formatRelativeDay('2026-12-23', NOW)).toBe('6일 뒤')
  })

  it('지난 날, 7일 뒤부터, 형식이 맞지 않는 값은 힌트가 없다', () => {
    expect(formatRelativeDay('2026-12-16', NOW)).toBeNull()
    expect(formatRelativeDay('2026-12-24', NOW)).toBeNull()
    expect(formatRelativeDay('2026-02-30', NOW)).toBeNull()
  })

  it('UTC 로는 전날이어도 한국 날짜로 센다', () => {
    // UTC 2026-12-17T15:30Z = 한국 2026-12-18 00:30
    const afterMidnightInSeoul = new Date('2026-12-17T15:30:00Z')
    expect(formatRelativeDay('2026-12-18', afterMidnightInSeoul)).toBe('오늘')
    expect(formatRelativeDay('2026-12-17', afterMidnightInSeoul)).toBeNull()
  })

  it('해가 바뀌어도 날 수를 이어 센다', () => {
    const newYearsEve = new Date('2026-12-31T03:00:00Z')
    expect(formatRelativeDay('2027-01-01', newYearsEve)).toBe('내일')
    expect(formatRelativeDay('2027-01-03', newYearsEve)).toBe('3일 뒤')
  })
})

describe('formatTimeAfter', () => {
  it('분을 더한 시각을 돌려주고, 자정부터는 다음 날로 쓴다', () => {
    expect(formatTimeAfter('19:00', 5)).toBe('19:05')
    expect(formatTimeAfter('19:30', 60)).toBe('20:30')
    expect(formatTimeAfter('23:00', 60)).toBe('다음 날 00:00')
    expect(formatTimeAfter('23:30', 180)).toBe('다음 날 02:30')
    expect(formatTimeAfter('', 5)).toBeNull()
  })
})

describe('날짜 입력 도우미', () => {
  it('오늘은 한국 날짜 기준이다', () => {
    expect(seoulTodayString(new Date('2026-12-31T14:59:59Z'))).toBe('2026-12-31')
    expect(seoulTodayString(new Date('2026-12-31T15:00:00Z'))).toBe('2027-01-01')
  })

  it('달력에 없는 날짜를 거른다', () => {
    expect(isLocalDate('2028-02-29')).toBe(true)
    expect(isLocalDate('2027-02-29')).toBe(false)
    expect(isLocalDate('20261-01-01')).toBe(false)
    expect(isLocalDate('')).toBe(false)
  })
})

describe('formatDateTime', () => {
  it('UTC 시각을 한국 날짜와 시각으로 바꾼다', () => {
    expect(formatDateTime('2026-12-24T03:00:59Z', NOW)).toEqual({ date: '12월 24일 (목)', time: '12:00' })
    // 한국에서는 날짜가 넘어가고, 자정은 24:00 이 아니라 00:00 입니다.
    expect(formatDateTime('2026-12-24T15:00:00Z', NOW)).toEqual({ date: '12월 25일 (금)', time: '00:00' })
    expect(formatDateTime('2026-12-31T15:30:00.123456Z', NOW)).toEqual({ date: '2027년 1월 1일 (금)', time: '00:30' })
    expect(formatDateTime('언젠가', NOW)).toBeNull()
  })
})

describe('formatWeekdays', () => {
  it('요일을 묶어 쓴다', () => {
    expect(formatWeekdays(['MON', 'WED'])).toBe('매주 월·수')
    expect(formatWeekdays(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'])).toBe('매일')
  })
})

describe('formatRelativeInstant', () => {
  it('UTC 시각을 한국 날짜로 바꿔 상대 날짜를 정한다', () => {
    const now = new Date('2026-12-17T03:00:00Z')
    expect(formatRelativeInstant('2026-12-17T14:59:00Z', now)).toBe('오늘')
    expect(formatRelativeInstant('2026-12-17T15:00:00Z', now)).toBe('내일')
    expect(formatRelativeInstant('언젠가', now)).toBeNull()
  })
})

describe('listWeekdayDates', () => {
  it('시작일과 종료일을 포함해 고른 요일의 날짜만 뽑는다', () => {
    expect(listWeekdayDates('2026-12-28', '2027-01-06', ['MON', 'WED'])).toEqual([
      '2026-12-28',
      '2026-12-30',
      '2027-01-04',
      '2027-01-06',
    ])
    expect(listWeekdayDates('2026-12-28', '2026-12-28', ['MON'])).toEqual(['2026-12-28'])
    expect(listWeekdayDates('2026-12-28', '2027-03-27', ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'])).toHaveLength(90)
  })

  it('고른 요일이 없거나 순서·형식이 맞지 않으면 비어 있다', () => {
    expect(listWeekdayDates('2026-12-28', '2026-12-29', ['SUN'])).toEqual([])
    expect(listWeekdayDates('2026-12-29', '2026-12-28', ['MON', 'TUE'])).toEqual([])
    expect(listWeekdayDates('', '2026-12-28', ['MON'])).toEqual([])
  })
})

describe('addDays', () => {
  it('달과 해를 넘기고 윤년을 지킨다', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('', 1)).toBe('')
  })
})
