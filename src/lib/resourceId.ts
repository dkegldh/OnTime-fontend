/** 주소의 리소스 번호. 양의 정수가 아니면 null 이고, 화면은 페이지 없음을 보여줍니다. */
export function parseResourceId(value: string | undefined): number | null {
  return value !== undefined && /^[1-9]\d{0,14}$/.test(value) ? Number(value) : null
}
