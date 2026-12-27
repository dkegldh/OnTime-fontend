import type { components } from '../api/generated/schema'
import { createMockFriendInvites, type FriendInvite } from './data/friendInvites'
import { createMockGroups } from './data/groups'

type UserResponse = components['schemas']['UserResponse']
type MeetingGroupSummary = components['schemas']['MeetingGroupSummary']
type MeetingGroupResponse = components['schemas']['MeetingGroupResponse']
type InviteCodeResponse = components['schemas']['InviteCodeResponse']
type FineLedgerItem = components['schemas']['FineLedgerItem']
type AttendanceResponse = components['schemas']['AttendanceResponse']

interface MockDb {
  user: UserResponse
  /** 내가 속한 그룹 (id 내림차순) */
  groups: MeetingGroupSummary[]
  /** `Idempotency-Key` 별로 처음 성공한 생성 요청의 본문과 응답 */
  createdByKey: Map<string, { body: string; group: MeetingGroupResponse }>
  /** 이번에 만든 그룹의 상세. 처음부터 있던 그룹은 목록에서 만들어 냅니다. */
  createdGroups: Map<number, MeetingGroupResponse>
  /** 그룹별 현재 초대 코드 */
  inviteCodes: Map<number, InviteCodeResponse>
  /** 다른 방장이 보낸 초대 코드 */
  friendInvites: Map<string, FriendInvite>
  /** 내가 버튼을 눌러 바뀐 회차별 참석 상태 */
  myAttendances: Map<number, AttendanceResponse>
  /** 출발·도착의 `주소 + Idempotency-Key` 별로 처음 성공한 본문과 응답 */
  attendanceByKey: Map<string, { body: string; response: AttendanceResponse }>
  /** 그룹별로 이번에 기록한 면제와 납부(오래된 순서) */
  fineRecords: Map<number, FineLedgerItem[]>
  /** 납부 기록의 `주소 + Idempotency-Key` 별로 처음 성공한 본문과 응답 */
  paymentByKey: Map<string, { body: string; response: FineLedgerItem }>
  /** 아직 쓰지 않은 실시간 연결 토큰과 회차 번호 */
  eventTickets: Map<string, number>
  session: {
    /** 리프레시 쿠키가 살아 있는지. 브라우저 쿠키 대신 이 값으로 재발급 성공 여부를 정합니다. */
    loggedIn: boolean
    /** 지금 유효한 액세스 토큰. 교환·재발급 때마다 바뀝니다. */
    accessToken: string | null
    issuedCount: number
  }
}

function createInitialDb(): MockDb {
  return {
    user: { id: 1, nickname: '지각대장', profileImageUrl: null },
    groups: createMockGroups(),
    createdByKey: new Map(),
    createdGroups: new Map(),
    inviteCodes: new Map(),
    friendInvites: createMockFriendInvites(),
    myAttendances: new Map(),
    attendanceByKey: new Map(),
    fineRecords: new Map(),
    paymentByKey: new Map(),
    eventTickets: new Map(),
    // 개발 편의를 위해 로그인된 상태로 시작합니다. 새로고침하면 이 상태로 돌아갑니다.
    session: { loggedIn: true, accessToken: null, issuedCount: 0 },
  }
}

/** 목업 서버의 메모리 데이터. 핸들러끼리 공유합니다. */
export const db: MockDb = createInitialDb()

/** 테스트마다 처음 상태로 되돌립니다. */
export function resetMockDb(): void {
  Object.assign(db, createInitialDb())
}

type SessionListener = (loggedIn: boolean) => void
let sessionListener: SessionListener | null = null

/** 로그인 상태가 바뀔 때 알립니다. 브라우저 목업이 새로고침 뒤에도 상태를 이어 가려고 씁니다. */
export function onMockSessionChange(listener: SessionListener | null): void {
  sessionListener = listener
}

/** 로그인 상태로 만들고 새 액세스 토큰을 발급합니다. 이전 토큰은 더 쓸 수 없습니다. */
export function issueAccessToken(): string {
  db.session.loggedIn = true
  db.session.issuedCount += 1
  db.session.accessToken = `mock-access-token-${db.session.issuedCount}`
  sessionListener?.(true)
  return db.session.accessToken
}

export function revokeSession(): void {
  db.session.loggedIn = false
  db.session.accessToken = null
  sessionListener?.(false)
}
