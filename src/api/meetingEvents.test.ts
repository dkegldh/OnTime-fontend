import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubEventSource, type FakeEventSource } from '../test/fakeEventSource'
import { apiRequest } from './client'
import { ApiError } from './errors'
import { connectMeetingEvents } from './meetingEvents'

vi.mock('./client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./client')>()),
  apiRequest: vi.fn(),
}))

const issue = vi.mocked(apiRequest)
let sources: FakeEventSource[]
let disconnect = () => {}

beforeEach(() => {
  vi.useFakeTimers()
  sources = stubEventSource()
  let count = 0
  issue.mockReset().mockImplementation(async () => ({ ticket: `t${++count}`, expiresAt: '' }))
})
afterEach(() => {
  disconnect()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

async function connect() {
  const handlers = {
    onSnapshot: vi.fn(),
    onAttendance: vi.fn(),
    onMeetingStatus: vi.fn(),
    onRejected: vi.fn(),
    onStateChange: vi.fn(),
  }
  disconnect = connectMeetingEvents(7, handlers)
  await vi.advanceTimersByTimeAsync(0)
  return handlers
}

function setVisibility(value: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(value)
  document.dispatchEvent(new Event('visibilitychange'))
}

const tickets = () => sources.map(({ url }) => new URL(url).searchParams.get('ticket'))

describe('connectMeetingEvents', () => {
  it('연결 토큰을 받아 스트림을 열고, snapshot 이 오면 연결됨을 알린다', async () => {
    const { onStateChange, onSnapshot } = await connect()
    expect(issue).toHaveBeenCalledWith('/api/v1/meetings/7/event-tickets', expect.objectContaining({ method: 'POST' }))
    expect(new URL(sources[0].url).pathname).toBe('/api/v1/meetings/7/events')
    expect(onStateChange).not.toHaveBeenCalledWith('live')

    sources[0].emit('snapshot', { id: 7 })
    expect(onSnapshot).toHaveBeenCalledWith({ id: 7 })
    expect(onStateChange).toHaveBeenLastCalledWith('live')
  })

  it('끊기면 닫고 새 토큰으로 다시 연결하며, 거듭 실패하면 간격을 늘리고 알린다', async () => {
    const { onStateChange } = await connect()
    sources[0].emit('snapshot', {})
    sources[0].fail()
    expect(sources[0].closed).toBe(true)
    expect(onStateChange).toHaveBeenLastCalledWith('idle')
    await vi.advanceTimersByTimeAsync(999)
    expect(sources).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(tickets()).toEqual(['t1', 't2'])

    sources[1].fail()
    expect(onStateChange).toHaveBeenLastCalledWith('reconnecting')
    await vi.advanceTimersByTimeAsync(1999)
    expect(sources).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(sources).toHaveLength(3)

    // 연결되면 간격이 처음으로 돌아갑니다.
    sources[2].emit('snapshot', {})
    sources[2].fail()
    await vi.advanceTimersByTimeAsync(1000)
    expect(sources).toHaveLength(4)
  })

  it('네트워크 오류로 토큰을 못 받으면 최대 30초 간격으로 계속 시도한다', async () => {
    issue.mockRejectedValue(ApiError.fromClient(0, 'NETWORK_ERROR'))
    await connect()
    await vi.advanceTimersByTimeAsync(1000 + 2000 + 4000 + 8000 + 16_000)
    expect(issue).toHaveBeenCalledTimes(6)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(issue).toHaveBeenCalledTimes(7)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(issue).toHaveBeenCalledTimes(8)
  })

  it.each([
    [404, 'MEETING_NOT_FOUND'],
    [403, 'NOT_GROUP_MEMBER'],
  ] as const)('토큰 발급이 %i %s 면 멈춘다', async (status, code) => {
    issue.mockRejectedValue(ApiError.fromServer(status, { code, message: '' }))
    const { onRejected } = await connect()
    expect(onRejected).toHaveBeenCalledTimes(1)
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(60_000)
    expect(issue).toHaveBeenCalledTimes(1)
  })

  it('CLOSED 를 받으면 닫고 다시 연결하지 않는다', async () => {
    const { onMeetingStatus } = await connect()
    sources[0].emit('meeting', { meetingId: 7, status: 'CLOSED' })
    expect(onMeetingStatus).toHaveBeenCalledWith('CLOSED')
    expect(sources[0].closed).toBe(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(sources).toHaveLength(1)
  })

  it('resync 를 받거나 인터넷이 돌아오면 기다리지 않고 새 토큰으로 연결한다', async () => {
    await connect()
    sources[0].emit('resync', { meetingId: 7 })
    await vi.advanceTimersByTimeAsync(0)
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(tickets()).toEqual(['t1', 't2', 't3'])
    expect(sources.map(({ closed }) => closed)).toEqual([true, true, false])
  })

  it('화면이 숨겨지면 닫고, 다시 보이면 연결한다', async () => {
    await connect()
    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(sources[0].closed).toBe(true)
    expect(sources).toHaveLength(1)
    setVisibility('visible')
    await vi.advanceTimersByTimeAsync(0)
    expect(sources).toHaveLength(2)
  })

  it('끝내면 닫고, 토큰을 기다리던 중이었어도 연결하지 않는다', async () => {
    await connect()
    disconnect()
    expect(sources[0].closed).toBe(true)

    disconnect = connectMeetingEvents(7, { ...(await connect()) })
    const opened = sources.length
    disconnect()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(sources).toHaveLength(opened)
  })
})
