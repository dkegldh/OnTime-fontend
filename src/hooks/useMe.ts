import { useQuery } from '@tanstack/react-query'
import { apiRequest } from '../api/client'
import type { ApiError } from '../api/errors'
import type { components } from '../api/generated/schema'

type UserResponse = components['schemas']['UserResponse']

export const meQueryKey = ['users', 'me'] as const

export function useMe() {
  return useQuery<UserResponse, ApiError>({
    queryKey: meQueryKey,
    queryFn: ({ signal }) => apiRequest<UserResponse>('/api/v1/users/me', { signal }),
  })
}
