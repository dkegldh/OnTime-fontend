import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http } from 'msw'
import { StrictMode } from 'react'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createQueryClient } from '../api/queryClient'
import { clearAccessToken, getAccessToken } from '../api/tokenStore'
import { db, resetMockDb } from '../mocks/db'
import { MOCK_INVALID_LOGIN_CODE } from '../mocks/handlers/auth'
import { server } from '../mocks/server'
import { createAppRoutes } from '../routes'
import { renderRoutes } from '../test/renderRoutes'

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(() => {
  resetMockDb()
  db.session.loggedIn = false
  clearAccessToken()
  sessionStorage.clear()
  window.history.replaceState(null, '', '/')
})

function CurrentLocation() {
  const location = useLocation()
  return <p data-testid="location">{`${location.pathname}${location.search}${location.hash}`}</p>
}

const secretRoute = { path: 'groups/:id', element: <CurrentLocation /> }

/** 토큰 교환·재발급 요청 수를 셉니다. 응답은 원래 목업 핸들러가 합니다. */
function countAuthRequests() {
  const counts = { token: 0, reissue: 0 }
  server.use(
    http.post('/api/v1/auth/token', () => {
      counts.token += 1
    }),
    http.post('/api/v1/auth/reissue', () => {
      counts.reissue += 1
    }),
  )
  return counts
}

describe('로그인 콜백', () => {
  it('코드를 토큰으로 바꾸고 로그인 전에 가려던 주소로 보낸다', async () => {
    const counts = countAuthRequests()
    sessionStorage.setItem('ontime.loginRedirect', '/groups/1?tab=fines#top')
    const { router } = renderRoutes('/oauth/callback?code=abc&newUser=false', { protectedRoutes: [secretRoute] })

    expect(screen.getByRole('status')).toHaveTextContent('로그인하고 있어요.')
    await waitFor(() => expect(router.state.location.pathname).toBe('/groups/1'))
    expect(screen.getByTestId('location')).toHaveTextContent('/groups/1?tab=fines#top')
    expect(getAccessToken()).toBe('mock-access-token-1')
    // 방금 받은 토큰으로 충분하므로 세션 복구(재발급)를 다시 부르지 않습니다.
    expect(counts).toEqual({ token: 1, reissue: 0 })
    expect(sessionStorage.getItem('ontime.loginRedirect')).toBeNull()
  })

  it('저장해 둔 주소가 없으면 홈으로 간다', async () => {
    const { router } = renderRoutes('/oauth/callback?code=abc&newUser=false')

    await screen.findByText('지각대장님, 반가워요.')
    expect(router.state.location.pathname).toBe('/')
  })

  it('앱 밖 주소가 저장돼 있으면 따르지 않고 홈으로 간다', async () => {
    sessionStorage.setItem('ontime.loginRedirect', '//evil.example.com/steal')
    const { router } = renderRoutes('/oauth/callback?code=abc&newUser=false')

    await screen.findByText('지각대장님, 반가워요.')
    expect(router.state.location.pathname).toBe('/')
  })

  it('1회용 코드를 주소창과 방문 기록에서 바로 지운다', async () => {
    window.history.replaceState(null, '', '/oauth/callback?code=abc&newUser=false')
    renderRoutes('/oauth/callback?code=abc&newUser=false')

    await waitFor(() => expect(window.location.search).toBe(''))
    expect(window.location.pathname).toBe('/oauth/callback')
  })

  it('개발 모드(StrictMode)에서도 코드를 한 번만 교환한다', async () => {
    const counts = countAuthRequests()
    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/oauth/callback?code=abc&newUser=false'],
    })
    render(
      <StrictMode>
        <QueryClientProvider client={createQueryClient()}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </StrictMode>,
    )

    await screen.findByText('지각대장님, 반가워요.')
    expect(counts.token).toBe(1)
  })
})

describe('첫 로그인 콜백', () => {
  it('newUser=true 면 닉네임 설정 화면으로 보내고, 가려던 주소를 넘긴다', async () => {
    sessionStorage.setItem('ontime.loginRedirect', '/groups/1?tab=fines')
    const { router } = renderRoutes('/oauth/callback?code=abc&newUser=true', { protectedRoutes: [secretRoute] })

    expect(await screen.findByRole('heading', { name: '모임에서 쓸 닉네임을 정해 주세요' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/onboarding/nickname')
    expect(router.state.location.state).toEqual({ from: { pathname: '/groups/1', search: '?tab=fines', hash: '' } })
    expect(sessionStorage.getItem('ontime.loginRedirect')).toBeNull()
  })
})

describe('로그인 콜백 실패', () => {
  it('소셜 로그인이 실패하면 안내하고 토큰을 요청하지 않는다', async () => {
    const counts = countAuthRequests()
    renderRoutes('/oauth/callback?error=login_failed')

    expect(await screen.findByRole('heading', { name: '로그인하지 못했어요' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('소셜 로그인을 마치지 못했어요. 다시 시도해 주세요.')
    expect(counts.token).toBe(0)
    expect(document.title).toBe('로그인 실패 · OnTime')
  })

  it('코드가 없으면 안내한다', async () => {
    renderRoutes('/oauth/callback')

    expect(await screen.findByRole('alert')).toHaveTextContent('로그인 정보를 받지 못했어요. 다시 시도해 주세요.')
  })

  it('만료되거나 이미 쓴 코드(INVALID_LOGIN_CODE)면 서버 안내를 그대로 보여준다', async () => {
    renderRoutes(`/oauth/callback?code=${MOCK_INVALID_LOGIN_CODE}&newUser=false`)

    expect(await screen.findByRole('alert')).toHaveTextContent('로그인 정보가 만료됐어요. 다시 로그인해 주세요.')
    expect(getAccessToken()).toBeNull()
  })

  it('다시 로그인하기는 가려던 주소를 들고 로그인 화면으로 돌아간다', async () => {
    sessionStorage.setItem('ontime.loginRedirect', '/groups/1?tab=fines')
    const { router } = renderRoutes('/oauth/callback?error=login_failed')

    await userEvent.click(await screen.findByRole('link', { name: '다시 로그인하기' }))

    await screen.findByRole('heading', { name: '로그인' })
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.state).toEqual({ from: { pathname: '/groups/1', search: '?tab=fines', hash: '' } })
  })
})
