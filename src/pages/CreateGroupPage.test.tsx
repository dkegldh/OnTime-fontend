import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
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
  // 한국 시각 2026-12-17 12:00. 타이머는 그대로 둡니다.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-17T03:00:00Z') })
})
afterEach(() => {
  vi.useRealTimers()
})

const groupsUrl = '/api/v1/meeting-groups'

/** 인증된 생성 요청의 본문과 키를 모읍니다. 응답은 원래 목업 핸들러가 합니다. */
function captureCreates() {
  const requests: { body: unknown; key: string | null }[] = []
  server.use(
    http.post(groupsUrl, async ({ request }) => {
      if (!request.headers.has('Authorization')) return
      requests.push({ body: await request.clone().json(), key: request.headers.get('Idempotency-Key') })
    }),
  )
  return requests
}

const field = (name: string) => screen.getByRole('textbox', { name })
const submit = () => userEvent.click(screen.getByRole('button', { name: '약속 만들기' }))

async function retype(name: string, value: string) {
  await userEvent.clear(field(name))
  if (value) await userEvent.type(field(name), value)
}

async function openPage() {
  const result = renderRoutes('/groups/new')
  await screen.findByRole('heading', { level: 1, name: '약속 만들기' })
  return result
}

async function fillRequired({ date = '2026-12-24', time = '19:00' } = {}) {
  await userEvent.type(field('약속 이름'), ' 연말 모임 ')
  fireEvent.change(screen.getByLabelText('약속 날짜'), { target: { value: date } })
  fireEvent.change(screen.getByLabelText('약속 시각'), { target: { value: time } })
  await userEvent.type(field('장소 검색'), '코엑스{Enter}')
  await userEvent.click(await screen.findByRole('button', { name: /코엑스/ }))
  await userEvent.type(field('지각 벌금'), '3000')
}

const savedRequest = {
  type: 'ONE_TIME',
  name: '연말 모임',
  placeName: '코엑스',
  latitude: 37.5118,
  longitude: 127.0592,
  startDate: '2026-12-24',
  meetingTime: '19:00',
  graceMinutes: 5,
  absentAfterMinutes: 60,
  arrivalRadiusM: 200,
  fineType: 'MONEY',
  fineAmount: 3000,
}

describe('약속 만들기', () => {
  it('홈에서 들어와 만들면 요청을 보내고, 새 그룹 상세에서 한 번 안내한다', async () => {
    const requests = captureCreates()
    const { router } = renderRoutes('/')
    await screen.findByText('금요일 저녁 모임')
    await userEvent.click(screen.getByRole('link', { name: '약속 만들기' }))
    await screen.findByRole('heading', { level: 1, name: '약속 만들기' })
    expect(document.title).toBe('약속 만들기 · OnTime')

    await fillRequired()
    await submit()

    expect(await screen.findByText(/약속을 만들었어요/)).toHaveTextContent('‘연말 모임’ 약속을 만들었어요.')
    expect(screen.getByRole('heading', { level: 1, name: '연말 모임' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '초대 코드 만들기' })).toBeInTheDocument()
    expect(requests).toEqual([{ body: savedRequest, key: expect.stringMatching(/^[A-Za-z0-9_-]{1,64}$/) }])
    // 새로고침하면 안내가 다시 나오지 않습니다.
    await waitFor(() => expect(router.state.location).toMatchObject({ pathname: '/groups/25', state: null }))

    // 홈 목록 맨 위에도 보입니다.
    await userEvent.click(screen.getByRole('link', { name: '내 그룹으로' }))
    await screen.findByRole('heading', { level: 2, name: '연말 모임' })
    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent('연말 모임')
  })

  it('벌칙을 고르면 금액 없이 벌칙 문구만 보낸다', async () => {
    const requests = captureCreates()
    await openPage()
    await fillRequired()

    await userEvent.click(screen.getByRole('radio', { name: '벌칙' }))
    expect(screen.queryByRole('textbox', { name: '지각 벌금' })).not.toBeInTheDocument()
    await userEvent.type(field('벌칙 내용'), '커피 사기')
    await submit()

    await screen.findByText(/약속을 만들었어요/)
    expect(requests[0].body).toEqual({
      ...savedRequest,
      fineType: 'TEXT',
      fineAmount: undefined,
      penaltyText: '커피 사기',
    })
    expect(requests[0].body).not.toHaveProperty('fineAmount')
  })

  it('규칙을 실제 시각과 금액으로 풀어 보여준다', async () => {
    await openPage()
    expect(screen.queryByText(/부터 결석이에요/)).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('약속 시각'), { target: { value: '23:30' } })
    expect(screen.getByText(/부터 결석이에요/)).toHaveTextContent('23:35부터 지각, 다음 날 00:30부터 결석이에요.')

    fireEvent.change(screen.getByLabelText('약속 날짜'), { target: { value: '2026-12-24' } })
    expect(screen.getByText(/에 만나요/)).toHaveTextContent('12월 24일 (목) 23:30에 만나요.')

    await userEvent.type(field('지각 벌금'), '3,000')
    expect(field('지각 벌금')).toHaveAccessibleDescription('지각하면 3,000원, 결석하면 두 배인 6,000원이에요.')
  })
})

describe('입력 확인', () => {
  it('빈 채로 제출하면 요청 없이 항목마다 안내하고 첫 항목으로 간다', async () => {
    const requests = captureCreates()
    await openPage()
    expect(screen.queryByText('약속 이름을 입력해 주세요.')).not.toBeInTheDocument()

    await submit()

    expect(field('약속 이름')).toHaveFocus()
    expect(field('약속 이름')).toHaveAccessibleDescription('약속 이름을 입력해 주세요.')
    expect(screen.getByLabelText('약속 날짜')).toHaveAccessibleDescription(expect.stringContaining('날짜를 골라 주세요.'))
    expect(field('장소 검색')).toHaveAccessibleDescription(expect.stringContaining('장소를 검색해서 골라 주세요.'))
    expect(field('지각 벌금')).toHaveAccessibleDescription(expect.stringContaining('벌금을 입력해 주세요.'))
    expect(requests).toEqual([])

    // 고치면 그 항목의 안내만 사라집니다.
    await userEvent.type(field('약속 이름'), '모임')
    expect(field('약속 이름')).not.toHaveAttribute('aria-invalid')
    expect(field('장소 검색')).toHaveAttribute('aria-invalid', 'true')
  })

  it('범위 밖 값과 유예시간보다 길지 않은 결석 판정을 막는다', async () => {
    const requests = captureCreates()
    await openPage()
    await fillRequired()
    await retype('유예시간', '30')
    await retype('결석 판정', '30')
    await retype('도착 인정 거리', '49')
    await retype('지각 벌금', '1000001')
    await submit()

    expect(field('결석 판정')).toHaveFocus()
    expect(field('결석 판정')).toHaveAccessibleDescription(expect.stringContaining('유예시간보다 길게'))
    expect(field('도착 인정 거리')).toHaveAttribute('aria-invalid', 'true')
    expect(field('지각 벌금')).toHaveAccessibleDescription(expect.stringContaining('1원~1,000,000원으로'))
    expect(requests).toEqual([])
  })

  it('시각만 비었으면 날짜에는 시각 안내를 붙이지 않는다', async () => {
    await openPage()
    fireEvent.change(screen.getByLabelText('약속 날짜'), { target: { value: '2026-12-24' } })
    await submit()

    expect(screen.getByLabelText('약속 날짜')).toHaveAccessibleDescription('만든 뒤에는 날짜와 시각을 바꿀 수 없어요.')
    expect(screen.getByLabelText('약속 시각')).toHaveAccessibleDescription(expect.stringContaining('시각을 골라 주세요.'))
  })

  it('입력칸에서 엔터를 눌러도 제출하지 않는다', async () => {
    const requests = captureCreates()
    await openPage()
    await fillRequired()
    await userEvent.type(field('지각 벌금'), '{Enter}')
    await userEvent.type(field('약속 이름'), '{Enter}')

    expect(field('약속 이름')).not.toHaveFocus()
    expect(screen.getByRole('button', { name: '약속 만들기' })).toBeInTheDocument()
    expect(requests).toEqual([])
  })
})

describe('서버 에러', () => {
  it('MEETING_TIME_IN_PAST 면 날짜·시각에 서버 문구를 보여주고, 고치면 지운다', async () => {
    await openPage()
    await fillRequired({ date: '2026-12-17', time: '12:00' })
    await submit()

    const date = screen.getByLabelText('약속 날짜')
    await waitFor(() => expect(date).toHaveFocus())
    expect(date).toHaveAccessibleDescription(expect.stringContaining('약속 시간은 지금 이후로 정해 주세요.'))
    expect(field('약속 이름')).toHaveValue(' 연말 모임 ')

    fireEvent.change(screen.getByLabelText('약속 시각'), { target: { value: '12:01' } })
    expect(date).not.toHaveAttribute('aria-invalid')
    await submit()
    expect(await screen.findByText(/약속을 만들었어요/)).toBeInTheDocument()
  })

  it.each([
    [400, 'VALIDATION_FAILED', '입력값을 확인해 주세요.'],
    [409, 'IDEMPOTENCY_REQUEST_IN_PROGRESS', '같은 요청을 처리하고 있어요. 잠시 후 다시 시도해 주세요.'],
    [503, 'IDEMPOTENCY_UNAVAILABLE', '지금은 요청을 처리할 수 없어요. 잠시 후 다시 시도해 주세요.'],
  ])('%i %s 면 서버 문구를 그대로 보여주고 머문다', async (status, code, message) => {
    server.use(http.post(groupsUrl, () => HttpResponse.json({ code, message }, { status })))
    const { router } = await openPage()
    await fillRequired()
    await submit()

    expect(await screen.findByText(message)).toHaveAttribute('role', 'alert')
    expect(router.state.location.pathname).toBe('/groups/new')
    expect(field('지각 벌금')).toHaveValue('3000')
    // 바로 다시 시도할 수 있게 포커스를 잃지 않습니다.
    expect(screen.getByRole('button', { name: '약속 만들기' })).toHaveFocus()
  })

  it('응답을 못 받아 다시 보내면 같은 키라서 하나만 만들어진다', async () => {
    const keys: (string | null)[] = []
    const before = db.groups.length
    server.use(
      http.post(groupsUrl, ({ request }) => {
        if (request.headers.has('Authorization')) keys.push(request.headers.get('Idempotency-Key'))
      }),
    )
    await openPage()
    await fillRequired()

    // 서버는 만들었지만 응답이 끊긴 상황: 목업 서버에 같은 키로 먼저 저장해 둡니다.
    let lost = true
    server.use(
      http.post(groupsUrl, async ({ request }) => {
        if (!lost || !request.headers.has('Authorization')) return
        lost = false
        const stored = await fetch(request.clone())
        expect(stored.status).toBe(201)
        return HttpResponse.error()
      }),
    )
    await submit()
    expect(await screen.findByRole('alert')).toHaveTextContent('서버에 연결하지 못했어요.')
    await submit()

    await screen.findByText(/약속을 만들었어요/)
    expect(new Set(keys).size).toBe(1)
    expect(db.groups).toHaveLength(before + 1)
  })

  it('실패한 뒤 내용을 고치면 새 키로 보낸다', async () => {
    const keys: (string | null)[] = []
    server.use(
      http.post(groupsUrl, ({ request }) => {
        if (!request.headers.has('Authorization')) return
        keys.push(request.headers.get('Idempotency-Key'))
        if (keys.length === 1) return HttpResponse.error()
      }),
    )
    await openPage()
    await fillRequired()
    await submit()
    await screen.findByRole('alert')
    await retype('지각 벌금', '5000')
    await submit()

    await screen.findByText(/약속을 만들었어요/)
    expect(keys).toHaveLength(2)
    expect(keys[0]).not.toBe(keys[1])
  })
})
