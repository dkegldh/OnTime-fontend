import { describe, expect, it } from 'vitest'
import { findInviteCodeProblem, normalizeInviteCode } from './inviteCode'

describe('초대 코드', () => {
  it('공백을 빼고 대문자로 맞춘다', () => {
    expect(normalizeInviteCode('  k7mq 2xpa\n')).toBe('K7MQ2XPA')
    expect(normalizeInviteCode('   ')).toBe('')
  })

  it('비었거나 백엔드가 받는 길이를 넘으면 안내한다', () => {
    expect(findInviteCodeProblem('')).toBe('초대 코드를 입력해 주세요.')
    expect(findInviteCodeProblem('A'.repeat(21))).toBe('메시지에서 초대 코드만 골라 입력해 주세요.')
    expect(findInviteCodeProblem('A'.repeat(20))).toBeNull()
  })
})
