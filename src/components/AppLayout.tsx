import { Outlet, ScrollRestoration } from 'react-router'

/**
 * 모든 화면의 틀. 모바일 폭 기준으로 가운데 정렬하고(데스크톱도 같은 폭),
 * 노치·홈 인디케이터 같은 안전 영역만큼 여백을 둡니다.
 */
export function AppLayout() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-10 focus:bg-white focus:px-3 focus:py-2"
      >
        본문 바로가기
      </a>
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        <main
          id="main"
          tabIndex={-1}
          className="flex flex-1 flex-col pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] py-6 outline-none"
        >
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </>
  )
}
