import { useEffect, useRef } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'

/**
 * 화면이 바뀌면 본문으로 포커스를 옮깁니다. 스크린 리더와 키보드 사용자가 새 화면의 처음부터 읽게 됩니다.
 * 처음 열었을 때와 같은 화면 안의 이동(쿼리·해시만 바뀜)은 건드리지 않습니다.
 */
function useFocusMainOnRouteChange() {
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const lastPathname = useRef(pathname)

  useEffect(() => {
    if (lastPathname.current === pathname) return
    lastPathname.current = pathname
    mainRef.current?.focus({ preventScroll: true })
  }, [pathname])

  return mainRef
}

/**
 * 모든 화면의 틀. 모바일 폭 기준으로 가운데 정렬하고(데스크톱도 같은 폭),
 * 노치·홈 인디케이터 같은 안전 영역만큼 여백을 둡니다.
 */
export function AppLayout() {
  const mainRef = useFocusMainOnRouteChange()

  return (
    <>
      <a
        href="#main"
        className="sr-only rounded-lg bg-ink font-semibold text-paper focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-10 focus:px-4 focus:py-3"
      >
        본문 바로가기
      </a>
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-paper pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] md:border-x md:border-rule">
        <main
          id="main"
          ref={mainRef}
          tabIndex={-1}
          className="flex flex-1 flex-col pt-6 pr-[max(1.25rem,env(safe-area-inset-right))] pb-6 pl-[max(1.25rem,env(safe-area-inset-left))] outline-none"
        >
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </>
  )
}
