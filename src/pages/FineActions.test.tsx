import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../api/queryClient'
import { clearAccessToken } from '../api/tokenStore'
import { db, resetMockDb } from '../mocks/db'
import { server } from '../mocks/server'
import { renderRoutes } from '../test/renderRoutes'

const waiveUrl = '/api/v1/meeting-groups/:groupId/fine-ledger/:ledgerId/waive'
const paymentUrl = '/api/v1/meeting-groups/:groupId/fine-ledger/payments'

/** 보낸 면제·납부 요청 */
let sent: { path: string; key: string | null; body: string }[] = []

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' })
  server.events.on('request:start', async ({ request }) => {
    if (request.method !== 'POST' || !request.url.includes('/fine-ledger/')) return
    const entry = { path: new URL(request.url).pathname, key: request.headers.get('Idempotency-Key'), body: '' }
    sent.push(entry)
    entry.body = await request.clone().text()
  })
})
afterEach(() => server.resetHandlers())
afterAll(() => {
  server.events.removeAllListeners()
  server.close()
})
beforeEach(() => {
  resetMockDb()
  clearAccessToken()
  sent = []
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-21T12:00:00+09:00') })
})
afterEach(() => {
  vi.useRealTimers()
})

const errorBody = (status: number, code: string, message: string) => () =>
  HttpResponse.json({ code, message }, { status })

// 그룹 24: 내가 방장. 뛰는중은 결석 6,000원 중 2,000원을 냈고, 이사간친구(나간 멤버)는 지각 3,000원이 남았습니다.
const LEFT = '/groups/24/fines/199'
const PARTLY_PAID = '/groups/24/fines'

function open(path: string) {
  const queryClient = createQueryClient()
  queryClient.setDefaultOptions({ queries: { retry: false } })
  return renderRoutes(path, { queryClient })
}
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const click = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', { name }))
const summary = () => screen.getByRole('region', { name: '요약' })
async function openPartlyPaid() {
  open(PARTLY_PAID)
  await userEvent.click(within(await screen.findByRole('list', { name: '멤버별 벌금' })).getByRole('link', { name: /뛰는중/ }))
}
async function reviewPayment(amount: string) {
  await click('납부 기록하기')
  await userEvent.type(screen.getByLabelText('받은 금액'), amount)
  await click('다음')
}

describe('면제', () => {
  it('확인한 뒤 면제하면 요약과 내역에 반영되고, 나간 멤버도 할 수 있다', async () => {
    open(LEFT)
    await click('12월 18일 (금) 약속 지각 면제하기')

    const question = screen.getByText(/모두 면제할까요/)
    expect(question).toHaveTextContent(
      '12월 18일 (금) 약속에 지각한 이사간친구님의 벌금 3,000원을 모두 면제할까요? 면제하면 되돌릴 수 없어요.',
    )
    expect(question).toHaveFocus()
    expect(sent).toHaveLength(0)

    await click('면제하기')
    expect(await screen.findByText('면제했어요.')).toHaveFocus()
    await waitFor(() => expect(summary()).toHaveTextContent('횟수모두 면제됨매겨진 벌금3,000원면제−3,000원납부0원남은 벌금0원'))
    const ledger = screen.getByRole('list', { name: '내역' })
    await waitFor(() => expect(within(ledger).getAllByRole('listitem')).toHaveLength(2))
    expect(ledger).toHaveTextContent('(면제됨)')
    expect(screen.queryByRole('button', { name: /면제하기/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '납부 기록하기' })).not.toBeInTheDocument()
  })

  it('그만두면 아무것도 보내지 않고 누른 버튼으로 돌아간다', async () => {
    open(LEFT)
    await click(/지각 면제하기/)
    await click('그대로 두기')
    expect(button(/지각 면제하기/)).toHaveFocus()
    expect(sent).toHaveLength(0)
  })

  it('두 번 눌러도 한 번만 보낸다', async () => {
    open(LEFT)
    await click(/지각 면제하기/)
    await userEvent.dblClick(button('면제하기'))
    await screen.findByText('면제했어요.')
    expect(sent).toHaveLength(1)
  })

  it('벌칙은 횟수로 확인한다', async () => {
    db.groups = db.groups.map((group) => (group.id === 23 ? { ...group, myRole: 'OWNER' } : group))
    open('/groups/23/fines')
    await userEvent.click(within(await screen.findByRole('list', { name: '멤버별 벌칙' })).getByRole('link', { name: /^뛰는중 / }))
    await userEvent.click((await screen.findAllByRole('button', { name: /결석 면제하기/ }))[0])
    expect(screen.getByText(/모두 면제할까요/)).toHaveTextContent('뛰는중님의 벌칙 2회를 모두 면제할까요?')
    await click('면제하기')
    await screen.findByText('면제했어요.')
    await waitFor(() => expect(summary()).toHaveTextContent('횟수결석 2회벌칙4회'))
  })

  it('일부를 내서 남은 벌금보다 크면 버튼 대신 까닭을 보여준다', async () => {
    await openPartlyPaid()
    expect(await screen.findByText('남은 벌금보다 커서 면제할 수 없어요.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /면제하기/ })).not.toBeInTheDocument()
  })

  it('확인하는 사이 납부가 기록됐으면 서버 문구를 보여주고 요약을 다시 받는다', async () => {
    open(LEFT)
    await click(/지각 면제하기/)
    db.fineRecords.set(24, [
      {
        id: 24_500,
        type: 'PAYMENT',
        reason: null,
        amount: 1000,
        userId: 199,
        nickname: '이사간친구',
        meetingId: null,
        meetingAt: null,
        refLedgerId: null,
        createdAt: new Date().toISOString(),
      },
    ])
    await click('면제하기')
    expect(await screen.findByRole('alert')).toHaveTextContent(/^이미 납부한 벌금은 면제할 수 없어요\.$/)
    await waitFor(() => expect(summary()).toHaveTextContent('남은 벌금2,000원'))
  })

  it.each([
    [409, 'INVALID_STATE', '지금은 할 수 없는 동작이에요.'],
    [404, 'FINE_LEDGER_NOT_FOUND', '벌금 기록을 찾을 수 없어요.'],
  ])('%i %s 면 서버 문구를 그대로 보여준다', async (status, code, message) => {
    open(LEFT)
    await click(/지각 면제하기/)
    server.use(http.post(waiveUrl, errorBody(status, code, message)))
    await click('면제하기')
    expect((await screen.findByRole('alert')).textContent).toBe(message)
  })

  it('응답을 못 받았어도 다시 받은 내역에서 면제를 확인한다', async () => {
    open(LEFT)
    await click(/지각 면제하기/)
    server.use(
      http.post(waiveUrl, () => {
        const charge = { type: 'WAIVE' as const, reason: null, amount: 3000, userId: 199, nickname: '이사간친구' }
        db.fineRecords.set(24, [
          {
            ...charge,
            id: 24_500,
            meetingId: 2400,
            meetingAt: '2026-12-18T10:00:00Z',
            refLedgerId: Number(sent[0].path.split('/').at(-2)),
            createdAt: new Date().toISOString(),
          },
        ])
        return HttpResponse.error()
      }),
    )
    await click('면제하기')
    expect(await screen.findByText('면제된 것을 확인했어요.')).toHaveFocus()
    expect(summary()).toHaveTextContent('남은 벌금0원')
  })

  it('방장이 아니라고 하면 까닭을 알리고 버튼을 숨긴다', async () => {
    open(LEFT)
    await click(/지각 면제하기/)
    server.use(http.post(waiveUrl, errorBody(403, 'OWNER_ONLY', '방장만 할 수 있어요.')))
    await click('면제하기')
    expect(await screen.findByText('방장만 할 수 있어요.')).toHaveFocus()
    expect(screen.queryByRole('button', { name: /면제하기|납부 기록하기/ })).not.toBeInTheDocument()
  })
})

describe('납부 기록', () => {
  it('일부를 기록하고, 이어서 전액을 채워 기록한다. 성공한 뒤에는 새 키를 쓴다', async () => {
    open(LEFT)
    await reviewPayment('1500')
    const question = screen.getByText(/받았다고 기록할까요/)
    expect(question).toHaveTextContent('이사간친구님에게 1,500원을 받았다고 기록할까요? 기록하면 되돌릴 수 없어요.')
    expect(question).toHaveFocus()
    expect(sent).toHaveLength(0)
    await click('기록하기')
    expect(await screen.findByText('1,500원을 납부로 기록했어요.')).toHaveFocus()
    await waitFor(() => expect(summary()).toHaveTextContent('납부−1,500원남은 벌금1,500원'))

    await click('납부 기록하기')
    await click('전액')
    expect(screen.getByLabelText('받은 금액')).toHaveValue('1500')
    await click('다음')
    await click('기록하기')
    await waitFor(() => expect(summary()).toHaveTextContent('납부−3,000원남은 벌금0원'))
    expect(screen.getByText('1,500원을 납부로 기록했어요.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /납부 기록하기|면제하기/ })).not.toBeInTheDocument()

    expect(sent.map(({ body }) => JSON.parse(body))).toEqual([
      { userId: 199, amount: 1500 },
      { userId: 199, amount: 1500 },
    ])
    expect(sent[0].key).toMatch(/^[0-9a-f]{32}$/)
    expect(sent[1].key).not.toBe(sent[0].key)
  })

  it.each([
    ['비움', '', '받은 금액을 적어 주세요.'],
    ['0원', '0', '1원부터 적을 수 있어요.'],
    ['남은 벌금보다 많음', '3001', '남은 벌금 3,000원까지 적을 수 있어요.'],
  ])('%s 이면 보내기 전에 입력칸에서 알려준다', async (_name, amount, message) => {
    open(LEFT)
    await click('납부 기록하기')
    const input = screen.getByLabelText('받은 금액')
    expect(input).toHaveFocus()
    if (amount) await userEvent.type(input, amount)
    await click('다음')
    expect(input).toHaveFocus()
    expect(input).toBeInvalid()
    expect(input).toHaveAccessibleDescription(expect.stringContaining(message))
    expect(sent).toHaveLength(0)
  })

  it('취소하면 누른 버튼으로 돌아간다', async () => {
    open(LEFT)
    await click('납부 기록하기')
    await click('취소')
    expect(button('납부 기록하기')).toHaveFocus()
  })

  it('두 번 눌러도 한 번만 보낸다', async () => {
    open(LEFT)
    await reviewPayment('1000')
    await userEvent.dblClick(button('기록하기'))
    await screen.findByText('1,000원을 납부로 기록했어요.')
    expect(sent).toHaveLength(1)
  })

  it('응답을 못 받으면 내역을 확인하라고 하고, 다시 보낼 때 같은 키를 쓴다', async () => {
    open(LEFT)
    await reviewPayment('1000')
    server.use(http.post(paymentUrl, () => HttpResponse.error(), { once: true }))
    await click('기록하기')
    expect(await screen.findByRole('alert')).toHaveTextContent('이미 기록됐을 수도 있으니 아래 내역을 확인해 주세요.')
    await click('기록하기')
    await screen.findByText('1,000원을 납부로 기록했어요.')
    expect(sent).toHaveLength(2)
    expect(sent[1].key).toBe(sent[0].key)
  })

  it('금액을 고치거나 서버가 키를 거절하면 새 키를 쓴다', async () => {
    open(LEFT)
    await reviewPayment('1000')
    server.use(http.post(paymentUrl, errorBody(422, 'IDEMPOTENCY_KEY_REUSED', '새 키로 보내 주세요.'), { once: true }))
    await click('기록하기')
    expect(await screen.findByRole('alert')).toHaveTextContent(/^새 키로 보내 주세요\.$/)

    server.use(http.post(paymentUrl, errorBody(503, 'IDEMPOTENCY_UNAVAILABLE', '지금은 요청을 처리할 수 없어요.'), { once: true }))
    await click('기록하기')
    // 실행 전에 거절됐으므로 기록됐을 수도 있다고 하지 않습니다.
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/^지금은 요청을 처리할 수 없어요\.$/))

    await click('금액 고치기')
    await userEvent.type(screen.getByLabelText('받은 금액'), '{Backspace}')
    await click('다음')
    await click('기록하기')
    await screen.findByText('100원을 납부로 기록했어요.')
    expect(new Set(sent.map(({ key }) => key)).size).toBe(3)
  })

  it.each([
    [409, 'PAYMENT_EXCEEDS_BALANCE', '남은 벌금보다 많아요.'],
    [400, 'VALIDATION_FAILED', '입력값을 확인해 주세요.'],
  ])('%i %s 면 입력칸으로 돌아가 서버 문구를 보여준다', async (status, code, message) => {
    open(LEFT)
    await reviewPayment('1000')
    server.use(http.post(paymentUrl, errorBody(status, code, message)))
    await click('기록하기')
    const input = await screen.findByLabelText('받은 금액')
    expect(input).toHaveFocus()
    expect(input).toHaveValue('1000')
    expect(input).toHaveAccessibleDescription(expect.stringContaining(message))
  })

  it('보내는 동안에는 고칠 수 없다', async () => {
    open(LEFT)
    await reviewPayment('1000')
    server.use(http.post(paymentUrl, () => delay('infinite')))
    await click('기록하기')
    expect(await screen.findByRole('button', { name: '기록하고 있어요' })).toHaveAttribute('aria-disabled', 'true')
    await click('금액 고치기')
    expect(screen.queryByLabelText('받은 금액')).not.toBeInTheDocument()
  })
})

it('면제와 납부 확인은 한 번에 하나만 열린다', async () => {
  open(LEFT)
  await click('납부 기록하기')
  await click(/지각 면제하기/)
  expect(screen.queryByLabelText('받은 금액')).not.toBeInTheDocument()
  expect(button('그대로 두기')).toBeInTheDocument()
})

it('방장이 아니거나 전체 내역이면 면제와 납부가 보이지 않는다', async () => {
  const { router } = open('/groups/23/fines/1')
  await screen.findByRole('list', { name: '내역' })
  await screen.findByText('알고리즘 스터디')
  expect(screen.queryByRole('button', { name: /면제하기|납부 기록하기/ })).not.toBeInTheDocument()

  await router.navigate('/groups/24/fines')
  await screen.findByText('금요일 저녁 모임')
  await screen.findByRole('list', { name: '내역' })
  expect(screen.queryByRole('button', { name: /면제하기|납부 기록하기/ })).not.toBeInTheDocument()
})
