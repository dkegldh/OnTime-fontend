import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearLoginRedirect,
  loginRedirectState,
  loginRedirectTarget,
  readLoginRedirect,
  saveLoginRedirect,
} from './loginRedirect'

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
    expect(loginRedirectTarget({ from: { pathname: '/\\evil.example.com', search: '', hash: '' } })).toBe('/')
    expect(loginRedirectTarget({ from: { pathname: '/login', search: '', hash: '' } })).toBe('/')
    expect(loginRedirectTarget({ from: { pathname: '/oauth/callback', search: '?code=x', hash: '' } })).toBe('/')
    expect(loginRedirectTarget({ from: { pathname: '/onboarding/nickname', search: '', hash: '' } })).toBe('/')
  })
})

describe('loginRedirectState', () => {
  it('주소를 다시 화면 state 로 나눈다', () => {
    expect(loginRedirectState('/groups/1?tab=fines#top')).toEqual({
      from: { pathname: '/groups/1', search: '?tab=fines', hash: '#top' },
    })
  })
})

describe('소셜 로그인을 거치는 동안 돌아갈 주소', () => {
  beforeEach(() => sessionStorage.clear())

  it('저장한 주소를 지우기 전까지 몇 번이든 같은 값으로 읽는다', () => {
    saveLoginRedirect({ from: { pathname: '/groups/1', search: '?tab=fines', hash: '' } })

    expect(readLoginRedirect()).toBe('/groups/1?tab=fines')
    expect(readLoginRedirect()).toBe('/groups/1?tab=fines')

    clearLoginRedirect()
    expect(readLoginRedirect()).toBe('/')
  })

  it('저장소에 앱 밖 주소가 들어 있으면 홈이다', () => {
    for (const saved of ['//evil.example.com', '/\\evil.example.com', 'https://evil.example.com/x']) {
      sessionStorage.setItem('ontime.loginRedirect', saved)
      expect(readLoginRedirect()).toBe('/')
    }
  })
})
