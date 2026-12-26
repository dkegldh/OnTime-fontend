import type { components } from '../api/generated/schema'
import { addDays, formatLocalDate, isLocalDate, listWeekdayDates, type Weekday } from './localDateTime'
import { isPlaceNameValid } from './placeName'

type CreateMeetingGroupRequest = components['schemas']['CreateMeetingGroupRequest']

/** 백엔드 `POST /api/v1/meeting-groups` 의 범위. 입력 안내용이고 판정은 서버가 합니다. 글자 수는 UTF-16 단위입니다. */
export const GROUP_LIMITS = {
  nameLength: 30,
  graceMinutes: { min: 0, max: 60 },
  absentAfterMinutes: { min: 1, max: 180 },
  arrivalRadiusM: { min: 50, max: 1000 },
  fineAmount: { min: 1, max: 1_000_000 },
  penaltyTextLength: 100,
  /** 정기 모임의 기간(시작일과 종료일 포함) */
  periodDays: 90,
} as const

/** 그룹 생성 화면의 입력값. 숫자 칸은 치는 중인 글자 그대로 둡니다. */
export interface GroupFormValues {
  type: NonNullable<CreateMeetingGroupRequest['type']>
  name: string
  /** 일회성은 약속 날짜, 정기는 기간의 시작일 */
  startDate: string
  /** 정기만 씀 */
  endDate: string
  /** 정기만 씀. 월요일부터 순서대로 */
  daysOfWeek: Weekday[]
  meetingTime: string
  place: Pick<CreateMeetingGroupRequest, 'placeName' | 'latitude' | 'longitude'> | null
  graceMinutes: string
  absentAfterMinutes: string
  arrivalRadiusM: string
  fineType: CreateMeetingGroupRequest['fineType']
  fineAmount: string
  penaltyText: string
}

export type GroupFormErrors = Partial<Record<keyof GroupFormValues, string>>

export const initialGroupForm: GroupFormValues = {
  type: 'ONE_TIME',
  name: '',
  startDate: '',
  endDate: '',
  daysOfWeek: [],
  meetingTime: '',
  place: null,
  graceMinutes: '5',
  absentAfterMinutes: '60',
  arrivalRadiusM: '200',
  fineType: 'MONEY',
  fineAmount: '',
  penaltyText: '',
}

/** 숫자로만 된 글자 → 정수. 비었거나 다른 글자가 있으면 null */
export function parseWholeNumber(value: string): number | null {
  return /^\d+$/.test(value) ? Number(value) : null
}

function readInRange(value: string, { min, max }: { min: number; max: number }): number | null {
  const parsed = parseWholeNumber(value)
  return parsed !== null && parsed >= min && parsed <= max ? parsed : null
}

function textError(value: string, max: number, emptyMessage: string): string | undefined {
  const length = value.trim().length
  if (length === 0) return emptyMessage
  return length > max ? `${max}자까지 쓸 수 있어요. 지금 ${length}자예요.` : undefined
}

/** 정기 모임 종료일의 안내. 쓸 수 있는 날짜면 undefined */
export function endDateError(startDate: string, endDate: string): string | undefined {
  if (!isLocalDate(endDate)) return '종료일을 골라 주세요.'
  if (!isLocalDate(startDate)) return undefined
  // `YYYY-MM-DD` 는 글자 순서가 날짜 순서입니다.
  if (endDate < startDate) return '시작일과 같거나 뒤로 골라 주세요.'
  const last = addDays(startDate, GROUP_LIMITS.periodDays - 1)
  return endDate > last ? `${formatLocalDate(last)}까지 고를 수 있어요.` : undefined
}

/** 정기 모임으로 만들어질 날짜. 일정을 다 고르지 않았거나 만들 수 없는 기간이면 빈 목록 */
export function recurringDates({ type, startDate, endDate, daysOfWeek, meetingTime }: GroupFormValues): string[] {
  if (type !== 'RECURRING' || meetingTime === '' || endDateError(startDate, endDate)) return []
  return listWeekdayDates(startDate, endDate, daysOfWeek)
}

/** 항목별 안내. 지난 일시인지는 기기 시계로 확정하지 않고 서버 응답으로만 알립니다. */
export function validateGroupForm(values: GroupFormValues): GroupFormErrors {
  const errors: GroupFormErrors = {}
  const add = (field: keyof GroupFormValues, message: string | undefined) => {
    if (message) errors[field] = message
  }

  add('name', textError(values.name, GROUP_LIMITS.nameLength, '약속 이름을 입력해 주세요.'))
  if (values.type === 'RECURRING') {
    const { startDate, endDate, daysOfWeek } = values
    if (!isLocalDate(startDate)) add('startDate', '시작일을 골라 주세요.')
    add('endDate', endDateError(startDate, endDate))
    if (daysOfWeek.length === 0) add('daysOfWeek', '요일을 하나 이상 골라 주세요.')
    else if (!errors.startDate && !errors.endDate && listWeekdayDates(startDate, endDate, daysOfWeek).length === 0) {
      add('daysOfWeek', '이 기간에는 고른 요일이 없어요. 요일이나 기간을 바꿔 주세요.')
    }
  } else {
    add('startDate', isLocalDate(values.startDate) ? undefined : '날짜를 골라 주세요.')
  }
  add('meetingTime', values.meetingTime ? undefined : '시각을 골라 주세요.')
  if (values.place === null) add('place', '장소를 검색해서 골라 주세요.')
  else if (!isPlaceNameValid(values.place.placeName)) add('place', '장소 이름을 확인해 주세요.')

  const grace = readInRange(values.graceMinutes, GROUP_LIMITS.graceMinutes)
  const absent = readInRange(values.absentAfterMinutes, GROUP_LIMITS.absentAfterMinutes)
  if (grace === null) add('graceMinutes', '0~60분으로 입력해 주세요.')
  if (absent === null) add('absentAfterMinutes', '1~180분으로 입력해 주세요.')
  else if (grace !== null && absent <= grace) add('absentAfterMinutes', '유예시간보다 길게 입력해 주세요.')
  if (readInRange(values.arrivalRadiusM, GROUP_LIMITS.arrivalRadiusM) === null) {
    add('arrivalRadiusM', '50~1000m로 입력해 주세요.')
  }

  if (values.fineType === 'MONEY') {
    if (values.fineAmount === '') {
      add('fineAmount', '벌금을 입력해 주세요.')
    } else if (readInRange(values.fineAmount, GROUP_LIMITS.fineAmount) === null) {
      add('fineAmount', '1원~1,000,000원으로 입력해 주세요.')
    }
  } else {
    add('penaltyText', textError(values.penaltyText, GROUP_LIMITS.penaltyTextLength, '벌칙을 입력해 주세요.'))
  }
  return errors
}

/** 검사를 통과한 입력값 → 그룹 생성 요청. 장소가 없으면 null */
export function toGroupRequest(values: GroupFormValues): CreateMeetingGroupRequest | null {
  if (values.place === null) return null
  return {
    // 고르지 않은 종류의 값은 보내지 않습니다.
    ...(values.type === 'RECURRING'
      ? { type: 'RECURRING', endDate: values.endDate, daysOfWeek: values.daysOfWeek }
      : { type: 'ONE_TIME' }),
    name: values.name.trim(),
    ...values.place,
    startDate: values.startDate,
    meetingTime: values.meetingTime,
    graceMinutes: Number(values.graceMinutes),
    absentAfterMinutes: Number(values.absentAfterMinutes),
    arrivalRadiusM: Number(values.arrivalRadiusM),
    // 고르지 않은 쪽 값은 보내지 않습니다.
    ...(values.fineType === 'MONEY'
      ? { fineType: 'MONEY', fineAmount: Number(values.fineAmount) }
      : { fineType: 'TEXT', penaltyText: values.penaltyText.trim() }),
  }
}
