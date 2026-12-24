import { apiRequest } from './client'
import type { components } from './generated/schema'

export type MeetingDetail = components['schemas']['MeetingDetailResponse']
export type MeetingAttendance = components['schemas']['MeetingAttendanceResponse']
export type MeetingSummary = components['schemas']['MeetingSummary']
export type MeetingPage = components['schemas']['CursorResponseMeetingSummary']
export type AttendanceStatus = MeetingAttendance['status']
export type MeetingStatus = MeetingDetail['status']

/** 회차 상세와 멤버별 참석 상태. 그룹 멤버만 볼 수 있습니다. */
export function getMeeting(meetingId: number, signal?: AbortSignal): Promise<MeetingDetail> {
  return apiRequest<MeetingDetail>(`/api/v1/meetings/${meetingId}`, { signal })
}

/** 서버가 받는 가장 큰 페이지 */
const MAX_PAGE_SIZE = 50

/**
 * 그룹의 모든 회차(오래된 순서). 목록이 오래된 회차부터 와서, 다음 회차를 찾으려면 끝까지 받아야 합니다.
 * 정기 모임도 최대 90회차라 많아도 두 번 부릅니다.
 */
export async function listAllGroupMeetings(groupId: number, signal?: AbortSignal): Promise<MeetingSummary[]> {
  const meetings: MeetingSummary[] = []
  let cursor: number | undefined
  do {
    const page = await apiRequest<MeetingPage>(`/api/v1/meeting-groups/${groupId}/meetings`, {
      query: { cursor, size: MAX_PAGE_SIZE },
      signal,
    })
    meetings.push(...page.items)
    cursor = page.hasNext ? (page.nextCursor ?? undefined) : undefined
  } while (cursor !== undefined)
  return meetings
}

export type MyAttendance = components['schemas']['AttendanceResponse']
export type ArriveRequest = components['schemas']['ArriveRequest']

/** 출발. 시각은 서버가 정합니다. 같은 키로 다시 보내면 처음 성공한 응답을 돌려줍니다. */
export function departMeeting(meetingId: number, idempotencyKey: string): Promise<MyAttendance> {
  return apiRequest<MyAttendance>(`/api/v1/meetings/${meetingId}/depart`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

/** 도착. 현재 위치만 보내고, 거리와 지각은 서버가 판정합니다. */
export function arriveMeeting(meetingId: number, body: ArriveRequest, idempotencyKey: string): Promise<MyAttendance> {
  return apiRequest<MyAttendance>(`/api/v1/meetings/${meetingId}/arrive`, {
    method: 'POST',
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}
