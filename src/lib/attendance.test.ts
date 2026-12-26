import { describe, expect, it } from 'vitest'
import type { AttendanceStatus, MeetingAttendance, MeetingDetail, MeetingStatus, MeetingSummary } from '../api/meetings'
import { applyAttendanceEvent, applyMeetingStatus, describeAttendance, pickCurrentMeetings, splitByRoute, summarizeAttendances } from './attendance'

const person = (userId: number, status: AttendanceStatus, departedAt: string | null = null): MeetingAttendance => ({
  userId,
  nickname: `멤버${userId}`,
  profileImageUrl: null,
  status,
  departedAt,
  arrivedAt: null,
  version: 0,
})
const ids = (people: MeetingAttendance[]) => people.map(({ userId }) => userId)

describe('splitByRoute', () => {
  it('약속 장소에 가까운 순서로 놓고, 결석과 빠짐은 노선 밖으로 뺀다', () => {
    const departed = '2026-12-18T09:30:00Z'
    const { onRoute, away } = splitByRoute([
      person(1, 'ARRIVED'),
      person(2, 'ABSENT', departed),
      person(3, 'LATE', departed),
      person(4, 'LATE'),
      person(5, 'EXCUSED'),
      person(6, 'LATE_ARRIVED'),
      person(7, 'MOVING', departed),
      person(8, 'READY'),
    ])
    expect(ids(onRoute)).toEqual([4, 8, 3, 7, 1, 6])
    expect(ids(away)).toEqual([2, 5])
  })
})

describe('지각한 멤버', () => {
  it('출발 시각이 있으면 이동 중, 없으면 출발 전으로 알려주고 인원도 위치로 센다', () => {
    const coming = person(1, 'LATE', '2026-12-18T09:30:00Z')
    const waiting = person(2, 'LATE')
    expect(describeAttendance(coming)).toEqual({ label: '지각, 이동 중', tone: 'lateMoving' })
    expect(describeAttendance(waiting)).toEqual({ label: '지각, 출발 전', tone: 'late' })
    expect(summarizeAttendances([coming, waiting, person(3, 'LATE_ARRIVED'), person(4, 'ARRIVED')])).toBe(
      '도착 2명, 이동 중 1명, 출발 전 1명',
    )
  })
})

describe('pickCurrentMeetings', () => {
  const list = (...statuses: MeetingStatus[]): MeetingSummary[] =>
    statuses.map((status, id) => ({ id, status, meetingAt: '', placeName: '', myStatus: null }))
  const picked = (...statuses: MeetingStatus[]) => pickCurrentMeetings(list(...statuses)).map(({ id }) => id)

  it('진행 중인 회차와 바로 다음 회차를, 모두 끝났으면 마지막 회차를 고른다', () => {
    expect(picked('CLOSED', 'ONGOING', 'SCHEDULED', 'SCHEDULED')).toEqual([1, 2])
    expect(picked('CLOSED', 'SCHEDULED', 'SCHEDULED')).toEqual([1])
    expect(picked('CLOSED', 'CLOSED')).toEqual([1])
    expect(picked()).toEqual([])
  })
})

describe('실시간 이벤트 반영', () => {
  const meeting = {
    status: 'ONGOING',
    myStatus: 'READY',
    attendances: [
      { ...person(1, 'READY'), version: 3 },
      { ...person(2, 'READY'), version: 3 },
    ],
  } as MeetingDetail
  const event = (userId: number, version: number) => ({
    userId,
    status: 'ARRIVED' as const,
    departedAt: null,
    arrivedAt: '2026-12-18T09:50:00Z',
    version,
  })

  it('version 이 더 클 때만 그 멤버를 바꾸고, 나일 때만 myStatus 도 바꾼다', () => {
    const mine = applyAttendanceEvent(meeting, event(1, 4), 1)
    expect(mine.myStatus).toBe('ARRIVED')
    expect(mine.attendances[0]).toMatchObject({ ...event(1, 4), nickname: '멤버1' })
    expect(mine.attendances[1]).toBe(meeting.attendances[1])
    expect(applyAttendanceEvent(meeting, event(2, 4), 1).myStatus).toBe('READY')
  })

  it('version 이 같거나 작은 이벤트와 모르는 멤버는 무시한다', () => {
    for (const ignored of [event(1, 3), event(1, 2), event(9, 9)]) {
      expect(applyAttendanceEvent(meeting, ignored, 1)).toBe(meeting)
    }
  })

  it('회차 상태는 앞으로만 간다', () => {
    expect(applyMeetingStatus(meeting, 'CLOSED').status).toBe('CLOSED')
    expect(applyMeetingStatus(meeting, 'ONGOING')).toBe(meeting)
    expect(applyMeetingStatus(meeting, 'SCHEDULED')).toBe(meeting)
  })
})
