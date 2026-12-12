import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../api/client'
import type { ApiError } from '../api/errors'
import type { components } from '../api/generated/schema'
import { meQueryKey } from './useMe'

type UserResponse = components['schemas']['UserResponse']
type ChangeNicknameRequest = components['schemas']['ChangeNicknameRequest']

/** 내 닉네임 변경. 성공하면 응답(바뀐 내 정보)으로 내 정보 캐시를 바꿉니다. */
export function useChangeNickname() {
  const queryClient = useQueryClient()
  return useMutation<UserResponse, ApiError, string>({
    mutationFn: (nickname) => {
      const body: ChangeNicknameRequest = { nickname }
      return apiRequest<UserResponse>('/api/v1/users/me', { method: 'PATCH', body })
    },
    onSuccess: (user) => {
      queryClient.setQueryData(meQueryKey, user)
    },
  })
}
