import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import type { ApiError } from '../api/errors'
import { createGroup, type CreateMeetingGroupRequest, type MeetingGroup } from '../api/groups'
import { createIdempotencyKey } from '../lib/idempotencyKey'
import { groupsQueryKey } from './useGroups'

/**
 * 그룹 생성. 응답을 못 받아 같은 내용을 다시 보내면 같은 키를 써서 약속이 두 개 만들어지지 않습니다.
 * 내용을 고치면 다른 요청이므로 새 키를 씁니다(같은 키면 서버가 `IDEMPOTENCY_KEY_REUSED` 로 거절).
 */
export function useCreateGroup() {
  const queryClient = useQueryClient()
  const lastAttempt = useRef<{ body: string; key: string } | null>(null)

  return useMutation<MeetingGroup, ApiError, CreateMeetingGroupRequest>({
    mutationFn: async (request) => {
      const body = JSON.stringify(request)
      if (lastAttempt.current?.body !== body) {
        lastAttempt.current = { body, key: createIdempotencyKey() }
      }
      const { data } = await createGroup(request, lastAttempt.current.key)
      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: groupsQueryKey })
    },
  })
}
