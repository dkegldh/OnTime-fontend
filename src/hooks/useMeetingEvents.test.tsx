import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MeetingDetail } from '../api/meetings'
import { createQueryClient } from '../api/queryClient'
import { clearAccessToken } from '../api/tokenStore'
import { db, resetMockDb } from '../mocks/db'
import { server } from '../mocks/server'
import { stubEventSource, type FakeEventSource } from '../test/fakeEventSource'
import { renderRoutes } from '../test/renderRoutes'
import { meetingQueryKey } from './useMeeting'

const detailUrl = '/api/v1/meetings/:meetingId'
let sources: FakeEventSource[]

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(() => {
  resetMockDb()
  clearAccessToken()
  sources = stubEventSource()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-18T18:40:00+09:00'))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** 그룹 24의 약속(19:00)을 열고 첫 snapshot 까지 받습니다. */
async function openLive() {
  const queryClient = createQueryClient()
  queryClient.setDefaultOptions({ queries: { retry: false } })
  const result = renderRoutes('/meetings/2400', { queryClient })
  await screen.findByRole('list', { name: '약속 장소로 가는 멤버' })
  await waitFor(() => expect(sources).toHaveLength(1))
  // 내 정보까지 받아야 어느 줄이 나인지 압니다.
  await screen.findByText('나')
  const meeting = queryClient.getQueryData<MeetingDetail>(meetingQueryKey(2400))!
  act(() => sources[0].emit('snapshot', meeting))
  return { ...result, meeting }
}

/** 이벤트를 보내고 화면 갱신까지 기다립니다(TanStack Query 는 갱신을 다음 타이머에 모아 알림). */
const emit = (type: string, data: unknown) =>
  act(async () => {
    sources.at(-1)!.emit(type, data)
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
const moved = (userId: number, version: number) => ({
  userId,
  status: 'MOVING',
  departedAt: '2026-12-18T09:41:00Z',
  arrivedAt: null,
  version,
})
const myStatus = () => screen.getByRole('region', { name: '내 상태' })

describe('회차 상세의 실시간 상태', () => {
  it('연결되면 알려주고, 바뀐 멤버와 내 상태를 바로 보여준다', async () => {
    const { meeting } = await openLive()
    expect(screen.getByRole('status')).toHaveTextContent('실시간 연결됨')

    const me = meeting.attendances.find(({ userId }) => userId === db.user.id)!
    await emit('attendance', moved(me.userId, me.version + 1))
    expect(myStatus()).toHaveTextContent('이동 중18:41 출발')
    expect(screen.queryByRole('button', { name: '출발하기' })).not.toBeInTheDocument()
    expect(screen.getByText('도착 1명, 이동 중 2명, 빠짐 1명')).toBeInTheDocument()

    await emit('meeting', { meetingId: 2400, status: 'ONGOING' })
    expect(screen.getByText('진행 중')).toBeInTheDocument()
  })

  it('이미 반영된 이벤트가 뒤늦게 오면 버린다', async () => {
    const { meeting } = await openLive()
    const me = meeting.attendances.find(({ userId }) => userId === db.user.id)!
    await emit('attendance', moved(me.userId, me.version))
    expect(myStatus()).toHaveTextContent('출발 전')
  })

  it('이벤트보다 먼저 보낸 조회가 늦게 와도 새 상태를 덮지 않는다', async () => {
    const { meeting } = await openLive()
    let answer = () => {}
    const answered = vi.fn()
    server.use(
      http.get(detailUrl, async () => {
        await new Promise<void>((resolve) => (answer = resolve))
        answered()
        return HttpResponse.json(meeting)
      }),
    )
    await userEvent.click(screen.getByRole('button', { name: '새로고침' }))
    expect(screen.getByRole('status')).toHaveTextContent('새로 받고 있어요')

    const me = meeting.attendances.find(({ userId }) => userId === db.user.id)!
    await emit('attendance', moved(me.userId, me.version + 1))
    answer()
    await waitFor(() => expect(answered).toHaveBeenCalled())
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('실시간 연결됨'))
    expect(myStatus()).toHaveTextContent('이동 중')
  })

  it('다시 연결이 거듭 실패하면 알리고 마지막 상태는 남긴다', async () => {
    await openLive()
    act(() => sources[0].fail())
    expect(screen.getByRole('status')).toHaveTextContent('18:40 기준')
    expect(screen.queryByText(/실시간 연결이 끊겨서/)).not.toBeInTheDocument()

    await waitFor(() => expect(sources).toHaveLength(2), { timeout: 2000 })
    act(() => sources[1].fail())
    expect(screen.getByText(/실시간 연결이 끊겨서/)).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: '약속 장소로 가는 멤버' })).getAllByRole('listitem')).toHaveLength(4)
  })

  it('CLOSED 를 받으면 상세를 다시 받아 최종 상태를 보여주고 연결을 끝낸다', async () => {
    await openLive()
    vi.setSystemTime(new Date('2026-12-18T20:00:00+09:00'))
    await emit('meeting', { meetingId: 2400, status: 'CLOSED' })

    expect(await screen.findByText('종료')).toBeInTheDocument()
    await waitFor(() => expect(myStatus()).toHaveTextContent('도착18:10 출발, 18:52 도착'))
    expect(sources).toHaveLength(1)
    expect(sources[0].closed).toBe(true)
    expect(screen.getByRole('status')).toHaveTextContent('20:00 기준')
  })

  it('그룹이 삭제되어 다시 연결할 수 없으면 볼 수 없는 약속 화면으로 바꾼다', async () => {
    await openLive()
    db.groups = db.groups.filter(({ id }) => id !== 24)
    await emit('resync', { meetingId: 2400 })
    expect(await screen.findByRole('heading', { name: '이 약속을 볼 수 없어요' })).toBeInTheDocument()
  })

  it('화면을 떠나면 닫는다', async () => {
    const { router } = await openLive()
    await act(() => router.navigate('/'))
    expect(sources[0].closed).toBe(true)
  })

  it('끝난 약속은 연결하지 않는다', async () => {
    vi.setSystemTime(new Date('2026-12-18T21:00:00+09:00'))
    const requested = vi.fn()
    server.use(http.post(`${detailUrl}/event-tickets`, requested))
    renderRoutes('/meetings/2400')
    expect(await screen.findByText('종료')).toBeInTheDocument()
    await screen.findByText('나')
    expect(requested).not.toHaveBeenCalled()
  })

  it('내 정보를 받기 전에 온 이벤트도 상세를 다시 받아 내 상태를 맞춘다', async () => {
    let answerMe = () => {}
    server.use(
      http.get('/api/v1/users/me', async ({ request }) => {
        if (!request.headers.has('Authorization')) return
        await new Promise<void>((resolve) => (answerMe = resolve))
      }),
    )
    const { queryClient } = renderRoutes('/meetings/2400')
    await waitFor(() => expect(sources).toHaveLength(1))
    const meeting = queryClient.getQueryData<MeetingDetail>(meetingQueryKey(2400))!
    act(() => sources[0].emit('snapshot', meeting))
    db.myAttendances.set(2400, { ...db.user, userId: db.user.id, status: 'MOVING', departedAt: '2026-12-18T09:41:00Z', arrivedAt: null })
    await emit('attendance', moved(db.user.id, 2))

    await waitFor(() => expect(screen.queryByRole('button', { name: '출발하기' })).not.toBeInTheDocument())
    expect(myStatus()).toHaveTextContent('이동 중')
    answerMe()
  })
})
