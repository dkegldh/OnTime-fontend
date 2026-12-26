import { http, HttpResponse } from 'msw'
import type { components } from '../../api/generated/schema'
import { createMockGroupDetail, createMockMembers } from '../data/groupDetails'
import { createMockMeetings } from '../data/meetings'
import { db } from '../db'
import { errorResponse, requireAuth, type ErrorResponse } from '../responses'

type MeetingDetailResponse = components['schemas']['MeetingDetailResponse']
type AttendanceResponse = components['schemas']['AttendanceResponse']
type ArriveRequest = components['schemas']['ArriveRequest']
type EventTicketResponse = components['schemas']['MeetingEventTicketResponse']
type MeetingPage = components['schemas']['CursorResponseMeetingSummary']

const DEFAULT_SIZE = 20

/** 그룹의 회차. 없는 그룹이면 null */
export function meetingsOf(groupId: number): MeetingDetailResponse[] | null {
  const group = db.groups.find(({ id }) => id === groupId)
  if (!group) return null
  const created = db.createdGroups.get(groupId)
  const members = createMockMembers(group, db.user)
  const now = Date.now()
  return createMockMeetings(
    created ?? createMockGroupDetail(group),
    // 이번에 만든 그룹에는 아직 나만 있습니다.
    created ? members.slice(0, 1) : members,
    db.user.id,
    now,
  ).map((meeting) => withMyAttendance(meeting, now))
}

const MINUTE_MS = 60 * 1000
const OPEN_BEFORE_MS = 180 * MINUTE_MS
const EVENT_TICKET_TTL_MS = 15 * 1000

/** 내가 누른 결과를 반영합니다. 도착하지 않았으면 스케줄러처럼 유예 끝 정각부터 지각, 결석 시각 정각부터 결석입니다. */
function withMyAttendance(meeting: MeetingDetailResponse, now: number): MeetingDetailResponse {
  const pressed = db.myAttendances.get(meeting.id)
  if (!pressed) return meeting
  const elapsed = (now - Date.parse(meeting.meetingAt)) / MINUTE_MS
  let { status } = pressed
  if (status === 'MOVING' && elapsed >= meeting.graceMinutes) status = 'LATE'
  if (status === 'LATE' && elapsed >= meeting.absentAfterMinutes) status = 'ABSENT'
  return {
    ...meeting,
    myStatus: status,
    attendances: meeting.attendances.map((one) =>
      one.userId === pressed.userId ? { ...one, ...pressed, status, version: one.version + 1 } : one,
    ),
  }
}

/** 목업의 회차 번호는 그룹 번호 × 100 + 순서입니다. */
export const findMeeting = (meetingId: number) => meetingsOf(Math.floor(meetingId / 100))?.find(({ id }) => id === meetingId)

const meetingNotFound = () => errorResponse(404, 'MEETING_NOT_FOUND', '약속을 찾을 수 없어요.')
const invalidState = () => errorResponse(409, 'INVALID_STATE', '지금은 할 수 없는 동작이에요.')

/** 하버사인 거리(m) */
function distanceM(from: ArriveRequest, to: ArriveRequest): number {
  const rad = (degree: number) => (degree * Math.PI) / 180
  const a =
    Math.sin(rad(to.latitude - from.latitude) / 2) ** 2 +
    Math.cos(rad(from.latitude)) * Math.cos(rad(to.latitude)) * Math.sin(rad(to.longitude - from.longitude) / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a))
}

/** 백엔드처럼 올림합니다: 1km 미만은 10m, 이상은 0.1km 단위 */
const formatDistance = (meters: number) =>
  meters < 1000 ? `${Math.ceil(meters / 10) * 10}m` : `${Math.ceil(meters / 100) / 10}km`

/** 출발·도착 공통: 인증, 같은 키의 재요청, 회차와 여는 시각 확인 뒤 판정합니다. */
async function pressButton(
  request: Request,
  meetingId: number,
  judge: (meeting: MeetingDetailResponse, elapsedMinutes: number, body: string) => Pick<
    AttendanceResponse,
    'status' | 'departedAt' | 'arrivedAt'
  > | HttpResponse<ErrorResponse>,
) {
  const unauthorized = requireAuth(request)
  if (unauthorized) return unauthorized
  const body = await request.text()
  const key = `${new URL(request.url).pathname} ${request.headers.get('Idempotency-Key')}`
  const previous = db.attendanceByKey.get(key)
  if (previous) {
    return previous.body === body
      ? HttpResponse.json<AttendanceResponse>(previous.response, { headers: { 'Idempotent-Replayed': 'true' } })
      : errorResponse(
          422,
          'IDEMPOTENCY_KEY_REUSED',
          '같은 Idempotency-Key 로 다른 요청을 보냈어요. 새 키로 보내 주세요.',
        )
  }

  const meeting = findMeeting(meetingId)
  if (!meeting) return meetingNotFound()
  if (meeting.myStatus === null) return invalidState()
  const sinceMeeting = Date.now() - Date.parse(meeting.meetingAt)
  if (sinceMeeting < -OPEN_BEFORE_MS) {
    return errorResponse(409, 'MEETING_NOT_OPEN', '아직 출발/도착을 누를 수 없는 시간이에요.')
  }
  const judged = judge(meeting, sinceMeeting / MINUTE_MS, body)
  if (judged instanceof Response) return judged

  const { id: userId, nickname, profileImageUrl } = db.user
  const response: AttendanceResponse = { userId, nickname, profileImageUrl, ...judged }
  db.myAttendances.set(meetingId, response)
  db.attendanceByKey.set(key, { body, response })
  return HttpResponse.json<AttendanceResponse>(response)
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
      const meeting = findMeeting(Number(params.meetingId))
      return meeting ? HttpResponse.json<MeetingDetailResponse>(meeting) : meetingNotFound()
    },
  ),

  http.post<{ meetingId: string }, never, EventTicketResponse | ErrorResponse>(
    '/api/v1/meetings/:meetingId/event-tickets',
    ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized
      const meetingId = Number(params.meetingId)
      if (!findMeeting(meetingId)) return meetingNotFound()
      const ticket = crypto.randomUUID()
      db.eventTickets.set(ticket, meetingId)
      return HttpResponse.json<EventTicketResponse>(
        { ticket, expiresAt: new Date(Date.now() + EVENT_TICKET_TTL_MS).toISOString() },
        { status: 201 },
      )
    },
  ),

  http.post<{ meetingId: string }>('/api/v1/meetings/:meetingId/depart', ({ request, params }) =>
    pressButton(request, Number(params.meetingId), (meeting, elapsed) =>
      meeting.myStatus !== 'READY' || elapsed >= meeting.graceMinutes
        ? invalidState()
        : { status: 'MOVING', departedAt: new Date().toISOString(), arrivedAt: null },
    ),
  ),

  http.post<{ meetingId: string }>('/api/v1/meetings/:meetingId/arrive', ({ request, params }) =>
    pressButton(request, Number(params.meetingId), (meeting, elapsed, body) => {
      const { myStatus, arrivalRadiusM, graceMinutes, absentAfterMinutes } = meeting
      const pressable = myStatus === 'READY' || myStatus === 'MOVING' || myStatus === 'LATE'
      if (!pressable || elapsed >= absentAfterMinutes) return invalidState()
      const distance = distanceM(JSON.parse(body) as ArriveRequest, meeting)
      if (distance > arrivalRadiusM) {
        return errorResponse(
          400,
          'ARRIVE_TOO_FAR',
          `약속 장소에서 ${formatDistance(distance)} 떨어져 있어요. ${arrivalRadiusM}m 안에서 눌러 주세요.`,
        )
      }
      return {
        status: myStatus === 'LATE' || elapsed >= graceMinutes ? 'LATE_ARRIVED' : 'ARRIVED',
        departedAt: meeting.attendances.find(({ userId }) => userId === db.user.id)?.departedAt ?? null,
        arrivedAt: new Date().toISOString(),
      }
    }),
  ),
]
