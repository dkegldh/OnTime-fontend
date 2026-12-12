import { http, HttpResponse } from 'msw'
import type { components } from '../../api/generated/schema'
import { db, issueAccessToken, revokeSession } from '../db'
import {
  accessTokenResponse,
  errorResponse,
  type AccessTokenResponse,
  type ErrorResponse,
} from '../responses'

type LoginCodeRequest = components['schemas']['LoginCodeRequest']

/** 목업에서 이미 쓴 로그인 코드로 취급하는 값. 교환 실패 화면을 확인할 때 씁니다. */
export const MOCK_INVALID_LOGIN_CODE = 'invalid-code'

export const authHandlers = [
  http.post<never, LoginCodeRequest, AccessTokenResponse | ErrorResponse>('/api/v1/auth/token', async ({ request }) => {
    const { code } = await request.json()
    if (!code || code.trim() === '') {
      return errorResponse(400, 'VALIDATION_FAILED', '입력값을 확인해 주세요.')
    }
    if (code === MOCK_INVALID_LOGIN_CODE) {
      return errorResponse(401, 'INVALID_LOGIN_CODE', '로그인 정보가 만료됐어요. 다시 로그인해 주세요.')
    }
    return accessTokenResponse(issueAccessToken())
  }),

  http.post<never, never, AccessTokenResponse | ErrorResponse>('/api/v1/auth/reissue', () => {
    if (!db.session.loggedIn) {
      return errorResponse(401, 'INVALID_REFRESH_TOKEN', '로그인이 만료됐어요. 다시 로그인해 주세요.')
    }
    return accessTokenResponse(issueAccessToken())
  }),

  // 쿠키가 없거나 이미 폐기됐어도 204 입니다(백엔드와 같음).
  http.post('/api/v1/auth/logout', () => {
    revokeSession()
    return new HttpResponse(null, { status: 204 })
  }),
]
