/** 그룹을 만들거나 참여한 뒤 그룹 상세로 넘기는 라우터 state */
export interface GroupNoticeState {
  groupNotice: { kind: 'created' | 'joined'; groupName: string }
}

/** 라우터 state 에서 방금 만들거나 참여한 그룹 안내를 읽습니다. 없거나 형식이 다르면 null */
export function readGroupNotice(state: unknown): GroupNoticeState['groupNotice'] | null {
  const notice = (state as Partial<GroupNoticeState> | null)?.groupNotice
  if (typeof notice?.groupName !== 'string') return null
  return notice.kind === 'created' || notice.kind === 'joined' ? notice : null
}
