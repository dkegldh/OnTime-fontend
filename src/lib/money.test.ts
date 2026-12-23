import { expect, it } from 'vitest'
import { formatWon } from './money'

it('원 단위 정수를 쉼표와 "원"으로 쓴다', () => {
  expect(formatWon(0)).toBe('0원')
  expect(formatWon(3000)).toBe('3,000원')
  expect(formatWon(1_000_000)).toBe('1,000,000원')
})
