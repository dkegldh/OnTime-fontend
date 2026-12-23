/** 백엔드가 받는 최대 길이. 메시지를 통째로 붙여넣은 경우를 보내기 전에 거릅니다. */
const INVITE_CODE_MAX_LENGTH = 20

/** 초대 코드에는 공백과 소문자가 없으므로, 붙여넣을 때 섞인 공백을 빼고 대문자로 맞춥니다. */
export function normalizeInviteCode(input: string): string {
  return input.replace(/\s/g, '').toUpperCase()
}

/** 보내기 전에 알 수 있는 문제만 안내합니다. 맞는 코드인지는 서버가 판정합니다. */
export function findInviteCodeProblem(code: string): string | null {
  if (code === '') return '초대 코드를 입력해 주세요.'
  // "초대 코드 K7MQ2XPA" 처럼 다른 글자가 섞이면, 맞는 코드인데도 없는 코드라고 나오지 않게 먼저 알립니다.
  if (code.length > INVITE_CODE_MAX_LENGTH || !/^[A-Z0-9]+$/.test(code)) {
    return '초대 코드는 영문과 숫자로만 되어 있어요. 코드만 골라 입력해 주세요.'
  }
  return null
}
