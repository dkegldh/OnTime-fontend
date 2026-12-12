import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useLocation } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { clearAccessToken } from '../api/tokenStore'
import { db, resetMockDb } from '../mocks/db'
import { server } from '../mocks/server'
import { renderRoutes } from '../test/renderRoutes'

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(() => {
  resetMockDb()
  clearAccessToken()
  sessionStorage.clear()
})

function CurrentLocation() {
  const location = useLocation()
  return <p data-testid="location">{`${location.pathname}${location.search}`}</p>
}

const secretRoute = { path: 'groups/:id', element: <CurrentLocation /> }
const fromGroup = { from: { pathname: '/groups/1', search: '?tab=fines', hash: '' } }

function renderNicknamePage(state: unknown = fromGroup) {
  const result = renderRoutes('/onboarding/nickname', { protectedRoutes: [secretRoute] })
  // 콜백이 넘기는 state 를 흉내 냅니다.
  void result.router.navigate('/onboarding/nickname', { replace: true, state })
  return result
}

/** PATCH 요청 본문을 모읍니다. 응답은 원래 목업 핸들러가 합니다. */
function capturePatches() {
  const bodies: unknown[] = []
  server.use(
    http.patch('/api/v1/users/me', async ({ request }) => {
      bodies.push(await request.clone().json())
    }),
  )
  return bodies
}

describe('닉네임 설정', () => {
  it('서버에 저장된 소셜 닉네임을 미리 채우고 미리보기에 보여준다', async () => {
    renderNicknamePage()

    const input = await screen.findByRole('textbox', { name: '닉네임' })
    expect(input).toHaveValue('지각대장')
    expect(screen.getByRole('list', { name: '약속 노선에 보이는 모습' })).toHaveTextContent('지각대장')
    expect(document.title).toBe('닉네임 설정 · OnTime')
  })

  it('저장하면 내 정보를 바꾸고 가려던 주소로 간다', async () => {
    const bodies = capturePatches()
    const { router, queryClient } = renderNicknamePage()

    const input = await screen.findByRole('textbox', { name: '닉네임' })
    await userEvent.clear(input)
    await userEvent.type(input, '정시도착')
    expect(screen.getByRole('list', { name: '약속 노선에 보이는 모습' })).toHaveTextContent('정시도착')
    await userEvent.click(screen.getByRole('button', { name: '이 닉네임으로 시작하기' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/groups/1'))
    expect(screen.getByTestId('location')).toHaveTextContent('/groups/1?tab=fines')
    expect(bodies).toEqual([{ nickname: '정시도착' }])
    expect(db.user.nickname).toBe('정시도착')
    expect(queryClient.getQueryData(['users', 'me'])).toMatchObject({ nickname: '정시도착' })
  })

  it('가려던 주소가 없으면 저장 뒤 홈으로 간다', async () => {
    const { router } = renderNicknamePage(null)

    await userEvent.click(await screen.findByRole('button', { name: '이 닉네임으로 시작하기' }))

    await screen.findByText('지각대장님, 반가워요.')
    expect(router.state.location.pathname).toBe('/')
  })

  it('그대로 쓰면 저장 요청 없이 가려던 주소로 간다', async () => {
    const bodies = capturePatches()
    const { router } = renderNicknamePage()

    await userEvent.click(await screen.findByRole('button', { name: '원래 닉네임 그대로 쓸게요' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/groups/1'))
    expect(bodies).toEqual([])
  })

  it('비었거나 20자를 넘으면 저장 버튼을 막고 안내한다', async () => {
    renderNicknamePage()
    const input = await screen.findByRole('textbox', { name: '닉네임' })
    const submit = screen.getByRole('button', { name: '이 닉네임으로 시작하기' })

    await userEvent.clear(input)
    await userEvent.type(input, '   ')
    expect(submit).toBeDisabled()

    await userEvent.clear(input)
    await userEvent.type(input, '가'.repeat(21))
    expect(submit).toBeDisabled()
    expect(input).toHaveAccessibleDescription('20자를 넘었어요. 지금 21자예요.')

    // 이모지 20개는 20자입니다.
    await userEvent.clear(input)
    await userEvent.type(input, '😀'.repeat(20))
    expect(submit).toBeEnabled()
  })

  it('서버가 거절하면(VALIDATION_FAILED) 서버 안내를 그대로 보여주고 머문다', async () => {
    server.use(
      http.patch('/api/v1/users/me', () =>
        HttpResponse.json({ code: 'VALIDATION_FAILED', message: '입력값을 확인해 주세요.' }, { status: 400 }),
      ),
    )
    const { router } = renderNicknamePage()

    const input = await screen.findByRole('textbox', { name: '닉네임' })
    await userEvent.click(screen.getByRole('button', { name: '이 닉네임으로 시작하기' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('입력값을 확인해 주세요.')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription(expect.stringContaining('입력값을 확인해 주세요.'))
    expect(router.state.location.pathname).toBe('/onboarding/nickname')

    // 다시 고치기 시작하면 이전 에러는 지웁니다.
    await userEvent.type(input, '!')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('내 정보를 못 불러오면 안내하고 다시 불러올 수 있다', async () => {
    let fail = true
    server.use(
      http.get('/api/v1/users/me', () => {
        if (fail) {
          return HttpResponse.json(
            { code: 'INTERNAL_SERVER_ERROR', message: '일시적인 오류가 생겼어요. 잠시 후 다시 시도해 주세요.' },
            { status: 500 },
          )
        }
      }),
    )
    const { queryClient } = renderNicknamePage()
    // 5xx 자동 재시도(1초, 2초 대기)를 끄고 실패 화면을 바로 봅니다.
    queryClient.setDefaultOptions({ queries: { retry: false } })

    expect(await screen.findByRole('alert')).toHaveTextContent('일시적인 오류가 생겼어요. 잠시 후 다시 시도해 주세요.')
    fail = false
    await userEvent.click(screen.getByRole('button', { name: '다시 불러오기' }))
    expect(await screen.findByRole('textbox', { name: '닉네임' })).toHaveValue('지각대장')
  })
})
