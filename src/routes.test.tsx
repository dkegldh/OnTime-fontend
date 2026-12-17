import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useLocation } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearAccessToken, setAccessToken } from './api/tokenStore'
import { db, resetMockDb, revokeSession } from './mocks/db'
import { server } from './mocks/server'
import { renderRoutes } from './test/renderRoutes'

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
afterAll(() => server.close())
beforeEach(() => {
  resetMockDb()
  clearAccessToken()
})

function loggedOut() {
  db.session.loggedIn = false
}

function CurrentLocation() {
  const location = useLocation()
  return <p data-testid="location">{`${location.pathname}${location.search}${location.hash}`}</p>
}

describe('세션 복구', () => {
  it('복구하는 동안 확인 중이라고 알린다', async () => {
    renderRoutes('/')

    expect(screen.getByRole('status')).toHaveTextContent('로그인 정보를 확인하고 있어요.')
    await screen.findByText('금요일 저녁 모임')
  })

  it('리프레시 쿠키로 복구되면 홈에 머문다', async () => {
    const { router } = renderRoutes('/')

    await screen.findByText('금요일 저녁 모임')
    expect(router.state.location.pathname).toBe('/')
    expect(document.title).toBe('내 그룹 · OnTime')
  })

  it('로그인되어 있지 않으면 로그인 화면으로 보낸다', async () => {
    loggedOut()
    const { router } = renderRoutes('/')

    await screen.findByRole('heading', { name: '로그인' })
    expect(router.state.location.pathname).toBe('/login')
    expect(document.title).toBe('로그인 · OnTime')
  })

  it('서버에 닿지 못하면 안내와 다시 시도 버튼을 보여주고, 다시 시도해 복구한다', async () => {
    server.use(http.post('/api/v1/auth/reissue', () => HttpResponse.error(), { once: true }))
    renderRoutes('/')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.')

    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }))

    await screen.findByText('금요일 저녁 모임')
  })
})

describe('로그인 필요', () => {
  it('서버가 세션을 끊어 재발급이 실패하면 로그인 화면으로 보낸다', async () => {
    const { router, queryClient } = renderRoutes('/')
    await screen.findByText('금요일 저녁 모임')

    revokeSession()
    await act(() => queryClient.invalidateQueries({ queryKey: ['meeting-groups', 'mine'] }))

    await screen.findByRole('heading', { name: '로그인' })
    expect(router.state.location.pathname).toBe('/login')
  })

  it('로그아웃하면 로그인 화면으로 가고 사용자 데이터 캐시(그룹 목록)를 지운다', async () => {
    const { router, queryClient } = renderRoutes('/')
    await screen.findByText('금요일 저녁 모임')

    await userEvent.click(screen.getByRole('button', { name: '로그아웃' }))

    await screen.findByRole('heading', { name: '로그인' })
    expect(router.state.location.pathname).toBe('/login')
    expect(queryClient.getQueryData(['meeting-groups', 'mine'])).toBeUndefined()
  })

  it('로그인하면 원래 가려던 주소(쿼리, 해시 포함)로 돌아간다', async () => {
    loggedOut()
    const { router } = renderRoutes('/secret?tab=fines#top', {
      protectedRoutes: [{ path: 'secret', element: <CurrentLocation /> }],
    })
    await screen.findByRole('heading', { name: '로그인' })

    act(() => setAccessToken('mock-access-token-99'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/secret'))
    expect(screen.getByTestId('location')).toHaveTextContent('/secret?tab=fines#top')
  })

  it('이미 로그인됐는데 로그인 화면을 열면 홈으로 보낸다', async () => {
    const { router } = renderRoutes('/login')

    await screen.findByText('금요일 저녁 모임')
    expect(router.state.location.pathname).toBe('/')
  })
})

describe('화면 전환', () => {
  it('처음 열 때는 포커스를 옮기지 않고, 화면이 바뀌면 본문으로 옮긴다', async () => {
    const { router } = renderRoutes('/')
    await screen.findByText('금요일 저녁 모임')
    expect(screen.getByRole('main')).not.toHaveFocus()

    await act(() => router.navigate('/no-such-page'))

    await screen.findByRole('heading', { name: '페이지를 찾을 수 없어요' })
    expect(screen.getByRole('main')).toHaveFocus()
  })
})

describe('없는 주소와 에러', () => {
  it('없는 주소는 로그인 여부와 관계없이 404 화면이다', async () => {
    loggedOut()
    renderRoutes('/no-such-page')

    expect(await screen.findByRole('heading', { name: '페이지를 찾을 수 없어요' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '홈으로 가기' })).toHaveAttribute('href', '/')
  })

  it('화면을 그리다 예외가 나면 레이아웃 안에서 에러 화면을 보여준다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    function Broken(): never {
      throw new Error('boom')
    }
    renderRoutes('/broken', { publicRoutes: [{ path: 'broken', element: <Broken /> }] })

    expect(await screen.findByRole('heading', { name: '화면을 보여주지 못했어요' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '본문 바로가기' })).toHaveAttribute('href', '#main')
  })
})
