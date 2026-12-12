import { describe, expect, it } from 'vitest'
import { nicknameLength } from './nickname'

describe('nicknameLength', () => {
  it('앞뒤 공백을 빼고 센다', () => {
    expect(nicknameLength('  지각대장  ')).toBe(4)
    expect(nicknameLength(' 지각 ')).toBe(2)
    expect(nicknameLength('   ')).toBe(0)
  })

  it('가운데 공백은 센다', () => {
    expect(nicknameLength('지각 대장')).toBe(5)
  })

  it('이모지는 한 글자로 센다', () => {
    expect(nicknameLength('지각😀')).toBe(3)
    expect(nicknameLength('😀'.repeat(20))).toBe(20)
  })
})
