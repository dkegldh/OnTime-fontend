import { http, HttpResponse } from 'msw'
import type { components } from '../../api/generated/schema'
import { createMockLedger, summarizeMockLedger } from '../data/fines'
import { createMockGroupDetail, createMockMembers } from '../data/groupDetails'
import { db } from '../db'
import { errorResponse, requireAuth, type ErrorResponse } from '../responses'
import { meetingsOf } from './meetings'

type FineSummaryResponse = components['schemas']['FineSummaryResponse']
type FineLedgerPage = components['schemas']['CursorResponseFineLedgerItem']

const DEFAULT_SIZE = 20

const groupNotFound = () => errorResponse(404, 'GROUP_NOT_FOUND', '그룹을 찾을 수 없어요.')

/** 그룹의 원장(오래된 순서). 없는 그룹이면 null */
function ledgerOf(groupId: number) {
  const meetings = meetingsOf(groupId)
  return meetings && createMockLedger(groupId, meetings, db.user.id, Date.now(), !db.createdGroups.has(groupId))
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
]
