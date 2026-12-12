import { useQuery } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { restoreSession } from '../api/auth'
import type { ApiError } from '../api/errors'
import { getAccessToken, subscribeAccessToken } from '../api/tokenStore'

export const sessionQueryKey = ['session'] as const

export type Session =
  | { status: 'checking' }
  | { status: 'authenticated' }
  | { status: 'unauthenticated' }
  | { status: 'error'; error: ApiError; retry: () => void }

/**
 * 로그인 여부. 메모리 토큰이 있으면 로그인 상태입니다.
 * 앱을 처음 열면 리프레시 쿠키로 세션 복구를 한 번 시도하고, 끝날 때까지 'checking' 입니다.
 * 토큰이 지워지면(재발급 실패, 로그아웃) 바로 'unauthenticated' 가 되어 보호된 화면이 로그인으로 보냅니다.
 */
export function useSession(): Session {
  const token = useSyncExternalStore(subscribeAccessToken, getAccessToken)
  const restore = useQuery<boolean, ApiError>({
    queryKey: sessionQueryKey,
    queryFn: restoreSession,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  })

  if (token !== null) return { status: 'authenticated' }
  if (restore.isPending) return { status: 'checking' }
  if (restore.isError) {
    return { status: 'error', error: restore.error, retry: () => void restore.refetch() }
  }
  return { status: 'unauthenticated' }
}
