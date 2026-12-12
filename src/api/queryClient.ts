import { QueryClient } from '@tanstack/react-query'
import { isApiError } from './errors'

const MAX_QUERY_RETRIES = 2

/** 4xx 는 다시 보내도 결과가 같으므로 자동 재시도하지 않습니다. 네트워크 오류와 5xx 만 재시도합니다. */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (isApiError(error) && error.status >= 400 && error.status < 500) {
    return false
  }
  return failureCount < MAX_QUERY_RETRIES
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetryQuery },
      mutations: { retry: false },
    },
  })
}
