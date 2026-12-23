const wonFormat = new Intl.NumberFormat('ko-KR')

/** 원 단위 정수 → `3,000원` */
export function formatWon(amount: number): string {
  return `${wonFormat.format(amount)}원`
}
