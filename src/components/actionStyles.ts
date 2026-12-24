/** 화면 사이에서 같은 모양을 쓰는 동작(버튼·링크) 클래스. 누르는 영역은 최소 44px 입니다. */
export const primaryAction =
  'inline-flex min-h-12 items-center justify-center rounded-xl bg-ink px-6 font-semibold text-paper transition-colors hover:bg-ink/90 disabled:opacity-50 aria-disabled:opacity-50'

/** 처리 중인 버튼. 진행 글자를 읽을 수 있게 흐리게 하지 않습니다. */
export const pendingAction = 'aria-disabled:opacity-100!'

export const secondaryAction =
  'inline-flex min-h-12 items-center justify-center rounded-xl border border-rule bg-paper px-6 font-semibold text-ink transition-colors hover:bg-wash disabled:opacity-50 aria-disabled:opacity-50'
