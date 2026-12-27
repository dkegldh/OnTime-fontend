import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FineSummary, MemberFineSummary } from '../api/fines'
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
  // 그룹 24(벌금)의 약속과 그룹 23(벌칙)의 세 회차가 끝난 뒤
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-21T12:00:00+09:00') })
})
afterEach(() => {
  vi.useRealTimers()
})

const summaryUrl = '/api/v1/meeting-groups/:groupId/fine-summary'
const ledgerUrl = '/api/v1/meeting-groups/:groupId/fine-ledger'
const errorBody = (status: number, code: string, message: string) => () =>
  HttpResponse.json({ code, message }, { status })

function open(path: string) {
  const queryClient = createQueryClient()
  queryClient.setDefaultOptions({ queries: { retry: false } })
  return renderRoutes(path, { queryClient })
}

const rowsOf = (list: HTMLElement) =>
  within(list)
    .getAllByRole('listitem')
    .map((row) => row.textContent?.replace(/\s+/g, ' ').trim())
const findList = (name: string) => screen.findByRole('list', { name })

const member = (patch: Partial<MemberFineSummary>): MemberFineSummary => ({
  userId: 1,
  nickname: '지각대장',
  profileImageUrl: null,
  currentMember: true,
  lateCount: 0,
  absentCount: 0,
  penaltyCount: 0,
  chargedAmount: 0,
  waivedAmount: 0,
  paidAmount: 0,
  balance: 0,
  ...patch,
})
const respondSummary = (summary: FineSummary) => server.use(http.get(summaryUrl, () => HttpResponse.json(summary)))

describe('벌금 그룹', () => {
  it('그룹에서 들어와 내 몫, 멤버별 잔액, 나간 멤버와 전체 내역을 본다', async () => {
    open('/groups/24')
    await userEvent.click(await screen.findByRole('link', { name: '벌금 현황 보기' }))

    expect(await screen.findByRole('region', { name: '내가 낼 벌금' })).toHaveTextContent('0원지각·결석 없음')
    expect(screen.getByRole('heading', { level: 1, name: '벌금' })).toBeInTheDocument()
    expect(screen.getByText('금요일 저녁 모임')).toBeInTheDocument()
    expect(rowsOf(await findList('멤버별 벌금'))).toEqual([
      '지각대장 나 지각·결석 없음 0원',
      // 지각 1회를 면제받아 횟수에서 빠집니다.
      '정시도착 모두 면제됨 0원',
      // 결석 6,000원 중 2,000원을 냈습니다.
      '뛰는중 결석 1회, 2,000원 납부 4,000원',
      '지하철2호선 지각·결석 없음 0원',
      '이사간친구 나간 멤버 지각 1회 3,000원',
    ])
    expect(rowsOf(await findList('내역'))).toEqual([
      '뛰는중, 납부 12월 20일 (일)에 기록 −2,000원',
      '정시도착, 벌금 면제 12월 18일 (금) 약속 −3,000원',
      '이사간친구, 지각 12월 18일 (금) 약속 3,000원',
      '뛰는중, 결석 12월 18일 (금) 약속 6,000원',
      '정시도착, 지각 (면제됨) 12월 18일 (금) 약속 3,000원',
    ])
  })

  it('멤버를 누르면 서버가 준 합계와 그 멤버의 내역만 보여주고, 부과를 누르면 회차로 간다', async () => {
    const { router } = open('/groups/24/fines')
    await userEvent.click(within(await findList('멤버별 벌금')).getByRole('link', { name: /뛰는중/ }))

    expect(await screen.findByRole('heading', { level: 1, name: '뛰는중' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '요약' })).toHaveTextContent(
      '횟수결석 1회매겨진 벌금6,000원면제0원납부−2,000원남은 벌금4,000원',
    )
    const ledger = await findList('내역')
    expect(rowsOf(ledger)).toEqual(['납부 12월 20일 (일)에 기록 −2,000원', '결석 12월 18일 (금) 약속 6,000원남은 벌금보다 커서 면제할 수 없어요.'])
    // 납부는 회차가 없어 누를 곳이 없습니다.
    expect(within(ledger).getAllByRole('link')).toHaveLength(1)
    expect(screen.getByRole('link', { name: '모두의 벌금' })).toHaveAttribute('href', '/groups/24/fines')

    await userEvent.click(within(ledger).getByRole('link', { name: /결석/ }))
    expect(router.state.location.pathname).toBe('/meetings/2400')
  })

  it('낼 돈이 있으면 앱에서 결제하지 않는다고 알리고, 요약은 내역과 달라도 서버 값을 쓴다', async () => {
    respondSummary({
      fineType: 'MONEY',
      penaltyText: null,
      members: [member({ lateCount: 2, chargedAmount: 1_234_000, balance: 1_234_000 })],
    })
    open('/groups/24/fines')
    const mine = await screen.findByRole('region', { name: '내가 낼 벌금' })
    expect(mine).toHaveTextContent('1,234,000원지각 2회앱에서 결제하지 않고')
  })

  it('기록이 없으면 내역이 비었다고 알려준다', async () => {
    open('/groups/21/fines')
    expect(await screen.findByText(/아직 내역이 없어요/)).toBeInTheDocument()
    expect(rowsOf(await findList('멤버별 벌칙'))[0]).toBe('지각대장 나 지각·결석 없음 벌칙 0회')
  })
})

describe('벌칙 그룹', () => {
  it('금액 대신 횟수와 벌칙을 보여주고, 내역은 더 보기로 이어 받는다', async () => {
    open('/groups/23/fines')

    expect(await screen.findByRole('region', { name: '내 벌칙' })).toHaveTextContent(
      '벌칙 2회지각 2회벌칙: 다음 모임 커피 사기',
    )
    expect(screen.getByRole('heading', { level: 1, name: '벌칙' })).toBeInTheDocument()
    const list = await findList('내역')
    expect(rowsOf(list)).toHaveLength(20)
    expect(rowsOf(list)).toContain('지각대장, 지각 12월 21일 (월) 약속 벌칙 1회')
    expect(rowsOf(list)).toContain('뛰는중, 결석 12월 21일 (월) 약속 벌칙 2회')
    expect(document.body).not.toHaveTextContent('0원')

    await userEvent.click(screen.getByRole('button', { name: '내역 더 보기' }))
    await waitFor(() => expect(rowsOf(list).length).toBeGreaterThan(20))
    expect(within(list).getAllByRole('listitem')[20]).toHaveFocus()
    expect(screen.queryByRole('button', { name: '내역 더 보기' })).not.toBeInTheDocument()
    expect(rowsOf(list).filter((row) => row?.includes('벌칙 면제'))).toHaveLength(1)
    expect(rowsOf(list).filter((row) => row?.includes('(면제됨)'))).toHaveLength(1)
  })

  it('지각·결석이 없는 멤버가 많으면 접어 두고, 펼쳐 볼 수 있다', async () => {
    open('/groups/23/fines')
    const list = await findList('멤버별 벌칙')
    const folded = rowsOf(list)
    expect(folded.some((row) => row?.includes('지각·결석 없음'))).toBe(false)

    await userEvent.click(screen.getByRole('button', { name: /지각·결석 없는 멤버 \d+명 보기/ }))
    expect(rowsOf(list).length).toBeGreaterThan(folded.length + 5)
    expect(screen.getByRole('button', { name: '접기' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('중간에 종류를 바꿔 남은 벌금이 있으면 함께 보여준다', async () => {
    respondSummary({
      fineType: 'TEXT',
      penaltyText: '커피 사기',
      members: [member({ lateCount: 2, penaltyCount: 1, chargedAmount: 3000, balance: 3000 })],
    })
    open('/groups/24/fines')
    expect(await screen.findByRole('region', { name: '내 벌칙' })).toHaveTextContent('벌칙 1회, 3,000원')

    await userEvent.click(within(await findList('멤버별 벌칙')).getByRole('link'))
    expect(await screen.findByRole('region', { name: '요약' })).toHaveTextContent(/벌칙1회매겨진 벌금3,000원.*남은 벌금3,000원/)
  })
})

describe('에러', () => {
  it.each([
    [404, 'GROUP_NOT_FOUND', '그룹을 찾을 수 없어요.'],
    [403, 'NOT_GROUP_MEMBER', '그룹 멤버만 할 수 있어요.'],
  ])('%i %s 면 서버 문구와 홈으로 가기만 보여준다', async (status, code, message) => {
    server.use(http.get(summaryUrl, errorBody(status, code, message)), http.get(ledgerUrl, errorBody(status, code, message)))
    open('/groups/24/fines')
    expect(await screen.findByRole('heading', { name: '이 그룹을 볼 수 없어요' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('link', { name: '홈으로 가기' })).toBeInTheDocument()
  })

  it('요약만 실패하면 내역은 두고 요약만 다시 불러온다', async () => {
    server.use(http.get(summaryUrl, errorBody(500, 'INTERNAL_SERVER_ERROR', '잠시 후 다시 시도해 주세요.'), { once: true }))
    open('/groups/24/fines')
    expect(await findList('내역')).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: '요약 다시 불러오기' }))
    expect(await findList('멤버별 벌금')).toBeInTheDocument()
  })

  it('내역만 실패하면 요약은 두고 내역만 다시 불러온다', async () => {
    server.use(http.get(ledgerUrl, errorBody(500, 'INTERNAL_SERVER_ERROR', '잠시 후 다시 시도해 주세요.'), { once: true }))
    open('/groups/24/fines')
    expect(await findList('멤버별 벌금')).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: '내역 다시 불러오기' }))
    expect(rowsOf(await findList('내역'))).toHaveLength(5)
  })

  it('요약에 없는 멤버면 찾을 수 없다고 하고, 번호가 이상하면 페이지 없음을 보여준다', async () => {
    const { router } = open('/groups/24/fines/9999')
    expect(await screen.findByText('이 그룹에서 찾을 수 없는 멤버예요.')).toBeInTheDocument()
    await router.navigate('/groups/24/fines/abc')
    expect(await screen.findByRole('heading', { name: '페이지를 찾을 수 없어요' })).toBeInTheDocument()
  })
})
