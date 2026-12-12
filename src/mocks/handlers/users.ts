import { http, HttpResponse } from 'msw'
import type { components } from '../../api/generated/schema'
import { db } from '../db'
import { errorResponse, requireAuth, type ErrorResponse } from '../responses'

type UserResponse = components['schemas']['UserResponse']
type ChangeNicknameRequest = components['schemas']['ChangeNicknameRequest']

const NICKNAME_MAX_LENGTH = 20

export const userHandlers = [
  http.get<never, never, UserResponse | ErrorResponse>('/api/v1/users/me', ({ request }) => {
    return requireAuth(request) ?? HttpResponse.json<UserResponse>(db.user)
  }),

  http.patch<never, ChangeNicknameRequest, UserResponse | ErrorResponse>('/api/v1/users/me', async ({ request }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    // 백엔드 규칙을 단순하게 흉내 냅니다: 앞뒤 공백을 지운 뒤 1~20자(코드 포인트).
    // 길이 초과는 백엔드처럼 공통 문구로 거절합니다(필드별 문구 없음).
    const nickname = (await request.json()).nickname?.trim() ?? ''
    if (nickname === '' || [...nickname].length > NICKNAME_MAX_LENGTH) {
      return errorResponse(400, 'VALIDATION_FAILED', '입력값을 확인해 주세요.')
    }
    db.user = { ...db.user, nickname }
    return HttpResponse.json<UserResponse>(db.user)
  }),
]
