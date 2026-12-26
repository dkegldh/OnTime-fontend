import type { AttendanceEvent } from '../api/meetingEvents'
import type {
  AttendanceStatus,
  MeetingAttendance,
  MeetingDetail,
  MeetingStatus,
  MeetingSummary,
  MyAttendance,
} from '../api/meetings'

/** 참석 상태 표지의 색과 모양 */
export type AttendanceTone = 'ready' | 'moving' | 'arrived' | 'late' | 'lateMoving' | 'excused'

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

type Place = 'before' | 'moving' | 'arrived' | 'absent' | 'excused'

/** 서버가 준 상태와 출발 시각으로 본 위치. 기기 시계는 쓰지 않습니다. */
function placeOf({ status, departedAt }: MeetingAttendance): Place {
  if (status === 'ABSENT') return 'absent'
  if (status === 'EXCUSED') return 'excused'
  if (status === 'ARRIVED' || status === 'LATE_ARRIVED') return 'arrived'
  // 이동 중에 유예가 끝나면 서버가 LATE 로 바꾸고 출발 시각은 남깁니다.
  return status === 'MOVING' || departedAt !== null ? 'moving' : 'before'
}

/** 한 사람의 상태 글자와 표지. 지각은 오는 중인지 아직 출발 전인지까지 알려줍니다. */
export function describeAttendance(attendance: MeetingAttendance): { label: string; tone: AttendanceTone } {
  const { status } = attendance
  if (status === 'LATE') {
    return placeOf(attendance) === 'moving'
      ? { label: '지각, 이동 중', tone: 'lateMoving' }
      : { label: '지각, 출발 전', tone: 'late' }
  }
  return { label: attendanceLabel[status], tone: attendanceTone[status] }
}

const PLACE_ORDER: Place[] = ['before', 'moving', 'arrived']
const PLACE_LABELS: [Place, string][] = [
  ['arrived', '도착'],
  ['moving', '이동 중'],
  ['before', '출발 전'],
  ['absent', '결석'],
  ['excused', '빠짐'],
]

/** 인원 요약: `도착 2명, 이동 중 1명`. 지각한 사람도 지금 위치로 셉니다. */
export function summarizeAttendances(attendances: readonly MeetingAttendance[]): string {
  return PLACE_LABELS.map(([place, label]) => {
    const count = attendances.filter((one) => placeOf(one) === place).length
    return count > 0 ? `${label} ${count}명` : null
  })
    .filter((part) => part !== null)
    .join(', ')
}

/** 먼저 출발하거나 도착한 사람이 약속 장소(아래)에 가깝게 옵니다. */
function compareOnRoute(a: MeetingAttendance, b: MeetingAttendance): number {
  const [placeA, placeB] = [placeOf(a), placeOf(b)]
  if (placeA !== placeB) return PLACE_ORDER.indexOf(placeA) - PLACE_ORDER.indexOf(placeB)
  const [timeA, timeB] = placeA === 'arrived' ? [a.arrivedAt, b.arrivedAt] : [a.departedAt, b.departedAt]
  return timeA === null || timeB === null ? 0 : Date.parse(timeB) - Date.parse(timeA)
}

/** 노선 위에 그릴 멤버(출발 전 → 이동 중 → 도착 순)와, 오지 않아 노선 밖에 두는 멤버로 나눕니다. */
export function splitByRoute(attendances: readonly MeetingAttendance[]) {
  const isAway = (one: MeetingAttendance) => !PLACE_ORDER.includes(placeOf(one))
  return {
    onRoute: attendances.filter((one) => !isAway(one)).sort(compareOnRoute),
    away: attendances.filter(isAway),
  }
}

/** 먼저 보여줄 회차: 진행 중인 회차와 가장 가까운 시작 전 회차. 모두 끝났으면 마지막 회차. */
export function pickCurrentMeetings(meetings: readonly MeetingSummary[]): MeetingSummary[] {
  const next = meetings.find(({ status }) => status === 'SCHEDULED')
  const current = meetings.filter((meeting) => meeting.status === 'ONGOING' || meeting === next)
  return current.length > 0 ? current : meetings.slice(-1)
}

const OPEN_BEFORE_MS = 3 * 60 * 60 * 1000

/** 출발·도착 버튼이 열리는 시각(약속 3시간 전 정각) */
export function buttonsOpenAt(meetingAt: string): number {
  return Date.parse(meetingAt) - OPEN_BEFORE_MS
}

export type AttendanceAction = 'depart' | 'arrive'

/** 서버가 준 상태에서 누를 수 있는 버튼. 시작한 뒤 참여했으면(`myStatus` 가 null) 없습니다. */
export function attendanceActionsFor({ status, myStatus }: MeetingDetail): AttendanceAction[] {
  if (status === 'CLOSED') return []
  if (myStatus === 'READY') return ['depart', 'arrive']
  return myStatus === 'MOVING' || myStatus === 'LATE' ? ['arrive'] : []
}

/** 출발·도착 응답을 받아 둔 회차 상세에 반영합니다. 응답에 없는 `version` 은 그대로 둡니다. */
export function applyMyAttendance(meeting: MeetingDetail, mine: MyAttendance): MeetingDetail {
  const { status, departedAt, arrivedAt } = mine
  return {
    ...meeting,
    myStatus: status,
    attendances: meeting.attendances.map((one) =>
      one.userId === mine.userId ? { ...one, status, departedAt, arrivedAt } : one,
    ),
  }
}

/**
 * 실시간 `attendance` 이벤트를 반영합니다. 이미 반영된 이벤트가 뒤늦게 올 수 있어 `version` 이 더 클 때만 바꿉니다.
 * 바꿀 것이 없으면 받은 객체를 그대로 돌려줍니다.
 */
export function applyAttendanceEvent(
  meeting: MeetingDetail,
  { userId, status, departedAt, arrivedAt, version }: AttendanceEvent,
  myUserId: number | undefined,
): MeetingDetail {
  const current = meeting.attendances.find((one) => one.userId === userId)
  if (!current || version <= current.version) return meeting
  return {
    ...meeting,
    myStatus: userId === myUserId ? status : meeting.myStatus,
    attendances: meeting.attendances.map((one) =>
      one === current ? { ...one, status, departedAt, arrivedAt, version } : one,
    ),
  }
}

const STATUS_ORDER: MeetingStatus[] = ['SCHEDULED', 'ONGOING', 'CLOSED']

/** 회차 상태는 앞으로만 갑니다. 뒤로 가는 이벤트는 버립니다. */
export function applyMeetingStatus(meeting: MeetingDetail, status: MeetingStatus): MeetingDetail {
  return STATUS_ORDER.indexOf(status) > STATUS_ORDER.indexOf(meeting.status) ? { ...meeting, status } : meeting
}
