/** 약속 장소 이름 최대 길이. 백엔드 그룹 생성·수정의 `placeName` 규칙과 같습니다. */
export const PLACE_NAME_MAX_LENGTH = 50

/**
 * 앞뒤 공백을 뺀 글자 수. 백엔드가 이 값은 UTF-16 단위로 세므로(`@Size`) 닉네임과 달리 이모지는 2자 이상입니다.
 */
export function placeNameLength(value: string): number {
  return value.trim().length
}

/** 저장할 수 있는 길이인지(1~50자). 제출 버튼을 켤지 정하는 힌트이고, 판정은 서버가 합니다. */
export function isPlaceNameValid(value: string): boolean {
  const length = placeNameLength(value)
  return length >= 1 && length <= PLACE_NAME_MAX_LENGTH
}
