import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ApiError } from '../api/errors'
import { joinGroup, type JoinGroupRequest, type MeetingGroup } from '../api/groups'
import { groupQueryKey } from './useGroup'
import { groupsQueryKey } from './useGroups'

/** 초대 코드로 그룹 참여 */
export function useJoinGroup() {
  const queryClient = useQueryClient()
  return useMutation<MeetingGroup, ApiError, JoinGroupRequest>({
    mutationFn: joinGroup,
    onSuccess: (group) => {
      queryClient.setQueryData(groupQueryKey(group.id), group)
      void queryClient.invalidateQueries({ queryKey: groupsQueryKey })
    },
    onError: (error) => {
      // 앞선 요청이 응답만 못 받고 성공했을 수 있어, 목록에 새 그룹이 보이도록 다시 받습니다.
      if (error.code === 'ALREADY_MEMBER') void queryClient.invalidateQueries({ queryKey: groupsQueryKey })
    },
  })
}
