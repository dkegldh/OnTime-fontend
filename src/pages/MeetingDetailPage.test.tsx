import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../api/queryClient'
import { clearAccessToken } from '../api/tokenStore'
import { resetMockDb } from '../mocks/db'
import { server } from '../mocks/server'
import { renderRoutes } from '../test/renderRoutes'

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(() => {
  resetMockDb()
  clearAccessToken()
  vi.useFakeTimers({ toFake: ['Date'] })
})
afterEach(() => {
  vi.useRealTimers()
})

const detailUrl = '/api/v1/meetings/:meetingId'
const meetingsUrl = '/api/v1/meeting-groups/:groupId/meetings'
const errorBody = (status: number, code: string, message: string) => () =>
  HttpResponse.json({ code, message }, { status })

/** 한국 시각을 정하고, 5xx 자동 재시도(지연 포함)를 끈 채 화면을 엽니다. */
function openAt(koreanTime: string, path: string) {
  vi.setSystemTime(new Date(`${koreanTime}:00+09:00`))
  const queryClient = createQueryClient()
  queryClient.setDefaultOptions({ queries: { retry: false } })
  return renderRoutes(path, { queryClient })
}

const findRoute = () => screen.findByRole('list', { name: '약속 장소로 가는 멤버' })
const rowsOf = (list: HTMLElement) => within(list).getAllByRole('listitem').map((row) => row.textContent)

describe('회차 상세', () => {
  it('시작 전: 일정, 장소, 규칙, 내 상태와 멤버를 보여준다 (벌금)', async () => {
    openAt('2026-12-17T12:00', '/meetings/2400')

    expect(await screen.findByRole('heading', { level: 1, name: '금요일 저녁 모임' })).toBeInTheDocument()
    expect(document.title).toBe('12월 18일 (금) 약속, 금요일 저녁 모임 · OnTime')
    expect(screen.getByText('시작 전')).toBeInTheDocument()
    const schedule = screen.getByRole('region', { name: '일정과 장소' })
    expect(schedule).toHaveTextContent('12월 18일 (금) 19:00내일')
    expect(schedule).toHaveTextContent('강남역 11번 출구')
    expect(screen.getByRole('region', { name: '내 상태' })).toHaveTextContent('출발 전')
    const rules = screen.getByRole('region', { name: '지각 규칙' })
    expect(rules).toHaveTextContent('지각19:05부터 3,000원')
    expect(rules).toHaveTextContent('결석20:00부터 6,000원')

    const route = await findRoute()
    await waitFor(() => expect(rowsOf(route)[0]).toBe('지각대장나출발 전'))
    expect(rowsOf(route)).toHaveLength(5)
    expect(rowsOf(route).at(-1)).toBe('강남역 11번 출구약속19:00')
    expect(screen.queryByRole('list', { name: '참석하지 않는 멤버' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '그룹으로' })).toHaveAttribute('href', '/groups/24')
  })

  it('진행 중: 도착에 가까운 순서로 상태와 출발·도착 시각을 보여주고, 빠진 멤버는 따로 둔다', async () => {
    openAt('2026-12-14T10:20', '/meetings/2301')

    const rows = rowsOf(await findRoute())
    expect(screen.getByText('진행 중')).toBeInTheDocument()
    // 지각은 출발 시각이 있는지로 오는 중인지 나눕니다.
    expect(rows[0]).toMatch(/지각, 출발 전$/)
    expect(rows).toContain('정시도착09:40 출발지각, 이동 중')
    expect(screen.getByText('도착 10명, 이동 중 5명, 출발 전 5명, 빠짐 4명')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '내 상태' })).toHaveTextContent('규칙: 10:05부터 지각, 벌칙 1회')
    expect(rows).toContain('뛰는중09:15 출발도착09:50')
    expect(rows).toContain('지하철2호선09:45 출발지각 도착10:05')
    expect(rows.indexOf('정시도착09:40 출발지각, 이동 중')).toBeLessThan(
      rows.indexOf('지하철2호선09:45 출발지각 도착10:05'),
    )
    // 먼저 도착한 사람이 약속 장소에 더 가깝습니다.
    expect(rows.indexOf('지하철2호선09:45 출발지각 도착10:05')).toBeLessThan(rows.indexOf('뛰는중09:15 출발도착09:50'))
    const away = screen.getByRole('list', { name: '참석하지 않는 멤버' })
    for (const row of rowsOf(away)) expect(row).toMatch(/빠짐$/)
  })

  it('이동 중인 멤버의 출발 시각을 보여준다', async () => {
    openAt('2026-12-18T18:40', '/meetings/2400')
    expect(rowsOf(await findRoute())).toContain('정시도착18:20 출발이동 중')
  })

  it('종료: 내 도착 시각과 결석한 멤버를 보여준다', async () => {
    openAt('2026-12-18T21:00', '/meetings/2400')

    await findRoute()
    expect(screen.getByText('종료')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('region', { name: '내 상태' })).toHaveTextContent('도착18:10 출발, 18:52 도착'),
    )
    expect(rowsOf(screen.getByRole('list', { name: '참석하지 않는 멤버' }))).toEqual(['뛰는중결석', '지하철2호선빠짐'])
  })

  it('유예가 지나도 서버가 READY 라고 하면 지각으로 앞질러 바꾸지 않는다', async () => {
    openAt('2026-12-17T12:00', '/meetings/2400')
    await findRoute()
    vi.setSystemTime(new Date('2026-12-18T19:06:00+09:00'))
    server.use(http.get(detailUrl, errorBody(500, 'INTERNAL_SERVER_ERROR', '잠시 후 다시 시도해 주세요.')))

    await userEvent.click(screen.getByRole('button', { name: '새로고침' }))

    await screen.findByRole('alert')
    expect(screen.getByRole('region', { name: '내 상태' })).toHaveTextContent('출발 전')
  })

  it('시작한 뒤 참여해 myStatus 가 null 이면 참석 기록이 없다고 안내한다 (벌칙)', async () => {
    openAt('2026-12-17T12:00', '/meetings/2300')

    expect(await screen.findByText(/이 약속에는 참석 기록이 없어요/)).toBeInTheDocument()
    expect(within(await findRoute()).queryByText('나')).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: '지각 규칙' })).toHaveTextContent('벌칙 2회')
  })

  it('새로고침하면 새 상태를 받고, 실패하면 마지막 상태를 남긴다', async () => {
    openAt('2026-12-17T12:00', '/meetings/2400')
    await findRoute()
    expect(screen.getByRole('status')).toHaveTextContent('12:00 기준')

    vi.setSystemTime(new Date('2026-12-18T21:00:00+09:00'))
    await userEvent.click(screen.getByRole('button', { name: '새로고침' }))
    expect(await screen.findByText('종료')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('21:00 기준')

    server.use(http.get(detailUrl, errorBody(500, 'INTERNAL_SERVER_ERROR', '잠시 후 다시 시도해 주세요.')))
    await userEvent.click(screen.getByRole('button', { name: '새로고침' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('마지막으로 받은 상태를 보여주고 있어요.')
    expect(screen.getByText('종료')).toBeInTheDocument()
  })

  it.each([
    [404, 'MEETING_NOT_FOUND', '약속을 찾을 수 없어요.'],
    [403, 'NOT_GROUP_MEMBER', '그룹 멤버만 할 수 있어요.'],
  ])('%i %s 면 서버 문구와 홈으로 가기만 보여준다', async (status, code, message) => {
    server.use(http.get(detailUrl, errorBody(status, code, message)))
    openAt('2026-12-17T12:00', '/meetings/2400')

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('link', { name: '홈으로 가기' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '다시 불러오기' })).not.toBeInTheDocument()
  })

  it('처음부터 받지 못하면 다시 불러올 수 있고, 번호가 이상하면 페이지 없음을 보여준다', async () => {
    server.use(http.get(detailUrl, errorBody(500, 'INTERNAL_SERVER_ERROR', '잠시 후 다시 시도해 주세요.'), { once: true }))
    const { router } = openAt('2026-12-17T12:00', '/meetings/2400')
    await userEvent.click(await screen.findByRole('button', { name: '다시 불러오기' }))
    expect(await findRoute()).toBeInTheDocument()

    await router.navigate('/meetings/abc')
    expect(await screen.findByRole('heading', { name: '페이지를 찾을 수 없어요' })).toBeInTheDocument()
  })
})

describe('그룹 상세의 회차 목록', () => {
  it('진행 중인 회차와 다음 회차를 먼저 보여주고, 펼쳐서 다른 회차로 들어간다', async () => {
    const { router } = openAt('2026-12-14T10:20', '/groups/23')

    const list = await screen.findByRole('list', { name: '회차' })
    expect(rowsOf(list)).toEqual([
      '12월 14일 (월) 10:00 진행 중, 나는 지각',
      '12월 21일 (월) 10:00 시작 전, 나는 출발 전',
    ])

    await userEvent.click(screen.getByRole('button', { name: '다른 회차 6개 보기' }))
    // 지금 회차는 제자리에 두고, 나머지를 아래에 붙입니다.
    expect(rowsOf(list)).toHaveLength(2)
    expect(rowsOf(screen.getByRole('list', { name: '다음 회차' }))).toHaveLength(5)
    const past = screen.getByRole('list', { name: '지난 회차' })
    expect(rowsOf(past)).toEqual(['12월 7일 (월) 10:00 종료, 내 참석 기록 없음'])
    expect(screen.getByRole('button', { name: '접기' })).toHaveAttribute('aria-expanded', 'true')

    await userEvent.click(within(past).getByRole('link'))
    expect(await screen.findByText(/이 약속에는 참석 기록이 없어요/)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/meetings/2300')
  })

  it('회차가 여러 페이지면 끝까지 이어 받는다', async () => {
    const queries: string[] = []
    const page = (id: number, hasNext: boolean) => ({
      items: [{ id, meetingAt: '2026-12-18T10:00:00Z', status: 'CLOSED', placeName: '강남역', myStatus: 'ARRIVED' }],
      nextCursor: hasNext ? id : null,
      hasNext,
    })
    server.use(
      http.get(meetingsUrl, ({ request }) => {
        if (!request.headers.has('Authorization')) return
        const { search, searchParams } = new URL(request.url)
        queries.push(search)
        return HttpResponse.json(searchParams.has('cursor') ? page(8, false) : page(7, true))
      }),
    )
    openAt('2026-12-17T12:00', '/groups/23')

    expect(await screen.findByRole('button', { name: '다른 회차 1개 보기' })).toBeInTheDocument()
    expect(queries).toEqual(['?size=50', '?cursor=7&size=50'])
  })

  it('회차 목록만 실패하면 그룹 정보는 두고 회차만 다시 불러온다', async () => {
    server.use(http.get(meetingsUrl, errorBody(500, 'INTERNAL_SERVER_ERROR', '잠시 후 다시 시도해 주세요.'), { once: true }))
    openAt('2026-12-17T12:00', '/groups/24')

    await userEvent.click(await screen.findByRole('button', { name: '참석 현황 다시 불러오기' }))
    expect(screen.getByRole('region', { name: '지각 규칙' })).toBeInTheDocument()
    expect(rowsOf(await screen.findByRole('list', { name: '참석 현황' }))).toEqual([
      '멤버 현황 보기 시작 전, 나는 출발 전',
    ])
  })
})
