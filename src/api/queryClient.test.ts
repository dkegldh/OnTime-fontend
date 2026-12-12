import { describe, expect, it } from 'vitest'
import { ApiError } from './errors'
import { shouldRetryQuery } from './queryClient'

describe('shouldRetryQuery', () => {
  it('4xx 서버 에러는 재시도하지 않는다', () => {
    const error = ApiError.fromServer(404, { code: 'GROUP_NOT_FOUND', message: '그룹을 찾을 수 없어요.' })

    expect(shouldRetryQuery(0, error)).toBe(false)
  })

  it('네트워크 오류와 5xx 는 두 번까지 재시도한다', () => {
    const network = ApiError.fromClient(0, 'NETWORK_ERROR')
    const server = ApiError.fromClient(500, 'UNEXPECTED_RESPONSE')

    expect(shouldRetryQuery(0, network)).toBe(true)
    expect(shouldRetryQuery(1, server)).toBe(true)
    expect(shouldRetryQuery(2, server)).toBe(false)
  })
})
