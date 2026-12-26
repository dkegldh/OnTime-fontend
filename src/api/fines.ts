import { apiRequest } from './client'
import type { components } from './generated/schema'

export type FineSummary = components['schemas']['FineSummaryResponse']
export type MemberFineSummary = components['schemas']['MemberFineSummary']
export type FineLedgerItem = components['schemas']['FineLedgerItem']
export type FineLedgerPage = components['schemas']['CursorResponseFineLedgerItem']
export type FineType = FineSummary['fineType']

/** 멤버별 벌금 요약. 기록이 남은 나간 멤버도 들어 있습니다. 잔액과 횟수는 서버가 계산합니다. */
export function getFineSummary(groupId: number, signal?: AbortSignal): Promise<FineSummary> {
  return apiRequest<FineSummary>(`/api/v1/meeting-groups/${groupId}/fine-summary`, { signal })
}

export interface ListFineLedgerParams {
  /** 이전 응답의 `nextCursor`. 첫 페이지는 비웁니다. */
  cursor?: number
  /** 이 사용자의 내역만. 비우면 그룹 전체 */
  userId?: number
  signal?: AbortSignal
}

/** 벌금 원장(최신순 커서 페이지네이션) */
export function listFineLedger(
  groupId: number,
  { cursor, userId, signal }: ListFineLedgerParams = {},
): Promise<FineLedgerPage> {
  return apiRequest<FineLedgerPage>(`/api/v1/meeting-groups/${groupId}/fine-ledger`, {
    query: { cursor, userId },
    signal,
  })
}
