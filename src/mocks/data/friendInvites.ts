import type { components } from '../../api/generated/schema'

type MeetingGroupSummary = components['schemas']['MeetingGroupSummary']
export type JoinableGroup = Pick<MeetingGroupSummary, 'name' | 'type' | 'placeName' | 'startDate' | 'meetingTime'>

export interface FriendInvite {
  expiresAt: string
  group: JoinableGroup
  joined: boolean
}

/** 참여할 수 있는 코드. 한 번 참여한 뒤 다시 쓰면 `ALREADY_MEMBER` 입니다. */
export const MOCK_INVITE_CODE = 'K7MQ2XPA'
/** 유효기간이 지난 코드 */
export const MOCK_EXPIRED_INVITE_CODE = 'EXPRED22'

const DAY_MS = 24 * 60 * 60 * 1000

/** 다른 방장이 보낸 초대 코드 */
export function createMockFriendInvites(): Map<string, FriendInvite> {
  const group: JoinableGroup = {
    name: '주말 등산 모임',
    type: 'RECURRING',
    placeName: '사당역 4번 출구',
    startDate: '2027-01-09',
    meetingTime: '09:00',
  }
  const inviteUntil = (time: number) => ({ expiresAt: new Date(time).toISOString(), group, joined: false })
  return new Map([
    [MOCK_INVITE_CODE, inviteUntil(Date.now() + 7 * DAY_MS)],
    [MOCK_EXPIRED_INVITE_CODE, inviteUntil(Date.now() - DAY_MS)],
  ])
}
