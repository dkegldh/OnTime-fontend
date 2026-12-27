import { http, HttpResponse } from 'msw'
import type { components } from '../../api/generated/schema'
import { createMockLedger, summarizeMockLedger } from '../data/fines'
import { createMockGroupDetail, createMockMembers } from '../data/groupDetails'
import { db } from '../db'
import { errorResponse, requireAuth, type ErrorResponse } from '../responses'
import { meetingsOf } from './meetings'

type FineSummaryResponse = components['schemas']['FineSummaryResponse']
type FineLedgerItem = components['schemas']['FineLedgerItem']
type RecordPaymentRequest = components['schemas']['RecordPaymentRequest']
type FineLedgerPage = components['schemas']['CursorResponseFineLedgerItem']

const DEFAULT_SIZE = 20

const groupNotFound = () => errorResponse(404, 'GROUP_NOT_FOUND', '그룹을 찾을 수 없어요.')

/** 그룹의 원장(오래된 순서). 없는 그룹이면 null */
function ledgerOf(groupId: number) {
  const meetings = meetingsOf(groupId)
  if (!meetings) return null
  const charged = createMockLedger(groupId, meetings, db.user.id, Date.now(), !db.createdGroups.has(groupId))
  return [...charged, ...(db.fineRecords.get(groupId) ?? [])]
}

/** 원장에 한 줄을 더합니다. 번호는 자동 부과보다 늘 큽니다. */
function appendRecord(groupId: number, record: Omit<FineLedgerItem, 'id' | 'reason' | 'createdAt'>): FineLedgerItem {
  const records = db.fineRecords.get(groupId) ?? []
  const item = {
    ...record,
    reason: null,
    id: groupId * 1000 + 500 + records.length,
    createdAt: new Date().toISOString(),
  }
  db.fineRecords.set(groupId, [...records, item])
  return item
}

const balanceOf = (ledger: FineLedgerItem[], userId: number) =>
  ledger
    .filter((item) => item.userId === userId)
    .reduce((balance, { type, amount }) => balance + (type === 'CHARGE' ? amount : -amount), 0)

/** 면제·납부 공통: 그룹과 방장을 확인하고 원장을 줍니다. */
function ownedLedger(groupId: number) {
  const group = db.groups.find(({ id }) => id === groupId)
  const ledger = ledgerOf(groupId)
  if (!group || !ledger) return groupNotFound()
  return group.myRole === 'OWNER' ? ledger : errorResponse(403, 'OWNER_ONLY', '방장만 할 수 있어요.')
}

export const fineHandlers = [
  http.get<{ groupId: string }, never, FineSummaryResponse | ErrorResponse>(
    '/api/v1/meeting-groups/:groupId/fine-summary',
    ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized
      const groupId = Number(params.groupId)
      const group = db.groups.find(({ id }) => id === groupId)
      const ledger = ledgerOf(groupId)
      if (!group || !ledger) return groupNotFound()
      const created = db.createdGroups.get(groupId)
      const members = createMockMembers(group, db.user)
      return HttpResponse.json<FineSummaryResponse>(
        // 이번에 만든 그룹에는 아직 나만 있습니다.
        summarizeMockLedger(created ?? createMockGroupDetail(group), created ? members.slice(0, 1) : members, ledger),
      )
    },
  ),

  http.get<{ groupId: string }, never, FineLedgerPage | ErrorResponse>(
    '/api/v1/meeting-groups/:groupId/fine-ledger',
    ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized
      const ledger = ledgerOf(Number(params.groupId))
      if (!ledger) return groupNotFound()

      const query = new URL(request.url).searchParams
      const cursor = Number(query.get('cursor') ?? Infinity)
      const size = Number(query.get('size') ?? DEFAULT_SIZE)
      const userId = query.get('userId')
      // 백엔드처럼 id 내림차순(최신순)
      const remaining = ledger
        .filter((item) => item.id < cursor && (userId === null || item.userId === Number(userId)))
        .reverse()
      const items = remaining.slice(0, size)
      const hasNext = remaining.length > size
      return HttpResponse.json<FineLedgerPage>({
        items,
        nextCursor: hasNext ? items[items.length - 1].id : null,
        hasNext,
      })
    },
  ),

  http.post<{ groupId: string; ledgerId: string }, never, FineLedgerItem | ErrorResponse>(
    '/api/v1/meeting-groups/:groupId/fine-ledger/:ledgerId/waive',
    ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized
      const groupId = Number(params.groupId)
      const ledger = ownedLedger(groupId)
      if (ledger instanceof Response) return ledger
      const charge = ledger.find(({ id }) => id === Number(params.ledgerId))
      if (!charge) return errorResponse(404, 'FINE_LEDGER_NOT_FOUND', '벌금 기록을 찾을 수 없어요.')
      if (charge.type !== 'CHARGE') return errorResponse(409, 'INVALID_STATE', '지금은 할 수 없는 동작이에요.')
      if (ledger.some(({ refLedgerId }) => refLedgerId === charge.id)) {
        return errorResponse(409, 'ALREADY_WAIVED', '이미 면제된 벌금이에요.')
      }
      if (charge.amount > balanceOf(ledger, charge.userId)) {
        return errorResponse(409, 'WAIVE_EXCEEDS_BALANCE', '이미 납부한 벌금은 면제할 수 없어요.')
      }
      const { userId, nickname, amount, meetingId, meetingAt } = charge
      return HttpResponse.json<FineLedgerItem>(
        appendRecord(groupId, { type: 'WAIVE', amount, userId, nickname, meetingId, meetingAt, refLedgerId: charge.id }),
        { status: 201 },
      )
    },
  ),

  http.post<{ groupId: string }, RecordPaymentRequest, FineLedgerItem | ErrorResponse>(
    '/api/v1/meeting-groups/:groupId/fine-ledger/payments',
    async ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized
      const body = await request.text()
      const idempotencyKey = request.headers.get('Idempotency-Key')
      const key = `${new URL(request.url).pathname} ${idempotencyKey}`
      const previous = idempotencyKey === null ? undefined : db.paymentByKey.get(key)
      if (previous) {
        return previous.body === body
          ? HttpResponse.json<FineLedgerItem>(previous.response, {
              status: 201,
              headers: { 'Idempotent-Replayed': 'true' },
            })
          : errorResponse(
              422,
              'IDEMPOTENCY_KEY_REUSED',
              '같은 Idempotency-Key 로 다른 요청을 보냈어요. 새 키로 보내 주세요.',
            )
      }

      const { userId, amount } = JSON.parse(body) as RecordPaymentRequest
      if (!Number.isInteger(amount) || amount < 1) {
        return errorResponse(400, 'VALIDATION_FAILED', '입력값을 확인해 주세요.')
      }
      const groupId = Number(params.groupId)
      const ledger = ownedLedger(groupId)
      if (ledger instanceof Response) return ledger
      const nickname = ledger.find((item) => item.userId === userId)?.nickname
      if (nickname === undefined || amount > balanceOf(ledger, userId)) {
        return errorResponse(409, 'PAYMENT_EXCEEDS_BALANCE', '남은 벌금보다 많이 납부할 수 없어요.')
      }
      const response = appendRecord(groupId, {
        type: 'PAYMENT',
        amount,
        userId,
        nickname,
        meetingId: null,
        meetingAt: null,
        refLedgerId: null,
      })
      if (idempotencyKey !== null) db.paymentByKey.set(key, { body, response })
      return HttpResponse.json<FineLedgerItem>(response, { status: 201 })
    },
  ),
]
