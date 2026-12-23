import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { clearAccessToken } from '../api/tokenStore'
import { MOCK_EXPIRED_INVITE_CODE, MOCK_INVITE_CODE } from '../mocks/data/friendInvites'
import { db, resetMockDb } from '../mocks/db'
import { server } from '../mocks/server'
import { renderRoutes } from '../test/renderRoutes'

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(() => {
  resetMockDb()
  clearAccessToken()
})

const joinUrl = '/api/v1/meeting-groups/members'

async function openPage() {
  const result = renderRoutes('/groups/join')
  return { ...result, input: await screen.findByRole('textbox', { name: '초대 코드' }) }
}

const submit = () => userEvent.click(screen.getByRole('button', { name: '참여하기' }))

/** 로그인된 참여 요청의 본문을 모읍니다. 응답은 원래 핸들러가 합니다. */
function recordRequests() {
  const bodies: unknown[] = []
  server.use(
    http.post(joinUrl, async ({ request }) => {
      if (request.headers.has('Authorization')) bodies.push(await request.clone().json())
    }),
  )
  return bodies
}

describe('초대 코드로 그룹 참여', () => {
  it('홈에서 들어와 참여하면 그룹 상세에서 한 번 안내하고, 목록에도 보인다', async () => {
    const { router } = renderRoutes('/')
    await userEvent.click(await screen.findByRole('link', { name: '초대 코드로 참여' }))
    expect(screen.getByRole('heading', { level: 1, name: '초대 코드로 참여' })).toBeInTheDocument()
    expect(screen.getByText(/참여하면 그룹의 지각 규칙이 바로 적용돼요/)).toBeInTheDocument()

    await userEvent.type(screen.getByRole('textbox', { name: '초대 코드' }), MOCK_INVITE_CODE)
    await submit()

    expect(await screen.findByRole('heading', { level: 1, name: '주말 등산 모임' })).toBeInTheDocument()
    expect(screen.getByText(/에 참여했어요/)).toBeInTheDocument()
    // 새 화면의 처음부터 읽도록 공통 틀이 본문으로 포커스를 옮깁니다.
    expect(screen.getByRole('main')).toHaveFocus()
    expect(screen.getByRole('region', { name: '지각 규칙' })).toBeInTheDocument()
    await waitFor(() => expect(router.state.location).toMatchObject({ pathname: '/groups/25', state: null }))

    // 입력 화면은 기록에 남지 않아, 뒤로 가면 홈입니다.
    await router.navigate(-1)
    expect(await screen.findByRole('link', { name: '주말 등산 모임' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })

  it('붙여넣은 코드의 공백과 소문자를 정리해 엔터로 보내고, 주소와 저장소에 남기지 않는다', async () => {
    const bodies = recordRequests()
    const { input, router } = await openPage()
    await userEvent.click(input)
    await userEvent.paste('  k7mq2xpa ')
    await userEvent.keyboard('{Enter}')

    await screen.findByText(/에 참여했어요/)
    expect(bodies).toEqual([{ inviteCode: MOCK_INVITE_CODE }])
    const traces = JSON.stringify([router.state.location, { ...localStorage }, { ...sessionStorage }])
    expect(traces.toUpperCase()).not.toContain(MOCK_INVITE_CODE)
  })

  it.each([
    ['   ', '초대 코드를 입력해 주세요.'],
    ['초대 코드 K7MQ2XPA', '초대 코드는 영문과 숫자로만 되어 있어요. 코드만 골라 입력해 주세요.'],
  ])('보내기 전에 알 수 있는 문제는 요청 없이 안내한다 (%s)', async (text, message) => {
    const bodies = recordRequests()
    const { input } = await openPage()
    await userEvent.type(input, text)
    await submit()

    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(input).toHaveFocus()
    expect(input).toBeInvalid()
    expect(input).toHaveAccessibleDescription(expect.stringContaining(message))
    expect(bodies).toEqual([])

    // 같은 문제로 다시 눌러도 스크린 리더가 새로 읽도록 안내를 새로 그립니다.
    const firstAlert = screen.getByRole('alert')
    await submit()
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('alert')).not.toBe(firstAlert)
  })

  it.each([
    ['ZZZZZZZZ', '초대 코드를 찾을 수 없어요.'],
    [MOCK_EXPIRED_INVITE_CODE, '만료된 초대 코드예요. 새 코드를 받아 주세요.'],
  ])('%s 코드 에러면 서버 문구를 입력칸에 연결하고, 고치면 다시 참여할 수 있다', async (code, message) => {
    const { input } = await openPage()
    await userEvent.type(input, code)
    await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(input).toHaveValue(code)
    expect(input).toHaveFocus()
    expect(input).toBeInvalid()
    expect(input).toHaveAccessibleDescription(expect.stringContaining(message))

    await userEvent.clear(input)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await userEvent.type(input, MOCK_INVITE_CODE)
    await submit()
    expect(await screen.findByText(/에 참여했어요/)).toBeInTheDocument()
  })

  it('ALREADY_MEMBER 면 내 그룹으로 가는 링크를 함께 보여준다', async () => {
    db.inviteCodes.set(24, { code: 'MYGRPCDE', expiresAt: new Date(Date.now() + 60_000).toISOString() })
    const { input } = await openPage()
    await userEvent.type(input, 'MYGRPCDE')
    await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent('이미 참여한 그룹이에요.')
    expect(screen.getByRole('link', { name: '내 그룹에서 보기' })).toHaveAttribute('href', '/')
  })

  it('연결에 실패하면 코드를 남겨 두고 다시 시도할 수 있다', async () => {
    const { input } = await openPage()
    // 로그인 재발급 전의 첫 요청이 아니라, 참여 요청 자체가 끊긴 상황입니다.
    server.use(http.post(joinUrl, () => HttpResponse.error(), { once: true }))
    await userEvent.type(input, MOCK_INVITE_CODE)
    await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent('서버에 연결하지 못했어요.')
    expect(input).toHaveValue(MOCK_INVITE_CODE)
    expect(input).toBeValid()
    await submit()
    expect(await screen.findByText(/에 참여했어요/)).toBeInTheDocument()
  })

  it('요청 중에는 다시 눌러도 한 번만 보낸다', async () => {
    let count = 0
    server.use(
      http.post(joinUrl, async () => {
        count += 1
        await delay(100)
      }),
    )
    const { input } = await openPage()
    await userEvent.type(input, MOCK_INVITE_CODE)
    await submit()
    const pending = screen.getByRole('button', { name: '참여하고 있어요' })
    expect(pending).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('참여하고 있어요.')
    await userEvent.click(pending)

    await screen.findByText(/에 참여했어요/)
    expect(count).toBe(1)
  })
})
