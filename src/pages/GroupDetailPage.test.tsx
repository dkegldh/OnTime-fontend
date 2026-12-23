import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../api/queryClient'
import { clearAccessToken } from '../api/tokenStore'
import { db, resetMockDb } from '../mocks/db'
import { server } from '../mocks/server'
import { copyText } from '../platform/clipboard'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../platform/clipboard', () => ({ copyText: vi.fn() }))

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(() => {
  resetMockDb()
  clearAccessToken()
  vi.mocked(copyText).mockReset().mockResolvedValue(true)
  // 한국 시각 2026-12-17 12:00. 타이머는 그대로 둡니다.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-17T03:00:00Z') })
})
afterEach(() => {
  vi.useRealTimers()
})

const detailUrl = '/api/v1/meeting-groups/:groupId'
const membersUrl = '/api/v1/meeting-groups/:groupId/members'
const inviteUrl = '/api/v1/meeting-groups/:groupId/invite-codes'

const errorBody = (status: number, code: string, message: string) => () =>
  HttpResponse.json({ code, message }, { status })

/** 5xx 자동 재시도(지연 포함)를 끄고 상세를 엽니다. */
function renderDetail(groupId: number | string) {
  const queryClient = createQueryClient()
  queryClient.setDefaultOptions({ queries: { retry: false } })
  return renderRoutes(`/groups/${groupId}`, { queryClient })
}

const button = (name: string) => screen.getByRole('button', { name })
const currentCode = () => db.inviteCodes.get(24)?.code ?? '없음'

describe('그룹 상세', () => {
  it('홈에서 그룹을 누르면 일정, 장소, 규칙, 멤버를 보여준다 (일회성, 벌금)', async () => {
    renderRoutes('/')
    await userEvent.click(await screen.findByRole('link', { name: '금요일 저녁 모임' }))

    expect(await screen.findByRole('heading', { level: 1, name: '금요일 저녁 모임' })).toBeInTheDocument()
    expect(document.title).toBe('금요일 저녁 모임 · OnTime')
    const schedule = screen.getByRole('region', { name: '일정과 장소' })
    expect(schedule).toHaveTextContent('12월 18일 (금) 19:00')
    expect(schedule).toHaveTextContent('내일')
    expect(schedule).toHaveTextContent('강남역 11번 출구')

    const rules = screen.getByRole('region', { name: '지각 규칙' })
    expect(rules).toHaveTextContent('지각19:05부터 3,000원')
    expect(rules).toHaveTextContent('결석20:00부터 6,000원')
    expect(rules).toHaveTextContent('200m 안에서')

    const members = await screen.findByRole('list', { name: '멤버' })
    expect(within(members).getAllByRole('listitem')).toHaveLength(4)
    expect(within(members).getAllByRole('listitem')[0]).toHaveTextContent('지각대장방장')
  })

  it('정기 모임은 요일과 기간을, 벌칙 그룹은 금액 대신 횟수를 보여주고, 멤버에게는 초대 코드를 숨긴다', async () => {
    renderDetail(23)

    const schedule = await screen.findByRole('region', { name: '일정과 장소' })
    expect(schedule).toHaveTextContent('매주 월 10:00')
    expect(schedule).toHaveTextContent('12월 7일 (월)부터 2027년 1월 31일 (일)까지')
    const rules = screen.getByRole('region', { name: '지각 규칙' })
    expect(rules).toHaveTextContent('벌칙 1회')
    expect(rules).toHaveTextContent('벌칙 2회')
    expect(rules).toHaveTextContent('다음 모임 커피 사기')
    expect(rules).not.toHaveTextContent('원')
    expect(screen.queryByRole('region', { name: '친구 초대' })).not.toBeInTheDocument()
  })

  it('멤버가 많으면 더 보기로 이어 받는다', async () => {
    renderDetail(23)
    const members = await screen.findByRole('list', { name: '멤버' })
    expect(within(members).getAllByRole('listitem')).toHaveLength(20)

    await userEvent.click(button('멤버 더 보기'))

    await waitFor(() => expect(within(members).getAllByRole('listitem')).toHaveLength(24))
    expect(within(members).getAllByRole('listitem')[20]).toHaveFocus()
    expect(screen.queryByRole('button', { name: '멤버 더 보기' })).not.toBeInTheDocument()
  })
})

describe('상세 에러', () => {
  it.each([
    [404, 'GROUP_NOT_FOUND', '그룹을 찾을 수 없어요.'],
    [403, 'NOT_GROUP_MEMBER', '그룹 멤버만 할 수 있어요.'],
  ])('%i %s 면 서버 문구와 홈으로 가기만 보여준다', async (status, code, message) => {
    server.use(http.get(detailUrl, errorBody(status, code, message)))
    renderDetail(24)

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('link', { name: '홈으로 가기' })).toHaveAttribute('href', '/')
    expect(screen.queryByRole('button', { name: '다시 불러오기' })).not.toBeInTheDocument()
  })

  it('그 밖의 실패는 다시 불러올 수 있다', async () => {
    server.use(http.get(detailUrl, errorBody(500, 'INTERNAL_SERVER_ERROR', '잠시 후 다시 시도해 주세요.'), { once: true }))
    renderDetail(24)

    expect(await screen.findByRole('alert')).toHaveTextContent('잠시 후 다시 시도해 주세요.')
    await userEvent.click(button('다시 불러오기'))
    expect(await screen.findByRole('heading', { level: 1, name: '금요일 저녁 모임' })).toBeInTheDocument()
  })

  it('멤버 목록만 실패하면 그룹 정보는 두고 멤버만 다시 불러온다', async () => {
    server.use(http.get(membersUrl, errorBody(500, 'INTERNAL_SERVER_ERROR', '잠시 후 다시 시도해 주세요.'), { once: true }))
    renderDetail(24)

    expect(await screen.findByRole('alert')).toHaveTextContent('잠시 후 다시 시도해 주세요.')
    expect(screen.getByRole('region', { name: '지각 규칙' })).toBeInTheDocument()
    await userEvent.click(button('멤버 다시 불러오기'))
    expect(await screen.findByRole('list', { name: '멤버' })).toBeInTheDocument()
  })

  it('주소의 그룹 번호가 숫자가 아니면 페이지 없음을 보여준다', async () => {
    renderDetail('abc')
    expect(await screen.findByRole('heading', { name: '페이지를 찾을 수 없어요' })).toBeInTheDocument()
  })
})

describe('초대 코드', () => {
  async function openAndCreate() {
    const result = renderDetail(24)
    await userEvent.click(await screen.findByRole('button', { name: '초대 코드 만들기' }))
    await screen.findByText(/까지 쓸 수 있어요/)
    return result
  }

  it('누르기 전에 이전 코드가 막힌다고 알리고, 만들면 코드와 만료 일시를 보여주고 복사한다', async () => {
    renderDetail(24)
    expect(await screen.findByText('이미 보낸 코드가 있으면 그 코드는 바로 쓸 수 없게 돼요.')).toBeInTheDocument()

    await userEvent.click(button('초대 코드 만들기'))

    expect(await screen.findByText(/까지 쓸 수 있어요/)).toHaveTextContent('12월 24일 (목) 12:00까지 쓸 수 있어요.')
    // 직접 선택해도 코드만 잡히도록, 숨은 라벨은 코드 글자 밖에 있습니다.
    const code = screen.getByText(currentCode())
    expect(code).toHaveTextContent(new RegExp(`^${currentCode()}$`))
    expect(code.parentElement).toHaveFocus()

    await userEvent.click(button('복사'))
    expect(copyText).toHaveBeenCalledExactlyOnceWith(currentCode())
    await screen.findByText('초대 코드를 복사했어요.')
    expect(screen.getByRole('status')).toHaveTextContent('초대 코드를 복사했어요.')
  })

  it('복사하지 못하면 직접 복사하도록 안내한다', async () => {
    vi.mocked(copyText).mockResolvedValue(false)
    await openAndCreate()
    await userEvent.click(button('복사'))
    expect(await screen.findByText(/길게 눌러 직접 복사해 주세요/)).toBeInTheDocument()
  })

  it('새로 만들 때는 한 번 더 확인하고, 그대로 두면 코드를 바꾸지 않는다', async () => {
    await openAndCreate()
    const first = currentCode()

    await userEvent.click(button('코드 새로 만들기'))
    expect(screen.getByText(/바로 쓸 수 없게/)).toHaveFocus()
    await userEvent.click(button('그대로 두기'))
    expect(currentCode()).toBe(first)
    expect(button('코드 새로 만들기')).toHaveFocus()

    await userEvent.click(button('코드 새로 만들기'))
    await userEvent.click(button('새로 만들기'))
    await waitFor(() => expect(currentCode()).not.toBe(first))
    expect(await screen.findByText(currentCode())).toBeInTheDocument()
    expect(screen.queryByText(first)).not.toBeInTheDocument()
  })

  it('다른 화면에 다녀와도 코드가 남고, 브라우저 저장소에는 남기지 않는다', async () => {
    const { router } = await openAndCreate()
    await router.navigate('/')
    await screen.findByRole('heading', { level: 1, name: '내 그룹' })
    await router.navigate('/groups/24')

    expect(await screen.findByText(currentCode())).toBeInTheDocument()
    expect(JSON.stringify([{ ...localStorage }, { ...sessionStorage }])).not.toContain(currentCode())
  })

  it('CONCURRENT_UPDATE 면 서버 문구를 보여주고 다시 누를 수 있다', async () => {
    const message = '다른 요청과 동시에 바뀌었어요. 다시 시도해 주세요.'
    server.use(http.post(inviteUrl, errorBody(409, 'CONCURRENT_UPDATE', message), { once: true }))
    renderDetail(24)

    await userEvent.click(await screen.findByRole('button', { name: '초대 코드 만들기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    await userEvent.click(button('초대 코드 만들기'))
    expect(await screen.findByText(currentCode())).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('발급하다 GROUP_NOT_FOUND 면 상세를 다시 받아 볼 수 없는 그룹으로 바꾼다', async () => {
    renderDetail(24)
    await screen.findByRole('button', { name: '초대 코드 만들기' })
    db.groups = db.groups.filter(({ id }) => id !== 24)

    await userEvent.click(button('초대 코드 만들기'))

    expect(await screen.findByRole('heading', { name: '이 그룹을 볼 수 없어요' })).toBeInTheDocument()
  })
})
