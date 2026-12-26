import type { components } from '../../api/generated/schema'
import { listWeekdayDates } from '../../lib/localDateTime'

type Schemas = components['schemas']
type MeetingGroupResponse = Schemas['MeetingGroupResponse']
type MeetingDetailResponse = Schemas['MeetingDetailResponse']
type MeetingAttendanceResponse = Schemas['MeetingAttendanceResponse']
type GroupMemberSummary = Schemas['GroupMemberSummary']

const MINUTE_MS = 60 * 1000

/** 참석 한 줄: 상태와, 약속 시각에서 몇 분 차이로 출발·도착했는지 */
type Plan = [status: MeetingAttendanceResponse['status'], departed: number | null, arrived: number | null]

const beforeOpen: Plan[] = [['READY', null, null]]
const opened: Plan[] = [
  ['READY', null, null],
  ['MOVING', -40, null],
  ['ARRIVED', -170, -160],
  ['EXCUSED', null, null],
]
const afterGrace: Plan[] = [
  ['LATE', -20, null],
  ['LATE', null, null],
  ['ARRIVED', -45, -10],
  ['LATE_ARRIVED', -15, 5],
  ['EXCUSED', null, null],
]
const closed: Plan[] = [
  ['ARRIVED', -50, -8],
  ['LATE_ARRIVED', -10, 12],
  ['ABSENT', null, null],
  ['EXCUSED', null, null],
  ['ARRIVED', null, -3],
]

const STAGES = [beforeOpen, opened, afterGrace, closed]

/** 지금 단계(`STAGES` 의 순서). 참석 행의 `version` 도 단계마다 커집니다. */
function stageAt(elapsedMinutes: number, { graceMinutes, absentAfterMinutes }: MeetingGroupResponse): number {
  if (elapsedMinutes >= absentAfterMinutes) return 3
  if (elapsedMinutes >= graceMinutes) return 2
  return elapsedMinutes >= -40 ? 1 : 0
}

/** 회차의 약속 시각(오래된 순서). 정기는 기간 안의 고른 요일마다이고, 만들 때 이미 지난 회차는 없습니다. */
export function meetingTimesOf(
  group: Pick<MeetingGroupResponse, 'startDate' | 'endDate' | 'daysOfWeek' | 'meetingTime' | 'createdAt'>,
): number[] {
  const { startDate, endDate, daysOfWeek, meetingTime, createdAt } = group
  const dates = endDate && daysOfWeek ? listWeekdayDates(startDate, endDate, daysOfWeek) : [startDate]
  return dates
    .map((date) => Date.parse(`${date}T${meetingTime.slice(0, 5)}:00+09:00`))
    .filter((time) => time > Date.parse(createdAt))
}

/**
 * 그룹의 회차(오래된 순서). 상태는 지금 시각으로 정합니다: 약속 시각부터 진행 중, 결석 시각부터 종료.
 * 그룹 23의 첫 회차에는 내 참석 기록이 없습니다(시작한 뒤 참여).
 */
export function createMockMeetings(
  group: MeetingGroupResponse,
  members: GroupMemberSummary[],
  myUserId: number,
  now: number,
): MeetingDetailResponse[] {
  return meetingTimesOf(group).map((meetingAt, index) => {
    const id = group.id * 100 + index
    const elapsed = (now - meetingAt) / MINUTE_MS
    const stage = stageAt(elapsed, group)
    const plans = STAGES[stage]
    const instant = (minutes: number | null) =>
      minutes === null ? null : new Date(meetingAt + minutes * MINUTE_MS).toISOString()
    const attendances = members
      .map((member, order): MeetingAttendanceResponse => {
        const [status, departed, arrived] = plans[order % plans.length]
        const { userId, nickname, profileImageUrl } = member
        return {
          userId,
          nickname,
          profileImageUrl,
          status,
          departedAt: instant(departed),
          arrivedAt: instant(arrived),
          version: status === 'READY' ? 0 : stage,
        }
      })
      .filter(({ userId }) => id !== 2300 || userId !== myUserId)
    return {
      id,
      groupId: group.id,
      groupName: group.name,
      status: elapsed < 0 ? 'SCHEDULED' : elapsed < group.absentAfterMinutes ? 'ONGOING' : 'CLOSED',
      meetingAt: new Date(meetingAt).toISOString(),
      placeName: group.placeName,
      latitude: group.latitude,
      longitude: group.longitude,
      graceMinutes: group.graceMinutes,
      absentAfterMinutes: group.absentAfterMinutes,
      arrivalRadiusM: group.arrivalRadiusM,
      fineType: group.fineType,
      fineAmount: group.fineAmount,
      penaltyText: group.penaltyText,
      myStatus: attendances.find(({ userId }) => userId === myUserId)?.status ?? null,
      attendances,
    }
  })
}
