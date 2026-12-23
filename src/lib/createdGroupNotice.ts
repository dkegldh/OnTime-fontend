/** 그룹을 만든 뒤 홈으로 넘기는 라우터 state */
export interface CreatedGroupState {
  createdGroupName: string
}

/** 라우터 state 에서 방금 만든 그룹 이름을 읽습니다. 없거나 형식이 다르면 null */
export function readCreatedGroupName(state: unknown): string | null {
  if (typeof state !== 'object' || state === null) return null
  const name = (state as Record<string, unknown>).createdGroupName
  return typeof name === 'string' ? name : null
}
