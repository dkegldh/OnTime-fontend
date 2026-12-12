import { useMutation, useQueryClient } from '@tanstack/react-query'
import { logout } from '../api/auth'
import type { ApiError } from '../api/errors'
import { sessionQueryKey } from './useSession'

/** 로그아웃. 성공·실패와 관계없이 메모리 토큰과 사용자 데이터 캐시를 지웁니다. */
export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation<void, ApiError>({
    mutationFn: logout,
    onSettled: () => {
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== sessionQueryKey[0],
      })
    },
  })
}
