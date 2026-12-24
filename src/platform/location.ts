export type LocationFailure = 'denied' | 'timeout' | 'unavailable'

export type LocationResult =
  | { ok: true; latitude: number; longitude: number; accuracyM: number }
  | { ok: false; reason: LocationFailure }

/** 위치를 기다리는 가장 긴 시간(초). 화면 안내에도 씁니다. */
export const LOCATION_TIMEOUT_SECONDS = 15
/** GeolocationPositionError.code */
const PERMISSION_DENIED = 1
const TIMEOUT = 3

/**
 * 지금 위치를 한 번 읽습니다. 처음 부르면 브라우저가 권한을 묻습니다.
 * 전에 읽어 둔 위치는 쓰지 않습니다(도착 판정에 지난 위치를 보내지 않도록).
 */
export function readCurrentLocation(): Promise<LocationResult> {
  // https 나 localhost 가 아니면 브라우저가 권한 거부로 알려서, 설정을 고치라는 잘못된 안내가 나가지 않게 먼저 거릅니다.
  if (!('geolocation' in navigator) || window.isSecureContext === false) {
    return Promise.resolve({ ok: false, reason: 'unavailable' })
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({ ok: true, latitude: coords.latitude, longitude: coords.longitude, accuracyM: coords.accuracy }),
      ({ code }) =>
        resolve({
          ok: false,
          reason: code === PERMISSION_DENIED ? 'denied' : code === TIMEOUT ? 'timeout' : 'unavailable',
        }),
      { enableHighAccuracy: true, timeout: LOCATION_TIMEOUT_SECONDS * 1000, maximumAge: 0 },
    )
  })
}
