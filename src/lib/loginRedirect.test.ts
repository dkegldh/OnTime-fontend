import { describe, expect, it } from 'vitest'
import { loginRedirectTarget } from './loginRedirect'

describe('loginRedirectTarget', () => {
  it('보호된 화면이 넘긴 주소를 쿼리와 해시까지 이어 붙인다', () => {
    expect(loginRedirectTarget({ from: { pathname: '/groups/1', search: '?tab=fines', hash: '#top' } })).toBe(
      '/groups/1?tab=fines#top',
    )
  })

  it('값이 없거나 형식이 다르면 홈이다', () => {
    expect(loginRedirectTarget(null)).toBe('/')
    expect(loginRedirectTarget(undefined)).toBe('/')
    expect(loginRedirectTarget({})).toBe('/')
    expect(loginRedirectTarget({ from: 'groups' })).toBe('/')
  })

  it('앱 밖 주소와 로그인 화면 자신으로는 보내지 않는다', () => {
    expect(loginRedirectTarget({ from: { pathname: '//evil.example.com', search: '', hash: '' } })).toBe('/')
    expect(loginRedirectTarget({ from: { pathname: 'https://evil.example.com', search: '', hash: '' } })).toBe('/')
    expect(loginRedirectTarget({ from: { pathname: '/login', search: '', hash: '' } })).toBe('/')
  })
})
