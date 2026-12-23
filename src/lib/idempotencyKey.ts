/**
 * 중복 실행 방지 키(32자리 16진수). 백엔드 규칙은 1~64자 `[A-Za-z0-9_-]` 입니다.
 * `crypto.randomUUID` 는 https 나 localhost 가 아니면 없어서, 같은 Wi-Fi 의 폰으로 확인할 때도 되는 방법을 씁니다.
 */
export function createIdempotencyKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
