import { http, HttpResponse } from 'msw'
import type { components } from '../../api/generated/schema'
import { createMockGroupDetail, createMockMembers } from '../data/groupDetails'
import { createMockMeetings } from '../data/meetings'
import { db } from '../db'
import { errorResponse, requireAuth, type ErrorResponse } from '../responses'

type MeetingDetailResponse = components['schemas']['MeetingDetailResponse']
type MeetingPage = components['schemas']['CursorResponseMeetingSummary']

const DEFAULT_SIZE = 20

/** 그룹의 회차. 없는 그룹이면 null */
function meetingsOf(groupId: number): MeetingDetailResponse[] | null {
  const group = db.groups.find(({ id }) => id === groupId)
  if (!group) return null
  const created = db.createdGroups.get(groupId)
  const members = createMockMembers(group, db.user)
  return createMockMeetings(
    created ?? createMockGroupDetail(group),
    // 이번에 만든 그룹에는 아직 나만 있습니다.
    created ? members.slice(0, 1) : members,
    db.user.id,
    Date.now(),
  )
}

export const meetingHandlers = [
  http.get<{ groupId: string }, never, MeetingPage | ErrorResponse>(
    '/api/v1/meeting-groups/:groupId/meetings',
    ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized
      const meetings = meetingsOf(Number(params.groupId))
      if (!meetings) return errorResponse(404, 'GROUP_NOT_FOUND', '그룹을 찾을 수 없어요.')

      const query = new URL(request.url).searchParams
      const cursor = Number(query.get('cursor') ?? 0)
      const size = Number(query.get('size') ?? DEFAULT_SIZE)
      const remaining = meetings.filter(({ id }) => id > cursor)
      const items = remaining
        .slice(0, size)
        .map(({ id, meetingAt, status, placeName, myStatus }) => ({ id, meetingAt, status, placeName, myStatus }))
      const hasNext = remaining.length > size
      return HttpResponse.json<MeetingPage>({
        items,
        nextCursor: hasNext ? items[items.length - 1].id : null,
        hasNext,
      })
    },
  ),

  http.get<{ meetingId: string }, never, MeetingDetailResponse | ErrorResponse>(
    '/api/v1/meetings/:meetingId',
    ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized
      const meetingId = Number(params.meetingId)
      // 목업의 회차 번호는 그룹 번호 × 100 + 순서입니다.
      const meeting = meetingsOf(Math.floor(meetingId / 100))?.find(({ id }) => id === meetingId)
      return meeting
        ? HttpResponse.json<MeetingDetailResponse>(meeting)
        : errorResponse(404, 'MEETING_NOT_FOUND', '약속을 찾을 수 없어요.')
    },
  ),
]
