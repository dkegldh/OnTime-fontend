import { useQuery } from '@tanstack/react-query'
import type { ApiError } from '../api/errors'
import { getMeeting, type MeetingDetail } from '../api/meetings'

export const meetingQueryKey = (meetingId: number) => ['meetings', meetingId, 'detail'] as const

/** 회차 상세. 화면이 켜져 있는 동안의 변화는 `useMeetingEvents` 가 같은 캐시에 반영합니다. 다른 앱에 갔다가 화면으로 돌아오면 다시 받습니다(TanStack Query 기본 동작). */
export function useMeeting(meetingId: number) {
  return useQuery<MeetingDetail, ApiError>({
    queryKey: meetingQueryKey(meetingId),
    queryFn: ({ signal }) => getMeeting(meetingId, signal),
  })
}
