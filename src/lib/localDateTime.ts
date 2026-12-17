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

/** 지금 한국 날짜의 연도 */
function currentSeoulYear(now: Date): number {
  return Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', year: 'numeric' }).format(now))
}

/**
 * `2026-12-04` → `12월 4일 (금)`. 올해(한국 날짜 기준)가 아니면 연도를 붙여 `2027년 1월 8일 (금)`.
 * 형식이 맞지 않으면 받은 값을 그대로 돌려줍니다.
 */
export function formatLocalDate(value: string, now: Date = new Date()): string {
  const parts = parseLocalDate(value)
  if (!parts) return value
  const weekday = WEEKDAYS[new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay()]
  const yearPrefix = parts.year === currentSeoulYear(now) ? '' : `${parts.year}년 `
  return `${yearPrefix}${parts.month}월 ${parts.day}일 (${weekday})`
}

/** `19:00`, `19:00:00` → `19:00`. 형식이 맞지 않으면 받은 값을 그대로 돌려줍니다. */
export function formatLocalTime(value: string): string {
  const match = LOCAL_TIME.exec(value)
  return match ? `${match[1]}:${match[2]}` : value
}
