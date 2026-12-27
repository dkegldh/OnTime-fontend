import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { exchangeLoginCode, logout, restoreSession } from './auth'
import { apiCreate, apiRequest } from './client'
import { ApiError } from './errors'
import { clearAccessToken, getAccessToken, onAuthRequired, setAccessToken } from './tokenStore'

const api = (path: string) => `${window.location.origin}${path}`

const ME = api('/api/v1/users/me')
const REISSUE = api('/api/v1/auth/reissue')

const unauthorized = () =>
  HttpResponse.json({ code: 'UNAUTHORIZED', message: '로그인이 필요해요.' }, { status: 401 })
const invalidRefreshToken = () =>
  HttpResponse.json(
    { code: 'INVALID_REFRESH_TOKEN', message: '로그인이 만료됐어요. 다시 로그인해 주세요.' },
    { status: 401 },
  )
const tokenResponse = (accessToken: string) =>
  HttpResponse.json({ accessToken, accessTokenExpiresAt: '2026-12-12T10:30:00Z' })

/** 유효한 토큰일 때만 200, 아니면 401 을 주는 내 정보 API */
const meAcceptingToken = (validToken: string) =>
  http.get(ME, ({ request }) =>
    request.headers.get('Authorization') === `Bearer ${validToken}`
      ? HttpResponse.json({ id: 1, nickname: '지각왕' })
      : unauthorized(),
  )

const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
afterAll(() => server.close())
beforeEach(() => clearAccessToken())

/** Node 의 Request 는 credentials 를 보존하지 않아, fetch 에 넘긴 값을 직접 확인합니다. */
function spyFetchCredentials() {
  const spy = vi.spyOn(globalThis, 'fetch')
  return {
    credentialsFor(path: string): RequestCredentials | undefined {
      const call = spy.mock.calls.find(([input]) => String(input) === api(path))
      return call?.[1]?.credentials
    },
    restore: () => spy.mockRestore(),
  }
}

async function captureError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ApiError) return error
    throw error
  }
  throw new Error('요청이 실패해야 하는데 성공했습니다.')
}

describe('요청', () => {
  it('메모리 토큰을 Authorization 헤더로 보내고 JSON 응답을 돌려준다', async () => {
    setAccessToken('access-1')
    server.use(meAcceptingToken('access-1'))

    await expect(apiRequest('/api/v1/users/me')).resolves.toEqual({ id: 1, nickname: '지각왕' })
  })

  it('쿼리 값 중 null, undefined 는 보내지 않는다', async () => {
    let receivedQuery = ''
    server.use(
      http.get(api('/api/v1/meeting-groups'), ({ request }) => {
        receivedQuery = new URL(request.url).search
        return HttpResponse.json({ items: [], nextCursor: null, hasNext: false })
      }),
    )

    await apiRequest('/api/v1/meeting-groups', { query: { size: 20, cursor: undefined } })

    expect(receivedQuery).toBe('?size=20')
  })

  it('204 응답은 undefined 를 돌려준다', async () => {
    server.use(http.delete(api('/api/v1/meeting-groups/1'), () => new HttpResponse(null, { status: 204 })))

    await expect(apiRequest('/api/v1/meeting-groups/1', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('생성 API 는 본문과 Location 헤더를 돌려준다', async () => {
    server.use(
      http.post(api('/api/v1/meeting-groups'), () =>
        HttpResponse.json(
          { id: 7 },
          { status: 201, headers: { Location: '/api/v1/meeting-groups/7' } },
        ),
      ),
    )

    await expect(apiCreate('/api/v1/meeting-groups', { body: { name: '스터디' } })).resolves.toEqual({
      data: { id: 7 },
      location: '/api/v1/meeting-groups/7',
    })
  })
})

describe('에러 변환', () => {
  it('{ code, message } 응답을 서버 ApiError 로 바꾼다', async () => {
    server.use(
      http.get(api('/api/v1/meeting-groups/9'), () =>
        HttpResponse.json({ code: 'GROUP_NOT_FOUND', message: '그룹을 찾을 수 없어요.' }, { status: 404 }),
      ),
    )

    const error = await captureError(apiRequest('/api/v1/meeting-groups/9'))

    expect(error).toMatchObject({
      status: 404,
      code: 'GROUP_NOT_FOUND',
      message: '그룹을 찾을 수 없어요.',
      fromServer: true,
    })
  })

  it('본문이 없는 에러 응답은 클라이언트 공통 안내로 바꾼다', async () => {
    server.use(http.get(ME, () => new HttpResponse(null, { status: 406 })))

    const error = await captureError(apiRequest('/api/v1/users/me'))

    expect(error).toMatchObject({ status: 406, code: 'UNEXPECTED_RESPONSE', fromServer: false })
    expect(error.message).toBe('요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.')
  })

  it('형식이 다른 에러 본문(Spring 기본 에러)도 클라이언트 공통 안내로 바꾼다', async () => {
    server.use(
      http.get(ME, () =>
        HttpResponse.json({ timestamp: '2026-12-12T00:00:00Z', status: 500, error: 'Internal Server Error' }, { status: 500 }),
      ),
    )

    const error = await captureError(apiRequest('/api/v1/users/me'))

    expect(error).toMatchObject({ status: 500, code: 'UNEXPECTED_RESPONSE', fromServer: false })
  })

  it('서버에 닿지 못하면 NETWORK_ERROR 로 바꾼다', async () => {
    server.use(http.get(ME, () => HttpResponse.error()))

    const error = await captureError(apiRequest('/api/v1/users/me'))

    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR', fromServer: false })
    expect(error.message).toBe('서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.')
  })
})

describe('401 → 재발급 → 재요청', () => {
  it('401 이면 재발급하고 새 토큰으로 원래 요청을 다시 보낸다', async () => {
    setAccessToken('expired')
    server.use(meAcceptingToken('access-2'), http.post(REISSUE, () => tokenResponse('access-2')))
    const fetchSpy = spyFetchCredentials()

    await expect(apiRequest('/api/v1/users/me')).resolves.toEqual({ id: 1, nickname: '지각왕' })
    expect(getAccessToken()).toBe('access-2')
    expect(fetchSpy.credentialsFor('/api/v1/auth/reissue')).toBe('include')
    fetchSpy.restore()
  })

  it('동시에 여러 요청이 401 이어도 재발급 요청은 한 번만 보낸다', async () => {
    setAccessToken('expired')
    let reissueCount = 0
    server.use(
      meAcceptingToken('access-2'),
      http.post(REISSUE, async () => {
        reissueCount += 1
        await new Promise((resolve) => setTimeout(resolve, 20))
        return tokenResponse('access-2')
      }),
    )

    const results = await Promise.all([
      apiRequest('/api/v1/users/me'),
      apiRequest('/api/v1/users/me'),
      apiRequest('/api/v1/users/me'),
    ])

    expect(reissueCount).toBe(1)
    expect(results).toHaveLength(3)
    results.forEach((result) => expect(result).toEqual({ id: 1, nickname: '지각왕' }))
  })

  it('재발급이 끝난 뒤 도착한 옛 토큰의 401 은 재발급 없이 새 토큰으로 다시 보낸다', async () => {
    setAccessToken('expired')
    let reissueCount = 0
    let releaseSlowRequest: () => void = () => {}
    const slowRequestGate = new Promise<void>((resolve) => {
      releaseSlowRequest = resolve
    })
    server.use(
      http.get(api('/api/v1/slow'), async ({ request }) => {
        if (request.headers.get('Authorization') === 'Bearer expired') {
          await slowRequestGate
          return unauthorized()
        }
        return HttpResponse.json({ ok: true })
      }),
      meAcceptingToken('access-2'),
      http.post(REISSUE, () => {
        reissueCount += 1
        return tokenResponse('access-2')
      }),
    )

    const slow = apiRequest('/api/v1/slow')
    await apiRequest('/api/v1/users/me')
    releaseSlowRequest()

    await expect(slow).resolves.toEqual({ ok: true })
    expect(reissueCount).toBe(1)
  })

  it('다른 탭이 재발급하는 동안에는 기다렸다가 보낸다 (진 탭의 401 이 이긴 탭의 새 쿠키를 지우지 않게)', async () => {
    let tail: Promise<unknown> = Promise.resolve()
    const request = vi.fn((_name: string, callback: () => Promise<unknown>) => {
      const result = tail.then(callback)
      tail = result
      return result
    })
    vi.stubGlobal('navigator', { locks: { request } })
    let finishOtherTab = () => {}
    void request('ontime:reissue', () => new Promise<void>((resolve) => (finishOtherTab = resolve)))
    let reissued = 0
    server.use(
      http.post(REISSUE, () => {
        reissued += 1
        return tokenResponse('access-2')
      }),
    )

    const restored = restoreSession()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(reissued).toBe(0)

    finishOtherTab()
    await expect(restored).resolves.toBe(true)
    expect(reissued).toBe(1)
    expect(request.mock.calls.map(([name]) => name)).toEqual(['ontime:reissue', 'ontime:reissue'])
    vi.unstubAllGlobals()
  })

  it('재발급 401 은 한 번만 다시 시도한다 (다른 탭이 먼저 rotation 한 경우)', async () => {
    setAccessToken('expired')
    let reissueCount = 0
    server.use(
      meAcceptingToken('access-3'),
      http.post(REISSUE, () => {
        reissueCount += 1
        return reissueCount === 1 ? invalidRefreshToken() : tokenResponse('access-3')
      }),
    )

    await expect(apiRequest('/api/v1/users/me')).resolves.toEqual({ id: 1, nickname: '지각왕' })
    expect(reissueCount).toBe(2)
  })

  it('재발급이 두 번 실패하면 토큰을 지우고 로그인 필요를 알리며, 원래 요청은 다시 보내지 않는다', async () => {
    setAccessToken('expired')
    let reissueCount = 0
    let meCount = 0
    server.use(
      http.get(ME, () => {
        meCount += 1
        return unauthorized()
      }),
      http.post(REISSUE, () => {
        reissueCount += 1
        return invalidRefreshToken()
      }),
    )
    const authRequired = vi.fn()
    const unsubscribe = onAuthRequired(authRequired)

    const error = await captureError(apiRequest('/api/v1/users/me'))
    unsubscribe()

    expect(error).toMatchObject({ status: 401, code: 'UNAUTHORIZED', fromServer: true })
    expect(reissueCount).toBe(2)
    expect(meCount).toBe(1)
    expect(getAccessToken()).toBeNull()
    expect(authRequired).toHaveBeenCalledTimes(1)
  })

  it('재발급 뒤 다시 보낸 요청도 401 이면 더 재발급하지 않고 에러를 돌려준다', async () => {
    setAccessToken('expired')
    let reissueCount = 0
    server.use(
      http.get(ME, () => unauthorized()),
      http.post(REISSUE, () => {
        reissueCount += 1
        return tokenResponse('access-2')
      }),
    )

    const error = await captureError(apiRequest('/api/v1/users/me'))

    expect(error).toMatchObject({ status: 401, code: 'UNAUTHORIZED' })
    expect(reissueCount).toBe(1)
  })

  it('재발급이 네트워크 오류면 로그인 상태를 건드리지 않고 에러를 돌려준다', async () => {
    setAccessToken('expired')
    server.use(
      http.get(ME, () => unauthorized()),
      http.post(REISSUE, () => HttpResponse.error()),
    )
    const authRequired = vi.fn()
    const unsubscribe = onAuthRequired(authRequired)

    const error = await captureError(apiRequest('/api/v1/users/me'))
    unsubscribe()

    expect(error).toMatchObject({ code: 'NETWORK_ERROR' })
    expect(getAccessToken()).toBe('expired')
    expect(authRequired).not.toHaveBeenCalled()
  })
})

describe('인증 API', () => {
  it('로그인 코드를 토큰으로 바꿔 메모리에 저장한다', async () => {
    setAccessToken('stale')
    let receivedBody: unknown
    let authorization: string | null = 'not-checked'
    server.use(
      http.post(api('/api/v1/auth/token'), async ({ request }) => {
        receivedBody = await request.json()
        authorization = request.headers.get('Authorization')
        return tokenResponse('access-1')
      }),
    )
    const fetchSpy = spyFetchCredentials()

    await exchangeLoginCode('login-code')

    expect(receivedBody).toEqual({ code: 'login-code' })
    expect(fetchSpy.credentialsFor('/api/v1/auth/token')).toBe('include')
    expect(authorization).toBeNull()
    expect(getAccessToken()).toBe('access-1')
    fetchSpy.restore()
  })

  it('로그인 코드 교환의 401 은 재발급하지 않고 서버 에러를 그대로 돌려준다', async () => {
    let reissueCount = 0
    server.use(
      http.post(api('/api/v1/auth/token'), () =>
        HttpResponse.json(
          { code: 'INVALID_LOGIN_CODE', message: '로그인 정보가 만료됐어요. 다시 로그인해 주세요.' },
          { status: 401 },
        ),
      ),
      http.post(REISSUE, () => {
        reissueCount += 1
        return tokenResponse('never')
      }),
    )

    const error = await captureError(exchangeLoginCode('used-code'))

    expect(error).toMatchObject({ status: 401, code: 'INVALID_LOGIN_CODE' })
    expect(reissueCount).toBe(0)
    expect(getAccessToken()).toBeNull()
  })

  it('앱 시작 때 리프레시 쿠키로 토큰을 다시 받는다', async () => {
    server.use(http.post(REISSUE, () => tokenResponse('restored')))

    await expect(restoreSession()).resolves.toBe(true)
    expect(getAccessToken()).toBe('restored')
  })

  it('로그아웃하면 메모리 토큰을 버린다', async () => {
    setAccessToken('access-1')
    server.use(http.post(api('/api/v1/auth/logout'), () => new HttpResponse(null, { status: 204 })))

    await logout()

    expect(getAccessToken()).toBeNull()
  })

  it('로그아웃 요청이 실패해도 메모리 토큰은 버린다', async () => {
    setAccessToken('access-1')
    server.use(http.post(api('/api/v1/auth/logout'), () => HttpResponse.error()))

    await expect(logout()).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
    expect(getAccessToken()).toBeNull()
  })
})
