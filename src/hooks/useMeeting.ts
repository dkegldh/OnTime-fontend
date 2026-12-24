import { useQuery } from '@tanstack/react-query'
import type { ApiError } from '../api/errors'
import { getMeeting, type MeetingDetail } from '../api/meetings'

export const meetingQueryKey = (meetingId: number) => ['meetings', meetingId, 'detail'] as const

/** 회차 상세. 다른 앱에 갔다가 화면으로 돌아오면 다시 받습니다(TanStack Query 기본 동작). */
export function useMeeting(meetingId: number) {
  return useQuery<MeetingDetail, ApiError>({
    queryKey: meetingQueryKey(meetingId),
    queryFn: ({ signal }) => getMeeting(meetingId, signal),
  })
}
