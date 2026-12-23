import { useQuery } from '@tanstack/react-query'
import type { ApiError } from '../api/errors'
import { getGroup, type MeetingGroup } from '../api/groups'

export const groupQueryKey = (groupId: number) => ['meeting-groups', groupId, 'detail'] as const

/** 그룹 상세 */
export function useGroup(groupId: number) {
  return useQuery<MeetingGroup, ApiError>({
    queryKey: groupQueryKey(groupId),
    queryFn: ({ signal }) => getGroup(groupId, signal),
  })
}
