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
