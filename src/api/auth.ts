import { apiRequest, refreshAccessToken } from './client'
import { ApiError } from './errors'
import type { components } from './generated/schema'
import { clearAccessToken, setAccessToken } from './tokenStore'

type LoginCodeRequest = components['schemas']['LoginCodeRequest']
type AccessTokenResponse = components['schemas']['AccessTokenResponse']

/** 소셜 로그인 뒤 받은 1회용 로그인 코드(60초)를 액세스 토큰으로 바꿉니다. 리프레시 토큰은 쿠키로 옵니다. */
export async function exchangeLoginCode(code: string): Promise<void> {
  const body: LoginCodeRequest = { code }
  const response = await apiRequest<AccessTokenResponse>('/api/v1/auth/token', {
    method: 'POST',
    body,
  })
  if (!response?.accessToken) {
    throw ApiError.fromClient(200, 'UNEXPECTED_RESPONSE')
  }
  setAccessToken(response.accessToken)
}

/**
 * 앱 시작 때 부릅니다. 새로고침으로 사라진 메모리 토큰을 리프레시 쿠키로 다시 받습니다.
 * 로그인되어 있지 않으면 false 를 돌려주고 로그인 필요를 알립니다.
 */
export function restoreSession(): Promise<boolean> {
  return refreshAccessToken()
}

/** 리프레시 토큰을 폐기합니다. 요청이 실패해도 이 기기의 메모리 토큰은 버립니다. */
export async function logout(): Promise<void> {
  try {
    await apiRequest<void>('/api/v1/auth/logout', { method: 'POST' })
  } finally {
    clearAccessToken()
  }
}
