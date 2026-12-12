import { HttpResponse } from 'msw'
import type { components } from '../api/generated/schema'
import { db } from './db'

type ErrorCode = components['schemas']['ErrorCode']
export type ErrorResponse = components['schemas']['ErrorResponse']
export type AccessTokenResponse = components['schemas']['AccessTokenResponse']

/** 백엔드와 같은 `{ code, message }` 에러 응답 */
export function errorResponse(status: number, code: ErrorCode, message: string) {
  return HttpResponse.json<ErrorResponse>({ code, message }, { status })
}

export const unauthorized = () => errorResponse(401, 'UNAUTHORIZED', '로그인이 필요해요.')

/** Authorization 헤더가 지금 유효한 목업 토큰이 아니면 401 응답을, 맞으면 null 을 돌려줍니다. */
export function requireAuth(request: Request) {
  const token = db.session.accessToken
  const valid = token !== null && request.headers.get('Authorization') === `Bearer ${token}`
  return valid ? null : unauthorized()
}

const ACCESS_TOKEN_TTL_MS = 30 * 60 * 1000

export function accessTokenResponse(accessToken: string) {
  return HttpResponse.json<AccessTokenResponse>({
    accessToken,
    accessTokenExpiresAt: new Date(Date.now() + ACCESS_TOKEN_TTL_MS).toISOString(),
  })
}
