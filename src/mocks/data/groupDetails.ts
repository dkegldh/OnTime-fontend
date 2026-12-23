import type { components } from '../../api/generated/schema'

type MeetingGroupSummary = components['schemas']['MeetingGroupSummary']
type MeetingGroupResponse = components['schemas']['MeetingGroupResponse']
type GroupMemberSummary = components['schemas']['GroupMemberSummary']
type UserResponse = components['schemas']['UserResponse']

const DAY_MS = 24 * 60 * 60 * 1000
const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const

/** 목록의 그룹에 맞춘 상세. 짝수 id 는 벌금, 홀수 id 는 벌칙이고, 정기는 시작일과 같은 요일에 8주 동안 엽니다. */
export function createMockGroupDetail(group: MeetingGroupSummary): MeetingGroupResponse {
  const { id, name, type, placeName, startDate, meetingTime, myRole } = group
  const start = new Date(`${startDate}T00:00:00Z`)
  const recurring = type === 'RECURRING'
  const money = id % 2 === 0
  return {
    id,
    name,
    type,
    placeName,
    latitude: 37.4979,
    longitude: 127.0276,
    startDate,
    endDate: recurring ? new Date(start.getTime() + 55 * DAY_MS).toISOString().slice(0, 10) : null,
    daysOfWeek: recurring ? [WEEKDAYS[start.getUTCDay()]] : null,
    // 백엔드 상세 응답은 초까지 붙입니다.
    meetingTime: `${meetingTime}:00`,
    graceMinutes: 5,
    absentAfterMinutes: 60,
    arrivalRadiusM: 200,
    fineType: money ? 'MONEY' : 'TEXT',
    fineAmount: money ? 3000 : 0,
    penaltyText: money ? null : '다음 모임 커피 사기',
    myRole,
    createdAt: new Date(start.getTime() - 14 * DAY_MS).toISOString(),
  }
}

const nicknames = ['정시도착', '뛰는중', '지하철2호선', '아침형인간', '환승의달인', '느긋한거북이', '여유있게출발하는사람입니다']

/** 멤버(참여 순). id 23 은 "멤버 더 보기"를 확인할 수 있게 기본 페이지 크기보다 많습니다. */
export function createMockMembers(group: MeetingGroupSummary, me: UserResponse): GroupMemberSummary[] {
  const count = group.id === 23 ? 24 : 4
  const others = Array.from({ length: count - 1 }, (_, index) => ({
    userId: 100 + index,
    nickname: `${nicknames[index % nicknames.length]}${index < nicknames.length ? '' : index + 1}`,
  }))
  const mine = { userId: me.id, nickname: me.nickname }
  const people = group.myRole === 'OWNER' ? [mine, ...others] : [others[0], mine, ...others.slice(1)]
  return people.map((person, index) => ({
    ...person,
    memberId: group.id * 1000 + index + 1,
    profileImageUrl: null,
    role: index === 0 ? 'OWNER' : 'MEMBER',
    joinedAt: new Date(Date.UTC(2026, 10, 1 + index)).toISOString(),
  }))
}
