import type { ReactNode } from 'react'

/** 시각과 숫자. 표지판 서체와 고정폭 숫자로 씁니다(DESIGN.md The Tabular Time Rule). */
export function TimeText({ children }: { children: ReactNode }) {
  return <span className="font-sign font-semibold tabular-nums">{children}</span>
}
