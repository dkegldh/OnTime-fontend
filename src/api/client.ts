import type { components } from './generated/schema'
import { ApiError, isErrorResponse } from './errors'
import {
  clearAccessToken,
  getAccessToken,
  notifyAuthRequired,
  setAccessToken,
} from './tokenStore'

type AccessTokenResponse = components['schemas']['AccessTokenResponse']

/** 토큰 교환·재발급·로그아웃. 리프레시 쿠키를 주고받고, 401 이어도 재발급하지 않습니다. */
const AUTH_PATH_PREFIX = '/api/v1/auth/'
const REISSUE_PATH = '/api/v1/auth/reissue'

/** 재발급 401 은 다른 탭이 먼저 rotation 했을 수 있어 한 번 더 시도합니다(백엔드 README). */
const REISSUE_MAX_ATTEMPTS = 2

type QueryValue = string | number | boolean | null | undefined

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  /** JSON 으로 보낼 본문 */
  body?: unknown
  /** 값이 null, undefined 인 항목은 보내지 않습니다. */
  query?: Record<string, QueryValue>
  /** 추가로 보낼 헤더(예: `Idempotency-Key`). 재발급 뒤 다시 보낼 때도 그대로 붙습니다. */
  headers?: Record<string, string>
  signal?: AbortSignal
}

export interface CreatedResponse<T> {
  data: T
  /** 새 리소스 주소(`Location` 헤더). 없으면 null */
  location: string | null
}

/** 응답 본문을 돌려줍니다. 204 처럼 본문이 없으면 undefined 입니다. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await sendWithAuth(path, options)
  return readSuccessBody<T>(response)
}

/** 생성 API(201)용. 본문과 함께 `Location` 헤더를 돌려줍니다. */
export async function apiCreate<T>(
  path: string,
  options: RequestOptions = {},
): Promise<CreatedResponse<T>> {
  const response = await sendWithAuth(path, { method: 'POST', ...options })
  const data = await readSuccessBody<T>(response)
  return { data, location: response.headers.get('Location') }
}

let refreshInFlight: Promise<boolean> | null = null

/**
 * 리프레시 쿠키로 액세스 토큰을 다시 받습니다. 동시에 여러 번 불려도 재발급 요청은 하나만 보냅니다.
 * - 성공: 메모리 토큰을 바꾸고 true
 * - 재발급 401 이 두 번: 메모리 토큰을 지우고 로그인 필요를 알린 뒤 false
 * - 그 밖의 실패(네트워크, 5xx): ApiError 를 던집니다. 로그인 상태는 건드리지 않습니다.
 */
export function refreshAccessToken(): Promise<boolean> {
  refreshInFlight ??= withReissueLock(reissueWithRetry).finally(() => {
    refreshInFlight = null
  })
  return refreshInFlight
}

/**
 * 재발급을 탭끼리 차례로 합니다. 리프레시 토큰은 1회용이고 서버가 재발급 401 에 쿠키 삭제를 함께 보내서,
 * 동시에 재발급하면 진 탭의 응답이 이긴 탭의 새 쿠키까지 지워 모든 탭이 로그아웃됩니다.
 * Web Locks 가 없으면(https 나 localhost 가 아닌 주소 등) 그냥 보냅니다.
 */
function withReissueLock(reissue: () => Promise<boolean>): Promise<boolean> {
  return 'locks' in navigator ? navigator.locks.request('ontime:reissue', reissue) : reissue()
}

async function reissueWithRetry(): Promise<boolean> {
  for (let attempt = 1; attempt <= REISSUE_MAX_ATTEMPTS; attempt++) {
    const response = await send(REISSUE_PATH, { method: 'POST' }, null)
    if (response.ok) {
      const body = await readSuccessBody<AccessTokenResponse>(response)
      if (!body?.accessToken) {
        throw ApiError.fromClient(response.status, 'UNEXPECTED_RESPONSE')
      }
      setAccessToken(body.accessToken)
      return true
    }
    if (response.status !== 401) {
      throw await toApiError(response)
    }
  }
  clearAccessToken()
  notifyAuthRequired()
  return false
}

async function sendWithAuth(path: string, options: RequestOptions): Promise<Response> {
  if (isAuthPath(path)) {
    return send(path, options, null)
  }
  const usedToken = getAccessToken()
  const response = await send(path, options, usedToken)
  if (response.status !== 401) {
    return response
  }
  // 기다리는 동안 다른 요청이 이미 토큰을 바꿨으면 재발급 없이 새 토큰으로 다시 보냅니다.
  const currentToken = getAccessToken()
  const refreshed =
    (currentToken !== null && currentToken !== usedToken) || (await refreshAccessToken())
  if (!refreshed) {
    return response
  }
  // 원래 요청은 한 번만 다시 보냅니다. 그래도 401 이면 그대로 에러로 돌려줍니다.
  return send(path, options, getAccessToken())
}

async function send(path: string, options: RequestOptions, token: string | null): Promise<Response> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  try {
    return await fetch(buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: isAuthPath(path) ? 'include' : 'same-origin',
      signal: options.signal,
    })
  } catch (error) {
    if (options.signal?.aborted) {
      throw error
    }
    throw ApiError.fromClient(0, 'NETWORK_ERROR')
  }
}

/** API 주소. `EventSource` 처럼 `apiRequest` 를 쓸 수 없는 연결에만 직접 씁니다. */
export function buildUrl(path: string, query: RequestOptions['query']): string {
  const base = (import.meta.env.VITE_API_BASE_URL || window.location.origin).replace(/\/+$/, '')
  const url = new URL(base + path)
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== null && value !== undefined) {
        url.searchParams.set(key, String(value))
      }
    }
  }
  return url.toString()
}

function isAuthPath(path: string): boolean {
  return path.startsWith(AUTH_PATH_PREFIX)
}

async function readSuccessBody<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw await toApiError(response)
  }
  const text = await response.text()
  if (text === '') {
    return undefined as T
  }
  try {
    return JSON.parse(text) as T
  } catch {
    throw ApiError.fromClient(response.status, 'UNEXPECTED_RESPONSE')
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  let body: unknown
  try {
    body = JSON.parse(await response.text())
  } catch {
    body = undefined
  }
  return isErrorResponse(body)
    ? ApiError.fromServer(response.status, body)
    : ApiError.fromClient(response.status, 'UNEXPECTED_RESPONSE')
}
