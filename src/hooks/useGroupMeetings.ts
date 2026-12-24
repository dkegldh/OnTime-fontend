import { useQuery } from '@tanstack/react-query'
import type { ApiError } from '../api/errors'
import { listAllGroupMeetings, type MeetingSummary } from '../api/meetings'

/** 그룹의 모든 회차(오래된 순서) */
export function useGroupMeetings(groupId: number) {
  return useQuery<MeetingSummary[], ApiError>({
    queryKey: ['meeting-groups', groupId, 'meetings'],
    queryFn: ({ signal }) => listAllGroupMeetings(groupId, signal),
  })
}
