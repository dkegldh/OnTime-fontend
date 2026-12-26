import { apiRequest, buildUrl } from './client'
import { isApiError, type ApiError } from './errors'
import type { components } from './generated/schema'
import type { MeetingAttendance, MeetingDetail, MeetingStatus } from './meetings'

type EventTicket = components['schemas']['MeetingEventTicketResponse']

/** 멤버 한 명의 참석 상태가 바뀜 */
export type AttendanceEvent = Pick<
  MeetingAttendance,
  'userId' | 'status' | 'departedAt' | 'arrivedAt' | 'version'
>

/** `idle`: 연결 전이거나 막 끊김, `live`: 실시간으로 받는 중, `reconnecting`: 다시 연결이 거듭 실패함 */
export type ConnectionState = 'idle' | 'live' | 'reconnecting'

interface Handlers {
  onSnapshot: (meeting: MeetingDetail) => void
  onAttendance: (event: AttendanceEvent) => void
  onMeetingStatus: (status: MeetingStatus) => void
  /** 서버가 연결을 거절함(회차가 없음, 그룹 멤버가 아님 등). 더 연결하지 않습니다. */
  onRejected: (error: ApiError) => void
  onStateChange: (state: ConnectionState) => void
}

const FIRST_RETRY_MS = 1000
const MAX_RETRY_MS = 30_000

function issueTicket(meetingId: number, signal: AbortSignal): Promise<EventTicket> {
  return apiRequest<EventTicket>(`/api/v1/meetings/${meetingId}/event-tickets`, { method: 'POST', signal })
}

/**
 * 회차의 실시간 상태(SSE)를 받습니다. 끊기면 새 연결 토큰으로 다시 연결합니다(토큰이 1회용이라 `EventSource` 의
 * 자동 재연결은 실패함). 화면이 숨겨지면 닫고, 다시 보이거나 인터넷이 돌아오면 바로 연결합니다.
 * @returns 연결을 끝내는 함수
 */
export function connectMeetingEvents(meetingId: number, handlers: Handlers): () => void {
  let source: EventSource | null = null
  let ticketRequest: AbortController | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let failures = 0

  function close() {
    clearTimeout(timer)
    ticketRequest?.abort()
    source?.close()
    source = null
  }

  function stop() {
    close()
    document.removeEventListener('visibilitychange', restart)
    window.removeEventListener('online', restart)
  }

  function retryLater() {
    close()
    failures += 1
    // 서버가 30분마다 닫는 것처럼 한 번에 다시 붙는 끊김은 알리지 않습니다.
    handlers.onStateChange(failures > 1 ? 'reconnecting' : 'idle')
    timer = setTimeout(() => void open(), Math.min(FIRST_RETRY_MS * 2 ** (failures - 1), MAX_RETRY_MS))
  }

  function restart() {
    close()
    failures = 0
    handlers.onStateChange('idle')
    if (document.visibilityState !== 'hidden') void open()
  }

  async function open() {
    const { signal } = (ticketRequest = new AbortController())
    let ticket: string
    try {
      ;({ ticket } = await issueTicket(meetingId, signal))
    } catch (error) {
      if (signal.aborted) return
      if (isApiError(error) && error.fromServer && error.status < 500) {
        stop()
        handlers.onStateChange('idle')
        handlers.onRejected(error)
      } else {
        retryLater()
      }
      return
    }
    if (signal.aborted) return

    source = new EventSource(buildUrl(`/api/v1/meetings/${meetingId}/events`, { ticket }))
    const on = <T>(type: string, handle: (data: T) => void) =>
      source?.addEventListener(type, (event: MessageEvent<string>) => handle(JSON.parse(event.data) as T))

    on<MeetingDetail>('snapshot', (meeting) => {
      failures = 0
      handlers.onStateChange('live')
      handlers.onSnapshot(meeting)
    })
    on<AttendanceEvent>('attendance', handlers.onAttendance)
    on<{ status: MeetingStatus }>('meeting', ({ status }) => {
      // 서버도 닫습니다. 끊김으로 보고 다시 연결하지 않게 먼저 끝냅니다.
      if (status === 'CLOSED') {
        stop()
        handlers.onStateChange('idle')
      }
      handlers.onMeetingStatus(status)
    })
    // 장소·규칙·멤버가 바뀜. 새 snapshot 을 받습니다.
    on('resync', restart)
    // 상태 코드를 알 수 없으므로 모두 다시 연결합니다. 거절 이유는 토큰 발급에서 압니다.
    source.onerror = retryLater
  }

  document.addEventListener('visibilitychange', restart)
  window.addEventListener('online', restart)
  restart()
  return stop
}
