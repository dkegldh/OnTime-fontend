import type { AttendanceStatus, MeetingAttendance, MeetingStatus, MeetingSummary } from '../api/meetings'

/** 참석 상태 표지의 색과 모양 */
export type AttendanceTone = 'ready' | 'moving' | 'arrived' | 'late' | 'excused'

export const attendanceLabel: Record<AttendanceStatus, string> = {
  READY: '출발 전',
  MOVING: '이동 중',
  ARRIVED: '도착',
  LATE: '지각',
  LATE_ARRIVED: '지각 도착',
  ABSENT: '결석',
  EXCUSED: '빠짐',
}

export const attendanceTone: Record<AttendanceStatus, AttendanceTone> = {
  READY: 'ready',
  MOVING: 'moving',
  ARRIVED: 'arrived',
  LATE: 'late',
  LATE_ARRIVED: 'late',
  ABSENT: 'late',
  EXCUSED: 'excused',
}

export const meetingStatusLabel: Record<MeetingStatus, string> = {
  SCHEDULED: '시작 전',
  ONGOING: '진행 중',
  CLOSED: '종료',
}

/** 노선에서 약속 장소까지 얼마나 왔는지. 클수록 가깝습니다. */
function progressOf({ status, departedAt }: MeetingAttendance): number {
  if (status === 'ARRIVED' || status === 'LATE_ARRIVED') return 2
  // 이동 중에 유예가 끝나면 서버가 LATE 로 바꾸고 출발 시각은 남깁니다.
  return status === 'MOVING' || departedAt !== null ? 1 : 0
}

/** 노선 위에 그릴 멤버(출발 전 → 이동 중 → 도착 순)와, 오지 않아 노선 밖에 두는 멤버로 나눕니다. */
export function splitByRoute(attendances: readonly MeetingAttendance[]) {
  const isAway = ({ status }: MeetingAttendance) => status === 'ABSENT' || status === 'EXCUSED'
  return {
    onRoute: attendances.filter((one) => !isAway(one)).sort((a, b) => progressOf(a) - progressOf(b)),
    away: attendances.filter(isAway),
  }
}

/** 먼저 보여줄 회차: 진행 중인 회차와 가장 가까운 시작 전 회차. 모두 끝났으면 마지막 회차. */
export function pickCurrentMeetings(meetings: readonly MeetingSummary[]): MeetingSummary[] {
  const next = meetings.find(({ status }) => status === 'SCHEDULED')
  const current = meetings.filter((meeting) => meeting.status === 'ONGOING' || meeting === next)
  return current.length > 0 ? current : meetings.slice(-1)
}
