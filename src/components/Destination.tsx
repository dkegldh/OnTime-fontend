import type { ReactNode } from 'react'

/** 화면 맨 위의 일정과 장소. 한 번뿐인 약속은 노선이 종착역에서 끝나고, 정기 모임은 역을 지나 이어집니다. */
export function Destination({ continues = false, children }: { continues?: boolean; children: ReactNode }) {
  return (
    <section aria-label="일정과 장소" className="relative flex items-center gap-4 border-y border-rule py-5">
      <span
        className={`absolute top-0 left-[13px] w-1.5 bg-line ${continues ? 'bottom-0' : 'h-1/2'}`}
        aria-hidden="true"
      />
      <span className="relative size-8 shrink-0 rounded-full border-[6px] border-ink bg-paper" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </section>
  )
}
