import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../api/queryClient'
import { clearAccessToken } from '../api/tokenStore'
import { db, resetMockDb } from '../mocks/db'
import { server } from '../mocks/server'
import { readCurrentLocation, type LocationResult } from '../platform/location'
import { renderRoutes } from '../test/renderRoutes'

vi.mock('../platform/location', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../platform/location')>()),
  readCurrentLocation: vi.fn(),
}))

const PLACE: LocationResult = { ok: true, latitude: 37.4979, longitude: 127.0276, accuracyM: 10 }
/** 약속 장소에서 북쪽으로 약 330m */
const FAR: LocationResult = { ...PLACE, latitude: 37.5009 }

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(() => {
  resetMockDb()
  clearAccessToken()
  vi.mocked(readCurrentLocation).mockReset().mockResolvedValue(PLACE)
  vi.useFakeTimers({ toFake: ['Date'] })
})
afterEach(() => {
  vi.useRealTimers()
})

const departUrl = '/api/v1/meetings/:meetingId/depart'
const arriveUrl = '/api/v1/meetings/:meetingId/arrive'
const error = (status: number, code: string, message: string) => () => HttpResponse.json({ code, message }, { status })

const setClock = (koreanTime: string) => vi.setSystemTime(new Date(`${koreanTime}+09:00`))

/** 그룹 24의 약속은 12월 18일 19:00(유예 5분, 결석 60분)이고, 나는 출발 전입니다. */
async function openAt(koreanTime: string, meetingId = 2400) {
  setClock(koreanTime)
  const queryClient = createQueryClient()
  queryClient.setDefaultOptions({ queries: { retry: false } })
  const result = renderRoutes(`/meetings/${meetingId}`, { queryClient })
  await screen.findByRole('region', { name: '내 상태' })
  return result
}

const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => userEvent.click(button(name))
const myStatus = () => screen.getByRole('region', { name: '내 상태' })

/** 로그인된 요청의 키를 모읍니다. 처음 `failures` 번은 응답이 끊깁니다. */
function recordKeys(url: string, failures = 0) {
  const keys: (string | null)[] = []
  server.use(
    http.post(url, ({ request }) => {
      if (!request.headers.has('Authorization')) return
      keys.push(request.headers.get('Idempotency-Key'))
      if (keys.length <= failures) return HttpResponse.error()
    }),
  )
  return keys
}

describe('버튼 표시', () => {
  it('3시간 전 정각 전에는 여는 시각을 안내하고, 정각이 되면 버튼으로 바꾼다', async () => {
    await openAt('2026-12-18T15:59:59.700')
    expect(screen.getByText(/부터 출발과 도착을 누를 수 있어요/)).toHaveTextContent(/^16:00부터/)
    expect(screen.queryByRole('button', { name: '출발하기' })).not.toBeInTheDocument()

    setClock('2026-12-18T16:00:00')

    expect(await screen.findByRole('button', { name: '출발하기' })).toBeInTheDocument()
    expect(button('도착하기')).toBeInTheDocument()
    expect(screen.getByText('이제 출발과 도착을 누를 수 있어요.')).toHaveAttribute('aria-live', 'polite')
  })

  it('다음 경계의 규칙 시각을 알려준다', async () => {
    const { router } = await openAt('2026-12-18T18:59')
    expect(screen.getByText(/지각이에요\.$/)).toHaveTextContent('19:05부터 지각이에요.')

    setClock('2026-12-14T10:20')
    await router.navigate('/meetings/2301')
    expect(await screen.findByText(/결석이에요\.$/)).toHaveTextContent('11:00부터 결석이에요.')
  })

  it('오늘이 아니면 여는 날짜도 알려준다', async () => {
    await openAt('2026-12-17T12:00')
    expect(screen.getByText(/부터 출발과 도착을 누를 수 있어요/)).toHaveTextContent(/^12월 18일 \(금\) 16:00부터/)
  })

  it('지각이면 도착만, 끝난 약속이나 참석 기록이 없으면 아무 버튼도 없다', async () => {
    const { router } = await openAt('2026-12-14T10:20', 2301)
    expect(button('도착하기')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '출발하기' })).not.toBeInTheDocument()

    await router.navigate('/meetings/2300')
    await screen.findByText(/참석 기록이 없어요/)
    expect(screen.queryByRole('button', { name: /출발|도착/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/누를 수 있어요\.$/)).not.toBeInTheDocument()
  })
})

describe('출발과 도착', () => {
  it('출발하고 도착하면 서버가 기록한 시각과 상태를 보여준다', async () => {
    await openAt('2026-12-18T18:20')
    await press('출발하기')

    expect(await screen.findByText(/에 출발했어요/)).toHaveTextContent('18:20에 출발했어요.')
    expect(screen.getByText(/에 출발했어요/)).toHaveFocus()
    expect(myStatus()).toHaveTextContent('이동 중18:20 출발')
    expect(screen.queryByRole('button', { name: '출발하기' })).not.toBeInTheDocument()

    // 출발을 급하게 두 번 누른 손이 같은 자리의 도착까지 누르지 않습니다.
    await press('도착하기')
    expect(readCurrentLocation).not.toHaveBeenCalled()
    await waitFor(() => expect(button('도착하기')).not.toHaveAttribute('aria-disabled'), { timeout: 2000 })

    setClock('2026-12-18T18:55')
    await press('도착하기')

    expect(await screen.findByText(/에 도착했어요/)).toHaveTextContent('18:55에 도착했어요.')
    expect(myStatus()).toHaveTextContent('도착18:20 출발, 18:55 도착')
    expect(screen.queryByRole('button', { name: '도착하기' })).not.toBeInTheDocument()
  })

  it('유예 끝 정각에 도착하면 서버가 준 지각 도착을 그대로 보여준다', async () => {
    await openAt('2026-12-18T18:55')
    setClock('2026-12-18T19:05')
    await press('도착하기')

    expect(await screen.findByText(/지각 도착으로 기록됐어요/)).toBeInTheDocument()
    expect(myStatus()).toHaveTextContent('지각 도착')
  })

  it('요청에는 현재 위치만 보낸다', async () => {
    const bodies: unknown[] = []
    server.use(
      http.post(arriveUrl, async ({ request }) => {
        bodies.push(await request.clone().json())
      }),
    )
    await openAt('2026-12-18T18:55')
    await press('도착하기')
    await screen.findByText(/에 도착했어요/)
    expect(bodies).toEqual([{ latitude: 37.4979, longitude: 127.0276 }])
  })

  it('위치를 확인하는 동안 다시 눌러도 한 번만 보낸다', async () => {
    let finish: (result: LocationResult) => void = () => {}
    vi.mocked(readCurrentLocation).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const keys = recordKeys(arriveUrl)
    await openAt('2026-12-18T18:55')
    await press('도착하기')

    expect(button('위치 확인 중')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText(/위치를 확인하고 있어요/)).toHaveTextContent('15초')
    await press('위치 확인 중')
    finish(PLACE)

    await screen.findByText(/에 도착했어요/)
    expect(readCurrentLocation).toHaveBeenCalledTimes(1)
    expect(keys).toHaveLength(1)
  })
})

describe('위치를 확인하는 중에 출발', () => {
  it('기다리지 않고 출발하고, 뒤늦게 온 위치로 도착을 보내지 않는다', async () => {
    let finish: (result: LocationResult) => void = () => {}
    vi.mocked(readCurrentLocation).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const arrivals = recordKeys(arriveUrl)
    await openAt('2026-12-18T18:20')
    await press('도착하기')
    await press('출발하기')
    await screen.findByText(/에 출발했어요/)

    finish(PLACE)
    await waitFor(() => expect(button('도착하기')).not.toHaveAttribute('aria-disabled'), { timeout: 2000 })
    expect(arrivals).toEqual([])
    expect(myStatus()).toHaveTextContent('이동 중')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('위치 문제', () => {
  it.each([
    ['denied', /위치 권한이 꺼져 있어요/],
    ['timeout', /시간이 너무 오래 걸렸어요/],
    ['unavailable', /위치를 확인할 수 없어요/],
  ] as const)('%s 면 까닭에 맞게 안내하고 요청을 보내지 않는다', async (reason, message) => {
    vi.mocked(readCurrentLocation).mockResolvedValueOnce({ ok: false, reason })
    const keys = recordKeys(arriveUrl)
    await openAt('2026-12-18T18:55')
    await press('도착하기')

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(keys).toEqual([])
    await press('도착하기')
    expect(await screen.findByText(/에 도착했어요/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('너무 멀면 서버가 준 거리를 보여주고, 오차가 클 때만 위치가 부정확할 수 있다고 덧붙인다', async () => {
    vi.mocked(readCurrentLocation).mockResolvedValueOnce(FAR).mockResolvedValueOnce({ ...FAR, accuracyM: 500 })
    await openAt('2026-12-18T18:55')
    await press('도착하기')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('약속 장소에서 340m 떨어져 있어요. 200m 안에서 눌러 주세요.')
    expect(screen.getByText(/에 확인한 위치예요/)).toHaveTextContent('18:55에 확인한 위치예요.')
    expect(screen.queryByText(/정확하지 않을 수 있/)).not.toBeInTheDocument()

    await press('도착하기')
    expect(await screen.findByText(/정확하지 않을 수 있/)).toBeInTheDocument()
  })
})

describe('에러와 다시 시도', () => {
  it('응답을 못 받고 다시 출발하면 같은 키를 쓴다', async () => {
    const keys = recordKeys(departUrl, 1)
    await openAt('2026-12-18T18:20')
    await press('출발하기')
    expect(await screen.findByRole('alert')).toHaveTextContent('서버에 연결하지 못했어요.')
    await press('출발하기')

    await screen.findByText(/에 출발했어요/)
    expect(keys).toHaveLength(2)
    expect(keys[0]).toMatch(/^[0-9a-f]{32}$/)
    expect(keys[1]).toBe(keys[0])
  })

  it('다시 도착할 때 위치가 같으면 같은 키, 달라졌으면 새 키를 쓴다', async () => {
    const keys = recordKeys(arriveUrl, 2)
    await openAt('2026-12-18T18:55')
    await press('도착하기')
    await screen.findByRole('alert')
    await press('도착하기')
    await waitFor(() => expect(keys).toHaveLength(2))
    await screen.findByRole('alert')
    vi.mocked(readCurrentLocation).mockResolvedValue({ ...PLACE, latitude: 37.498 })
    await press('도착하기')

    await screen.findByText(/에 도착했어요/)
    expect(keys[1]).toBe(keys[0])
    expect(keys[2]).not.toBe(keys[0])
  })

  it('INVALID_STATE 면 서버 문구를 보여주고 상세를 다시 받아 최신 상태로 맞춘다', async () => {
    await openAt('2026-12-18T18:20')
    // 다른 기기에서 이미 출발했습니다.
    db.myAttendances.set(2400, {
      ...db.user,
      userId: db.user.id,
      status: 'MOVING',
      departedAt: '2026-12-18T09:10:00Z',
      arrivedAt: null,
    })
    await press('출발하기')

    expect(await screen.findByRole('alert')).toHaveTextContent('지금은 할 수 없는 동작이에요.')
    await waitFor(() => expect(myStatus()).toHaveTextContent('이동 중18:10 출발'))
    expect(screen.queryByRole('button', { name: '출발하기' })).not.toBeInTheDocument()
  })

  it('INVALID_STATE 뒤 누를 버튼이 없어지면 에러 안내로 포커스를 옮긴다', async () => {
    await openAt('2026-12-18T18:20')
    db.myAttendances.set(2400, {
      ...db.user,
      userId: db.user.id,
      status: 'ARRIVED',
      departedAt: null,
      arrivedAt: '2026-12-18T09:15:00Z',
    })
    await press('도착하기')

    await waitFor(() => expect(screen.queryByRole('button', { name: /출발하기|도착하기/ })).not.toBeInTheDocument())
    expect(screen.getByRole('alert')).toHaveFocus()
  })

  it.each([
    [409, 'MEETING_NOT_OPEN', '아직 출발/도착을 누를 수 없는 시간이에요.'],
    [409, 'CONCURRENT_UPDATE', '다른 요청과 동시에 바뀌었어요. 다시 시도해 주세요.'],
  ])('%i %s 면 서버 문구를 보여주고 다시 누를 수 있다', async (status, code, message) => {
    server.use(http.post(departUrl, error(status, code, message), { once: true }))
    await openAt('2026-12-18T18:20')
    await press('출발하기')
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    await press('출발하기')
    expect(await screen.findByText(/에 출발했어요/)).toBeInTheDocument()
  })

  it('MEETING_NOT_FOUND 면 볼 수 없는 약속 화면으로 바꾼다', async () => {
    await openAt('2026-12-18T18:20')
    db.groups = db.groups.filter(({ id }) => id !== 24)
    await press('출발하기')
    expect(await screen.findByRole('heading', { name: '이 약속을 볼 수 없어요' })).toBeInTheDocument()
  })
})
