/**
 * 서버의 `LocalDate`(YYYY-MM-DD)·`LocalTime`(HH:mm[:ss]) 값 표시.
 * 정기 모임의 시작일과 만나는 시각은 이미 한국 시각(KST) 값이라 시간대를 바꾸지 않고 그대로 읽습니다.
 */

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const

const LOCAL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const LOCAL_TIME = /^(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/

interface LocalDateParts {
  year: number
  month: number
  day: number
}

function parseLocalDate(value: string): LocalDateParts | null {
  const match = LOCAL_DATE.exec(value)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  // 달력에 없는 날짜(2월 30일 등)는 거릅니다. UTC 로 계산해 기기 시간대의 영향을 받지 않습니다.
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null
  return { year, month, day }
}

/** 지금 한국 날짜 */
function seoulToday(now: Date): LocalDateParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now)
  const read = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value)
  return { year: read('year'), month: read('month'), day: read('day') }
}

/** 지금 한국 날짜(`YYYY-MM-DD`). 날짜 입력의 힌트로만 쓰고, 지난 약속인지는 서버가 판정합니다. */
export function seoulTodayString(now: Date = new Date()): string {
  const { year, month, day } = seoulToday(now)
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** 달력에 있는 `YYYY-MM-DD` 인지 */
export function isLocalDate(value: string): boolean {
  return parseLocalDate(value) !== null
}

const DAY_MS = 24 * 60 * 60 * 1000

function toUtcDay({ year, month, day }: LocalDateParts): number {
  return Date.UTC(year, month - 1, day) / DAY_MS
}

/**
 * `2026-12-04` → `12월 4일 (금)`. 올해(한국 날짜 기준)가 아니면 연도를 붙여 `2027년 1월 8일 (금)`.
 * 형식이 맞지 않으면 받은 값을 그대로 돌려줍니다.
 */
export function formatLocalDate(value: string, now: Date = new Date()): string {
  const parts = parseLocalDate(value)
  if (!parts) return value
  const weekday = WEEKDAYS[new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay()]
  const yearPrefix = parts.year === seoulToday(now).year ? '' : `${parts.year}년 `
  return `${yearPrefix}${parts.month}월 ${parts.day}일 (${weekday})`
}

/** `19:00`, `19:00:00` → `19:00`. 형식이 맞지 않으면 받은 값을 그대로 돌려줍니다. */
export function formatLocalTime(value: string): string {
  const match = LOCAL_TIME.exec(value)
  return match ? `${match[1]}:${match[2]}` : value
}

/** 상대 날짜 힌트를 붙이는 가장 먼 날(오늘부터 6일 뒤까지) */
const RELATIVE_DAY_LIMIT = 6

/**
 * 한국 날짜 기준 상대 날짜 힌트: 오늘, 내일, `N일 뒤`(6일 뒤까지). 지났거나 더 먼 날, 형식이 맞지 않는 값은 null.
 * 기기 시계로 계산한 표시 힌트일 뿐이고, 회차의 상태(지각·결석 등)는 서버 응답으로만 보여줍니다.
 */
export function formatRelativeDay(value: string, now: Date = new Date()): string | null {
  const parts = parseLocalDate(value)
  if (!parts) return null
  const diff = toUtcDay(parts) - toUtcDay(seoulToday(now))
  if (diff < 0 || diff > RELATIVE_DAY_LIMIT) return null
  if (diff === 0) return '오늘'
  if (diff === 1) return '내일'
  return `${diff}일 뒤`
}

const DAY_MINUTES = 24 * 60

/**
 * 시각에 분을 더합니다: `19:00` + 5 → `19:05`, 자정을 넘으면 `다음 날 00:30`(하루 안의 분만 다룸).
 * 형식이 맞지 않으면 null.
 */
export function formatTimeAfter(value: string, minutes: number): string | null {
  const match = LOCAL_TIME.exec(value)
  if (!match) return null
  const total = Number(match[1]) * 60 + Number(match[2]) + minutes
  const inDay = total % DAY_MINUTES
  const time = `${String(Math.floor(inDay / 60)).padStart(2, '0')}:${String(inDay % 60).padStart(2, '0')}`
  return total >= DAY_MINUTES ? `다음 날 ${time}` : time
}

export const weekdayLabel = { MON: '월', TUE: '화', WED: '수', THU: '목', FRI: '금', SAT: '토', SUN: '일' } as const

export type Weekday = keyof typeof weekdayLabel

export const WEEKDAYS_FROM_MONDAY: readonly Weekday[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']

const fromUtcDay = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10)

/** 날짜에 일수를 더합니다: `2026-12-31` + 1 → `2027-01-01`. 형식이 맞지 않으면 받은 값을 그대로 돌려줍니다. */
export function addDays(value: string, days: number): string {
  const parts = parseLocalDate(value)
  return parts ? fromUtcDay(toUtcDay(parts) + days) : value
}

/** 시작일부터 종료일까지(둘 다 포함) 고른 요일의 날짜. 형식이 맞지 않으면 빈 목록 */
export function listWeekdayDates(startDate: string, endDate: string, days: readonly Weekday[]): string[] {
  const [start, end] = [parseLocalDate(startDate), parseLocalDate(endDate)]
  if (!start || !end) return []
  const dates: string[] = []
  for (let day = toUtcDay(start); day <= toUtcDay(end); day++) {
    // 1970-01-01 은 목요일(월요일부터 셌을 때 3)입니다.
    if (days.includes(WEEKDAYS_FROM_MONDAY[(day + 3) % 7])) dates.push(fromUtcDay(day))
  }
  return dates
}

/** 정기 모임 요일: `['MON', 'WED']` → `매주 월·수`, 일주일 내내면 `매일` */
export function formatWeekdays(days: readonly Weekday[]): string {
  if (days.length === 7) return '매일'
  return `매주 ${days.map((day) => weekdayLabel[day]).join('·')}`
}

const seoulDateTime = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function toSeoulDateTime(instant: Date): { localDate: string; time: string } {
  const parts = seoulDateTime.formatToParts(instant)
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? ''
  return { localDate: `${read('year')}-${read('month')}-${read('day')}`, time: `${read('hour')}:${read('minute')}` }
}

/**
 * 서버 시각(UTC ISO-8601)을 한국 날짜와 시각으로: `2026-12-30T10:00:00Z` → `12월 30일 (수)`, `19:00`.
 * 시각만 다른 서체로 쓰려고 나눠서 돌려줍니다. 초는 버리고, 형식이 맞지 않으면 null.
 */
export function formatDateTime(value: string, now: Date = new Date()): { date: string; time: string } | null {
  const instant = new Date(value)
  if (Number.isNaN(instant.getTime())) return null
  const { localDate, time } = toSeoulDateTime(instant)
  return { date: formatLocalDate(localDate, now), time }
}

/** 서버 시각(UTC ISO-8601)의 상대 날짜 힌트(한국 날짜 기준). 규칙은 `formatRelativeDay` 와 같습니다. */
export function formatRelativeInstant(value: string, now: Date = new Date()): string | null {
  const instant = new Date(value)
  return Number.isNaN(instant.getTime()) ? null : formatRelativeDay(toSeoulDateTime(instant).localDate, now)
}
