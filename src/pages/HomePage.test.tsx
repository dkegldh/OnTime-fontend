import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../api/queryClient'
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
  // 상대 날짜 힌트가 기기 시계를 읽으므로 날짜만 고정합니다(한국 시각 2026-12-17 12:00). 타이머는 그대로 둡니다.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-17T03:00:00Z') })
})
afterEach(() => {
  vi.useRealTimers()
})

const groupsUrl = '/api/v1/meeting-groups'

/** 5xx 자동 재시도(지연 포함)를 끈 QueryClient. 에러 화면을 바로 확인합니다. */
function noRetryQueryClient() {
  const queryClient = createQueryClient()
  queryClient.setDefaultOptions({ queries: { retry: false } })
  return queryClient
}

const serverError = () =>
  HttpResponse.json({ code: 'INTERNAL_SERVER_ERROR', message: '잠시 후 다시 시도해 주세요.' }, { status: 500 })

async function findGroupList() {
  return screen.findByRole('list', { name: '내 그룹 목록' })
}

function rowOf(name: string) {
  const row = screen.getByRole('heading', { level: 2, name }).closest('li')
  if (!row) throw new Error(`${name} 줄을 찾지 못했어요.`)
  return row
}

describe('홈 (내 그룹 목록)', () => {
  it('불러오는 동안 안내하고, 그룹 이름·장소·종류·일정·방장 여부를 보여준다', async () => {
    renderRoutes('/')

    expect(await screen.findByText('그룹을 불러오고 있어요.')).toHaveAttribute('role', 'status')
    const list = await findGroupList()
    expect(within(list).getAllByRole('listitem')).toHaveLength(20)
    expect(screen.getByRole('heading', { level: 1, name: '내 그룹' })).toBeInTheDocument()
    expect(document.title).toBe('내 그룹 · OnTime')

    const oneTime = rowOf('금요일 저녁 모임')
    expect(oneTime).toHaveTextContent('강남역 11번 출구')
    expect(oneTime).toHaveTextContent('일회성')
    expect(oneTime).toHaveTextContent('내일 12월 18일 (금) 19:00')
    expect(oneTime).toHaveTextContent('방장')

    const recurring = rowOf('알고리즘 스터디')
    expect(recurring).toHaveTextContent('정기')
    expect(recurring).toHaveTextContent('10:00')
    expect(recurring).toHaveTextContent('12월 7일 (월) 시작')

    // 6일 뒤보다 먼 약속에는 상대 날짜 힌트가 없습니다.
    expect(rowOf('대학 동기 송년회 겸 오랜만에 다 같이 보는 자리')).toHaveTextContent(/일회성\W+12월 27일 \(일\) 18:30/)
    expect(recurring).not.toHaveTextContent('방장')
  })

  it('더 보기를 누르면 다음 커서로 이어 받아 붙이고, 마지막 페이지면 버튼을 숨긴다', async () => {
    const cursors: (string | null)[] = []
    server.use(
      http.get(groupsUrl, ({ request }) => {
        cursors.push(new URL(request.url).searchParams.get('cursor'))
      }),
    )
    renderRoutes('/')
    const list = await findGroupList()

    await userEvent.click(screen.getByRole('button', { name: '더 보기' }))

    await within(list).findByRole('heading', { name: '풋살 4' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(24)
    expect(screen.queryByRole('button', { name: '더 보기' })).not.toBeInTheDocument()
    expect(cursors).toEqual([null, '5'])
  })

  it('속한 그룹이 없으면 빈 상태를 보여준다', async () => {
    db.groups = []
    renderRoutes('/')

    expect(await screen.findByText('아직 속한 그룹이 없어요')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: '내 그룹 목록' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '더 보기' })).not.toBeInTheDocument()
  })

  it('불러오지 못하면 서버 문구를 그대로 보여주고, 다시 시도하면 목록을 보여준다', async () => {
    server.use(
      http.get(groupsUrl, serverError, { once: true }),
    )
    renderRoutes('/', { queryClient: noRetryQueryClient() })

    expect(await screen.findByRole('alert')).toHaveTextContent('잠시 후 다시 시도해 주세요.')

    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }))

    expect(await findGroupList()).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('다음 페이지를 못 받으면 받은 목록은 두고 문구와 다시 불러오기를 보여준다', async () => {
    renderRoutes('/', { queryClient: noRetryQueryClient() })
    const list = await findGroupList()
    server.use(
      http.get(groupsUrl, serverError, { once: true }),
    )

    await userEvent.click(screen.getByRole('button', { name: '더 보기' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('잠시 후 다시 시도해 주세요.')
    expect(within(list).getAllByRole('listitem')).toHaveLength(20)

    await userEvent.click(screen.getByRole('button', { name: '다시 불러오기' }))

    await within(list).findByRole('heading', { name: '풋살 4' })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
