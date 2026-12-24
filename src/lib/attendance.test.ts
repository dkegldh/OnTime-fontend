import { describe, expect, it } from 'vitest'
import type { AttendanceStatus, MeetingAttendance, MeetingStatus, MeetingSummary } from '../api/meetings'
import { describeAttendance, pickCurrentMeetings, splitByRoute, summarizeAttendances } from './attendance'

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
