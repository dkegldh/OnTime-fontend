import type { KeyboardEvent } from 'react'

/** 한글 조합을 끝내는 엔터는 빼고, 실제로 누른 엔터인지 */
export function isPlainEnter(event: KeyboardEvent): boolean {
  return event.key === 'Enter' && !event.nativeEvent.isComposing
}
