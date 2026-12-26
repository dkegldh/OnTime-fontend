import { sse } from 'msw/sse'
import type { AttendanceEvent } from '../../api/meetingEvents'
import type { components } from '../../api/generated/schema'
import { db } from '../db'
import { errorResponse } from '../responses'
import { findMeeting } from './meetings'

type MeetingDetailResponse = components['schemas']['MeetingDetailResponse']

type EventMap = {
  snapshot: MeetingDetailResponse
  attendance: AttendanceEvent
  meeting: Pick<MeetingDetailResponse, 'status'> & { meetingId: number }
}

const CHECK_INTERVAL_MS = 1000

let stopPrevious = () => {}

/**
 * 회차 실시간 상태. 1초마다 목업 데이터를 다시 보고 바뀐 것을 보냅니다(내가 누른 버튼, 시각에 따른 지각·종료).
 * `sse` 는 `EventSource` 가 있어야 만들 수 있어 브라우저 목업에만 넣습니다.
 */
export const meetingEventHandlers = [
  sse<EventMap, { meetingId: string }>('*/api/v1/meetings/:meetingId/events', ({ client, params, request }) => {
    const meetingId = Number(params.meetingId)
    const ticket = new URL(request.url).searchParams.get('ticket') ?? ''
    if (db.eventTickets.get(ticket) !== meetingId) {
      throw errorResponse(
        401,
        'MEETING_EVENT_TICKET_INVALID',
        '실시간 연결 정보가 만료됐어요. 다시 연결해 주세요.',
      )
    }
    db.eventTickets.delete(ticket)
    let last = findMeeting(meetingId)
    if (!last) throw errorResponse(404, 'MEETING_NOT_FOUND', '약속을 찾을 수 없어요.')

    // 한 화면만 연결하므로, 새로 연결하면 앞의 것은 끝난 것입니다.
    stopPrevious()
    client.send({ event: 'snapshot', data: last })
    const timer = setInterval(() => {
      const now = findMeeting(meetingId)
      if (!now || !last) return
      for (const { userId, status, departedAt, arrivedAt, version } of now.attendances) {
        const before = last.attendances.find((one) => one.userId === userId)
        if (before && version > before.version) {
          client.send({ event: 'attendance', data: { userId, status, departedAt, arrivedAt, version } })
        }
      }
      if (now.status !== last.status) client.send({ event: 'meeting', data: { meetingId, status: now.status } })
      last = now
      if (now.status === 'CLOSED') {
        clearInterval(timer)
        client.close()
      }
    }, CHECK_INTERVAL_MS)
    stopPrevious = () => clearInterval(timer)
  }),
]
