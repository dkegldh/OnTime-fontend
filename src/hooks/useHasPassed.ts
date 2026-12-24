import { useCallback, useSyncExternalStore } from 'react'

/** setTimeout 이 다룰 수 있는 길이(약 24일)를 넘지 않게 나눠 기다립니다. */
const MAX_WAIT_MS = 60 * 60 * 1000

/** 기기 시계로 그 시각이 되었는지(정각 포함). 버튼을 보여줄지 같은 힌트에만 쓰고, 판정은 서버가 합니다. */
export function useHasPassed(instantMs: number): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      let timer: ReturnType<typeof setTimeout> | undefined
      const wait = () => {
        const rest = instantMs - Date.now()
        if (rest <= 0) notify()
        else timer = setTimeout(wait, Math.min(rest, MAX_WAIT_MS))
      }
      wait()
      return () => clearTimeout(timer)
    },
    [instantMs],
  )
  return useSyncExternalStore(subscribe, () => Date.now() >= instantMs)
}
