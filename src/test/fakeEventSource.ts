import { vi } from 'vitest'

/** jsdom 에 없는 `EventSource` 대신 씁니다. 서버가 보내는 이벤트와 끊김을 테스트에서 만듭니다. */
export class FakeEventSource extends EventTarget {
  static all: FakeEventSource[] = []
  readonly url: string
  closed = false
  onerror: (() => void) | null = null

  constructor(url: string) {
    super()
    this.url = url
    FakeEventSource.all.push(this)
  }

  close() {
    this.closed = true
  }

  /** 닫은 뒤에 오는 이벤트는 브라우저처럼 버립니다. */
  emit(type: string, data: unknown) {
    if (!this.closed) this.dispatchEvent(new MessageEvent(type, { data: JSON.stringify(data) }))
  }

  fail() {
    if (!this.closed) this.onerror?.()
  }
}

/** 가짜 `EventSource` 를 켭니다. `vi.unstubAllGlobals()` 로 끕니다. */
export function stubEventSource() {
  FakeEventSource.all = []
  vi.stubGlobal('EventSource', FakeEventSource)
  return FakeEventSource.all
}
