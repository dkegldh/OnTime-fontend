import type { ReactNode } from 'react'

/** 입력칸 아래의 안내. 입력칸의 `aria-describedby` 에 같은 id 를 넣습니다. */
export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="text-sm font-semibold">
      {children}
    </p>
  )
}
