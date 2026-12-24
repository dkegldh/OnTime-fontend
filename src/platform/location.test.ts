import { afterEach, describe, expect, it, vi } from 'vitest'
import { readCurrentLocation } from './location'

afterEach(() => vi.unstubAllGlobals())

function stubGeolocation(getCurrentPosition: Geolocation['getCurrentPosition']) {
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } })
}

describe('readCurrentLocation', () => {
  it('지난 위치를 쓰지 않고 지금 위치와 오차를 읽는다', async () => {
    const read = vi.fn<Geolocation['getCurrentPosition']>((onSuccess) =>
      onSuccess({ coords: { latitude: 37.5, longitude: 127, accuracy: 12 } } as GeolocationPosition),
    )
    stubGeolocation(read)
    await expect(readCurrentLocation()).resolves.toEqual({ ok: true, latitude: 37.5, longitude: 127, accuracyM: 12 })
    expect(read.mock.calls[0][2]).toMatchObject({ maximumAge: 0, enableHighAccuracy: true })
  })

  it.each([
    [1, 'denied'],
    [2, 'unavailable'],
    [3, 'timeout'],
  ])('실패 코드 %i 는 %s 로 구분한다', async (code, reason) => {
    stubGeolocation((_, onError) => onError?.({ code } as GeolocationPositionError))
    await expect(readCurrentLocation()).resolves.toEqual({ ok: false, reason })
  })

  it('위치 기능이 없거나 안전하지 않은 주소면 unavailable', async () => {
    vi.stubGlobal('navigator', {})
    await expect(readCurrentLocation()).resolves.toEqual({ ok: false, reason: 'unavailable' })

    const read = vi.fn()
    stubGeolocation(read)
    vi.stubGlobal('isSecureContext', false)
    await expect(readCurrentLocation()).resolves.toEqual({ ok: false, reason: 'unavailable' })
    expect(read).not.toHaveBeenCalled()
  })
})
