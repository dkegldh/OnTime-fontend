import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ApiError } from '../api/errors'
import { issueInviteCode, type InviteCode } from '../api/groups'
import { groupQueryKey } from './useGroup'

const inviteCodeQueryKey = (groupId: number) => ['meeting-groups', groupId, 'invite-code'] as const

/** 지금 화면의 그룹 정보가 서버와 달라졌다는 뜻이라, 상세를 다시 받아야 하는 에러 */
const STALE_GROUP_CODES: ReadonlySet<string> = new Set(['OWNER_ONLY', 'NOT_GROUP_MEMBER', 'GROUP_NOT_FOUND'])

/**
 * 초대 코드 발급. 만든 코드를 다시 조회하는 API 가 없어서, 앱이 떠 있는 동안만 메모리 캐시에 둡니다.
 * 새로고침하면 사라지고, 로그아웃하면 다른 캐시와 함께 지워집니다. 브라우저 저장소에는 남기지 않습니다.
 */
export function useInviteCode(groupId: number) {
  const queryClient = useQueryClient()
  const { data: inviteCode } = useQuery<InviteCode>({
    queryKey: inviteCodeQueryKey(groupId),
    queryFn: skipToken,
    staleTime: Infinity,
    gcTime: Infinity,
  })
  const issue = useMutation<InviteCode, ApiError>({
    mutationFn: () => issueInviteCode(groupId),
    onSuccess: (created) => {
      queryClient.setQueryData(inviteCodeQueryKey(groupId), created)
    },
    onError: (error) => {
      if (STALE_GROUP_CODES.has(error.code)) {
        void queryClient.invalidateQueries({ queryKey: groupQueryKey(groupId) })
      }
    },
  })
  return { inviteCode, issue }
}
