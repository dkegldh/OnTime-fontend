import { apiCreate, apiRequest, type CreatedResponse } from './client'
import type { components } from './generated/schema'

export type MeetingGroupSummary = components['schemas']['MeetingGroupSummary']
export type MeetingGroupPage = components['schemas']['CursorResponseMeetingGroupSummary']

export type CreateMeetingGroupRequest = components['schemas']['CreateMeetingGroupRequest']
export type MeetingGroup = components['schemas']['MeetingGroupResponse']

export interface ListMyGroupsParams {
  /** 이전 응답의 `nextCursor`. 첫 페이지는 비웁니다. */
  cursor?: number
  /** 1~50, 비우면 서버 기본값(20) */
  size?: number
  signal?: AbortSignal
}

/** 내가 속한 그룹 목록 (id 내림차순 커서 페이지네이션) */
export function listMyGroups({ cursor, size, signal }: ListMyGroupsParams = {}): Promise<MeetingGroupPage> {
  return apiRequest<MeetingGroupPage>('/api/v1/meeting-groups', { query: { cursor, size }, signal })
}

/**
 * 그룹 생성. 요청한 사람이 방장이 됩니다.
 * 같은 `idempotencyKey` 로 같은 내용을 다시 보내면 서버가 새로 만들지 않고 처음 응답을 돌려줍니다.
 */
export function createGroup(
  body: CreateMeetingGroupRequest,
  idempotencyKey: string,
): Promise<CreatedResponse<MeetingGroup>> {
  return apiCreate<MeetingGroup>('/api/v1/meeting-groups', {
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

export type GroupMember = components['schemas']['GroupMemberSummary']
export type GroupMemberPage = components['schemas']['CursorResponseGroupMemberSummary']
export type InviteCode = components['schemas']['InviteCodeResponse']
export type JoinGroupRequest = components['schemas']['JoinGroupRequest']

/** 그룹 상세. 멤버만 볼 수 있습니다. */
export function getGroup(groupId: number, signal?: AbortSignal): Promise<MeetingGroup> {
  return apiRequest<MeetingGroup>(`/api/v1/meeting-groups/${groupId}`, { signal })
}

export interface ListGroupMembersParams {
  /** 이전 응답의 `nextCursor`. 첫 페이지는 비웁니다. */
  cursor?: number
  signal?: AbortSignal
}

/** 멤버 목록 (참여 순 커서 페이지네이션) */
export function listGroupMembers(
  groupId: number,
  { cursor, signal }: ListGroupMembersParams = {},
): Promise<GroupMemberPage> {
  return apiRequest<GroupMemberPage>(`/api/v1/meeting-groups/${groupId}/members`, { query: { cursor }, signal })
}

/** 초대 코드 발급(방장만). 전에 만든 코드는 바로 무효가 되고, 만든 코드를 다시 조회하는 API 는 없습니다. */
export async function issueInviteCode(groupId: number): Promise<InviteCode> {
  const { data } = await apiCreate<InviteCode>(`/api/v1/meeting-groups/${groupId}/invite-codes`)
  return data
}

/** 초대 코드로 참여. 코드가 주소에 남지 않도록 본문으로 보냅니다. 응답은 참여한 그룹의 상세입니다. */
export async function joinGroup(body: JoinGroupRequest): Promise<MeetingGroup> {
  const { data } = await apiCreate<MeetingGroup>('/api/v1/meeting-groups/members', { body })
  return data
}
