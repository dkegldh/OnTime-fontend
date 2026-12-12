/** 닉네임 최대 길이(코드 포인트). 백엔드 `PATCH /api/v1/users/me` 규칙과 같습니다. */
export const NICKNAME_MAX_LENGTH = 20

/**
 * 입력 힌트용 글자 수. 앞뒤 공백을 뺀 뒤 코드 포인트로 셉니다(이모지 1개 = 1자).
 * 백엔드는 폭 없는 문자 같은 보이지 않는 문자도 앞뒤에서 지우므로 수가 조금 다를 수 있습니다. 판정은 서버가 합니다.
 */
export function nicknameLength(value: string): number {
  return [...value.trim()].length
}
