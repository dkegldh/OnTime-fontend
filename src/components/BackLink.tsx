import type { ReactNode } from 'react'
import { Link } from 'react-router'

/** 화면 맨 위의 돌아가기 링크 */
export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="-mt-2 -ml-1 inline-flex min-h-11 items-center gap-0.5 self-start text-sm font-medium text-ink-soft underline-offset-4 hover:text-ink hover:underline"
    >
      <svg viewBox="0 0 20 20" className="size-5" fill="none" aria-hidden="true">
        <path d="m12.5 4.5-5.5 5.5 5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {children}
    </Link>
  )
}
