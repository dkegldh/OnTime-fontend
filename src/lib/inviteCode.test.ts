import { describe, expect, it } from 'vitest'
import { findInviteCodeProblem, normalizeInviteCode } from './inviteCode'

describe('초대 코드', () => {
  it('공백을 빼고 대문자로 맞춘다', () => {
    expect(normalizeInviteCode('  k7mq 2xpa\n')).toBe('K7MQ2XPA')
    expect(normalizeInviteCode('   ')).toBe('')
  })

  it('비었거나, 너무 길거나, 영문·숫자가 아닌 글자가 섞이면 안내한다', () => {
    expect(findInviteCodeProblem('')).toBe('초대 코드를 입력해 주세요.')
    for (const code of ['A'.repeat(21), '초대코드K7MQ2XPA', 'K7MQ-2XPA', 'K7MQ2XPA.']) {
      expect(findInviteCodeProblem(code)).toBe('초대 코드는 영문과 숫자로만 되어 있어요. 코드만 골라 입력해 주세요.')
    }
    expect(findInviteCodeProblem('A'.repeat(20))).toBeNull()
  })
})
