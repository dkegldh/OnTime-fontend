import { useEffect, useRef, type ReactNode } from 'react'

/** 누른 버튼이 사라지고 대신 나타나는 글. 포커스를 받아 스크린 리더가 바로 읽습니다. */
export function FocusOnMount({ className = '', children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLParagraphElement>(null)
  useEffect(() => ref.current?.focus(), [])
  return (
    <p ref={ref} tabIndex={-1} className={`rounded-lg text-pretty text-[15px] ${className}`}>
      {children}
    </p>
  )
}
