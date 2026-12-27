import { apiCreate, apiRequest } from './client'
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

export type RecordPaymentRequest = components['schemas']['RecordPaymentRequest']

/** 부과 하나를 전액 면제(방장만). 되돌리는 API 는 없습니다. 응답은 추가된 면제 기록입니다. */
export async function waiveFine(groupId: number, ledgerId: number): Promise<FineLedgerItem> {
  const { data } = await apiCreate<FineLedgerItem>(`/api/v1/meeting-groups/${groupId}/fine-ledger/${ledgerId}/waive`)
  return data
}

/**
 * 받은 돈을 납부로 기록(방장만). 실제 결제가 아니고, 되돌리는 API 는 없습니다.
 * 같은 `idempotencyKey` 로 같은 내용을 다시 보내면 서버가 새로 적지 않고 처음 응답을 돌려줍니다.
 */
export async function recordPayment(
  groupId: number,
  body: RecordPaymentRequest,
  idempotencyKey: string,
): Promise<FineLedgerItem> {
  const { data } = await apiCreate<FineLedgerItem>(`/api/v1/meeting-groups/${groupId}/fine-ledger/payments`, {
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  })
  return data
}
