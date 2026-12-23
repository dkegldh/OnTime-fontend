import { describe, expect, it } from 'vitest'
import { isPlaceNameValid, placeNameLength } from './placeName'

describe('장소 이름 길이', () => {
  it('앞뒤 공백을 빼고 센다', () => {
    expect(placeNameLength('  강남역 11번 출구 ')).toBe(10)
  })

  it('백엔드처럼 UTF-16 단위로 세어 이모지는 2자다', () => {
    expect(placeNameLength('😀')).toBe(2)
    expect(isPlaceNameValid('😀'.repeat(25))).toBe(true)
    expect(isPlaceNameValid('😀'.repeat(26))).toBe(false)
  })

  it('1~50자만 허용한다', () => {
    expect(isPlaceNameValid('   ')).toBe(false)
    expect(isPlaceNameValid('가')).toBe(true)
    expect(isPlaceNameValid('가'.repeat(50))).toBe(true)
    expect(isPlaceNameValid('가'.repeat(51))).toBe(false)
  })
})
