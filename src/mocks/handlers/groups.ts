import { http, HttpResponse } from 'msw'
import type { components } from '../../api/generated/schema'
import { db } from '../db'
import { errorResponse, requireAuth, type ErrorResponse } from '../responses'

type MeetingGroupPage = components['schemas']['CursorResponseMeetingGroupSummary']

const DEFAULT_SIZE = 20
const MAX_SIZE = 50

/** 비었으면 기본값, 정수가 아니면 NaN */
function readInt(value: string | null, fallback: number | null): number | null {
  if (value === null || value === '') return fallback
  return /^-?\d+$/.test(value) ? Number(value) : Number.NaN
}

export const groupHandlers = [
  http.get<never, never, MeetingGroupPage | ErrorResponse>('/api/v1/meeting-groups', ({ request }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const params = new URL(request.url).searchParams
    const size = readInt(params.get('size'), DEFAULT_SIZE)
    const cursor = readInt(params.get('cursor'), null)
    if (size === null || Number.isNaN(size) || size < 1 || size > MAX_SIZE || Number.isNaN(cursor)) {
      return errorResponse(400, 'VALIDATION_FAILED', '입력값을 확인해 주세요.')
    }

    // 백엔드처럼 id 내림차순, 커서보다 작은 id 부터
    const remaining = db.groups.filter((group) => cursor === null || group.id < cursor)
    const items = remaining.slice(0, size)
    const hasNext = remaining.length > size
    return HttpResponse.json<MeetingGroupPage>({
      items,
      nextCursor: hasNext ? items[items.length - 1].id : null,
      hasNext,
    })
  }),
]
