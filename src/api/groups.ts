import { apiRequest } from './client'
import type { components } from './generated/schema'

export type MeetingGroupSummary = components['schemas']['MeetingGroupSummary']
export type MeetingGroupPage = components['schemas']['CursorResponseMeetingGroupSummary']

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
