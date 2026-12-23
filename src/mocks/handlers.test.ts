import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { exchangeLoginCode, logout, restoreSession } from '../api/auth'
import { apiRequest } from '../api/client'
import { searchPlaces } from '../api/places'
import { ApiError } from '../api/errors'
import type { components } from '../api/generated/schema'
import { clearAccessToken, getAccessToken } from '../api/tokenStore'
import { resetMockDb } from './db'
import { MOCK_INVALID_LOGIN_CODE } from './handlers/auth'
import { MOCK_UNAVAILABLE_PLACE_QUERY } from './handlers/places'
import { server } from './server'

type UserResponse = components['schemas']['UserResponse']

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(() => {
  resetMockDb()
  clearAccessToken()
})

const getMe = () => apiRequest<UserResponse>('/api/v1/users/me')
const changeNickname = (nickname: string) =>
  apiRequest<UserResponse>('/api/v1/users/me', { method: 'PATCH', body: { nickname } })

async function captureError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ApiError) return error
    throw error
  }
  throw new Error('요청이 실패해야 하는데 성공했습니다.')
}

describe('목업 인증', () => {
  it('토큰 없이 부르면 401 → 재발급 → 재요청으로 내 정보를 받는다 (로그인된 상태로 시작)', async () => {
    await expect(getMe()).resolves.toEqual({ id: 1, nickname: '지각대장', profileImageUrl: null })
    expect(getAccessToken()).toBe('mock-access-token-1')
  })

  it('재발급하면 이전 토큰은 더 쓸 수 없다', async () => {
    await restoreSession()
    const firstToken = getAccessToken()
    await restoreSession()

    const response = await fetch(`${window.location.origin}/api/v1/users/me`, {
      headers: { Authorization: `Bearer ${firstToken}` },
    })

    expect(response.status).toBe(401)
  })

  it('로그아웃하면 재발급이 실패하고 보호된 API 는 401 이다', async () => {
    await restoreSession()
    await logout()

    await expect(restoreSession()).resolves.toBe(false)
    const error = await captureError(getMe())
    expect(error).toMatchObject({ status: 401, code: 'UNAUTHORIZED', fromServer: true })
  })

  it('로그아웃 뒤 로그인 코드를 교환하면 다시 로그인된다', async () => {
    await logout()

    await exchangeLoginCode('mock-login-code')

    await expect(getMe()).resolves.toMatchObject({ nickname: '지각대장' })
  })

  it('이미 쓴 로그인 코드는 INVALID_LOGIN_CODE 다', async () => {
    const error = await captureError(exchangeLoginCode(MOCK_INVALID_LOGIN_CODE))

    expect(error).toMatchObject({ status: 401, code: 'INVALID_LOGIN_CODE' })
  })
})

describe('목업 내 정보', () => {
  it('닉네임을 바꾸면 앞뒤 공백을 지워 저장하고 이후 조회에도 반영된다', async () => {
    await expect(changeNickname('  약속지킴이  ')).resolves.toMatchObject({ nickname: '약속지킴이' })
    await expect(getMe()).resolves.toMatchObject({ nickname: '약속지킴이' })
  })

  it('이모지는 1자로 세어 20자까지 허용한다', async () => {
    await expect(changeNickname('⏰'.repeat(20))).resolves.toMatchObject({ nickname: '⏰'.repeat(20) })
  })

  it('비었거나 20자를 넘는 닉네임은 VALIDATION_FAILED 와 사유별 문구로 거절되고 바뀌지 않는다', async () => {
    const empty = await captureError(changeNickname('   '))
    const tooLong = await captureError(changeNickname('가'.repeat(21)))

    expect(empty).toMatchObject({ status: 400, code: 'VALIDATION_FAILED', message: '닉네임을 입력해 주세요.' })
    expect(tooLong).toMatchObject({
      status: 400,
      code: 'VALIDATION_FAILED',
      message: '닉네임은 20자까지 쓸 수 있어요.',
    })
    await expect(getMe()).resolves.toMatchObject({ nickname: '지각대장' })
  })
})

describe('목업 그룹 목록', () => {
  type GroupPage = components['schemas']['CursorResponseMeetingGroupSummary']
  const listGroups = (query: Record<string, number | undefined> = {}) =>
    apiRequest<GroupPage>('/api/v1/meeting-groups', { query })

  it('id 내림차순으로 기본 20개를 주고, nextCursor 로 이어 받는다', async () => {
    const first = await listGroups()
    expect(first.items).toHaveLength(20)
    expect(first.items.map((group) => group.id)).toEqual([...first.items.map((group) => group.id)].sort((a, b) => b - a))
    expect(first).toMatchObject({ hasNext: true, nextCursor: first.items[19].id })

    const second = await listGroups({ cursor: first.nextCursor ?? undefined })
    expect(second.items.every((group) => group.id < (first.nextCursor ?? 0))).toBe(true)
    expect(second).toMatchObject({ hasNext: false, nextCursor: null })
  })

  it('size 가 1~50 밖이면 VALIDATION_FAILED 다', async () => {
    expect(await captureError(listGroups({ size: 0 }))).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' })
    expect(await captureError(listGroups({ size: 51 }))).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' })
  })
})

describe('목업 장소 검색', () => {
  it('이름이나 주소로 찾고 출처 문구를 함께 준다', async () => {
    const byName = await searchPlaces({ query: '  코엑스 ' })
    const byAddress = await searchPlaces({ query: '판교역로 166' })

    expect(byName.items).toEqual([expect.objectContaining({ name: '코엑스' })])
    expect(byAddress.items).toEqual([expect.objectContaining({ name: '카카오 판교 아지트' })])
    expect(byName.attribution).toBe('© OpenStreetMap contributors')
  })

  it('가게 지점명은 실제처럼 결과가 없다(에러가 아님)', async () => {
    await expect(searchPlaces({ query: '스타벅스 강남점' })).resolves.toMatchObject({ items: [] })
  })

  it('size 만큼만 주고, 검색어나 size 가 범위 밖이면 VALIDATION_FAILED 다', async () => {
    expect((await searchPlaces({ query: '강남역', size: 2 })).items).toHaveLength(2)
    for (const params of [{ query: '   ' }, { query: '가'.repeat(101) }, { query: '강남역', size: 11 }]) {
      expect(await captureError(searchPlaces(params))).toMatchObject({ status: 400, code: 'VALIDATION_FAILED' })
    }
  })

  it('외부 검색 실패는 503 PLACE_SEARCH_UNAVAILABLE 다', async () => {
    const error = await captureError(searchPlaces({ query: MOCK_UNAVAILABLE_PLACE_QUERY }))
    expect(error).toMatchObject({ status: 503, code: 'PLACE_SEARCH_UNAVAILABLE' })
  })
})
