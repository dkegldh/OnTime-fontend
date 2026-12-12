import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_LOGIN_CODE, socialLoginUrl } from '../api/auth'
import { clearAccessToken } from '../api/tokenStore'
import { db, resetMockDb } from '../mocks/db'
import { server } from '../mocks/server'
import { renderRoutes } from '../test/renderRoutes'

/** jsdom 은 페이지 이동을 못 하므로 링크 기본 동작만 막습니다. React 의 onClick 은 그대로 돕니다. */
const preventNavigation = (event: MouseEvent) => event.preventDefault()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  server.resetHandlers()
  vi.unstubAllEnvs()
  window.removeEventListener('click', preventNavigation)
})
afterAll(() => server.close())
beforeEach(() => {
  resetMockDb()
  db.session.loggedIn = false
  clearAccessToken()
  sessionStorage.clear()
  window.addEventListener('click', preventNavigation)
})

describe('socialLoginUrl', () => {
  it('API 주소가 있으면 백엔드의 소셜 로그인 시작 주소다', () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.ontime.example')

    expect(socialLoginUrl('google')).toBe('https://api.ontime.example/oauth2/authorization/google')
    expect(socialLoginUrl('kakao')).toBe('https://api.ontime.example/oauth2/authorization/kakao')
  })

  it('목업 모드(API 주소 없음)면 바로 콜백으로 간다', () => {
    vi.stubEnv('VITE_API_BASE_URL', '')

    expect(socialLoginUrl('kakao')).toBe(`/oauth/callback?code=${MOCK_LOGIN_CODE}&newUser=false`)
  })
})

describe('로그인 화면', () => {
  it('서비스 이름, 한 줄 소개, 카카오·구글 로그인을 보여준다', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.ontime.example')
    renderRoutes('/login')

    expect(await screen.findByRole('heading', { level: 1, name: 'OnTime' })).toBeInTheDocument()
    expect(screen.getByText('누가 출발했는지 함께 보고, 늦으면 정해 둔 벌금이 자동으로 매겨져요.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '카카오 로그인' })).toHaveAttribute(
      'href',
      'https://api.ontime.example/oauth2/authorization/kakao',
    )
    expect(screen.getByRole('link', { name: 'Google 계정으로 로그인' })).toHaveAttribute(
      'href',
      'https://api.ontime.example/oauth2/authorization/google',
    )
    expect(document.title).toBe('로그인 · OnTime')
  })

  it('예시 노선은 예시라고 밝히고, 상태를 색이 아닌 글자로도 알려준다', async () => {
    renderRoutes('/login')

    const route = await screen.findByRole('list', { name: '예시: 약속 장소로 가는 친구들' })
    const stops = within(route).getAllByRole('listitem')
    expect(stops.map((stop) => stop.textContent)).toEqual([
      '민지출발 전',
      '지수이동 중08:41',
      '서연도착08:55',
      '강남역 11번 출구약속09:00',
    ])
    expect(screen.getByText('예시')).toBeInTheDocument()
  })

  it('로그인 버튼을 누르면 가려던 주소를 남겨 둔다', async () => {
    renderRoutes('/groups/1?tab=fines', { protectedRoutes: [{ path: 'groups/:id', element: <p>그룹</p> }] })

    await userEvent.click(await screen.findByRole('link', { name: '카카오 로그인' }))

    expect(sessionStorage.getItem('ontime.loginRedirect')).toBe('/groups/1?tab=fines')
  })
})
