import { useEffect, useRef, type RefObject } from 'react'

/**
 * "더 보기"로 마지막 페이지를 받으면 누른 버튼이 사라지므로, 새로 붙은 첫 줄로 포커스를 옮깁니다.
 * 줄(`li`)에는 `tabIndex={-1}` 이 있어야 합니다.
 * @returns 더 보기를 누를 때 부를 함수
 */
export function useFocusNewRow(listRef: RefObject<HTMLUListElement | null>, count: number, hasMore: boolean) {
  /** 더 보기를 누를 때의 줄 수 = 새로 붙을 첫 줄의 위치 */
  const firstNewIndex = useRef<number | null>(null)

  useEffect(() => {
    const index = firstNewIndex.current
    if (index === null || count <= index) return
    firstNewIndex.current = null
    if (!hasMore) (listRef.current?.children[index] as HTMLElement | undefined)?.focus()
  }, [listRef, count, hasMore])

  return () => {
    firstNewIndex.current = count
  }
}
