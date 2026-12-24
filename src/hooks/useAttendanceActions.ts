import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { isApiError, type ApiError } from '../api/errors'
import { arriveMeeting, departMeeting, type MeetingDetail, type MyAttendance } from '../api/meetings'
import { applyMyAttendance } from '../lib/attendance'
import { createIdempotencyKey } from '../lib/idempotencyKey'
import { readCurrentLocation, type LocationFailure } from '../platform/location'
import { meetingQueryKey } from './useMeeting'

/** 위치를 읽지 못해 도착 요청을 보내지 않았음 */
export class LocationError extends Error {
  readonly reason: LocationFailure
  constructor(reason: LocationFailure) {
    super(reason)
    this.name = 'LocationError'
    this.reason = reason
  }
}

/** 위치를 확인하는 중에 출발을 눌러, 도착 요청을 보내지 않고 그만둠 */
class ArriveCanceled extends Error {}

/**
 * 회차의 출발·도착. 누를 때와 끝난 뒤에 상세를 다시 받아, 그사이 바뀐 장소나 상태를 맞춥니다.
 * 응답을 못 받아 같은 내용을 다시 보내면 같은 키를 써서 두 번 실행되지 않습니다.
 */
export function useAttendanceActions(meetingId: number) {
  const queryClient = useQueryClient()
  const queryKey = meetingQueryKey(meetingId)
  const lastAttempt = useRef<{ content: string; key: string } | null>(null)
  const [locating, setLocating] = useState(false)
  /** 마지막으로 읽은 위치의 오차(m)와 읽은 시각. 너무 멀다는 응답을 설명할 때만 씁니다. */
  const [lastLocation, setLastLocation] = useState<{ accuracyM: number; checkedAt: number } | null>(null)
  /** 가장 최근의 위치 확인. 그만두면 null 이 되어 뒤늦게 온 위치를 보내지 않습니다. */
  const currentRead = useRef<symbol | null>(null)

  const refetchDetail = () => void queryClient.invalidateQueries({ queryKey })

  function keyFor(content: string): string {
    // 위치가 달라지면 다른 요청이므로 새 키를 씁니다(같은 키면 서버가 `IDEMPOTENCY_KEY_REUSED` 로 거절).
    if (lastAttempt.current?.content !== content) lastAttempt.current = { content, key: createIdempotencyKey() }
    return lastAttempt.current.key
  }

  async function handleSuccess(mine: MyAttendance) {
    lastAttempt.current = null
    // 누르기 전에 보낸 조회가 늦게 와서 방금 바뀐 상태를 덮지 않게 합니다.
    await queryClient.cancelQueries({ queryKey })
    queryClient.setQueryData<MeetingDetail>(queryKey, (meeting) => meeting && applyMyAttendance(meeting, mine))
    refetchDetail()
  }

  function handleError(error: ApiError | LocationError) {
    // 서버가 거절했으면 화면이 서버와 다를 수 있습니다(이미 처리됨, 장소 변경, 그룹 삭제 등).
    if (isApiError(error) && error.fromServer && error.status < 500) refetchDetail()
  }

  const depart = useMutation<MyAttendance, ApiError>({
    mutationFn: () => departMeeting(meetingId, keyFor('depart')),
    onMutate: refetchDetail,
    onSuccess: handleSuccess,
    onError: handleError,
  })

  const arrive = useMutation<MyAttendance, ApiError | LocationError>({
    mutationFn: async () => {
      const read = Symbol('location')
      currentRead.current = read
      setLocating(true)
      const location = await readCurrentLocation()
      if (currentRead.current !== read) throw new ArriveCanceled()
      currentRead.current = null
      setLocating(false)
      if (!location.ok) throw new LocationError(location.reason)
      setLastLocation({ accuracyM: location.accuracyM, checkedAt: Date.now() })
      const body = { latitude: location.latitude, longitude: location.longitude }
      return arriveMeeting(meetingId, body, keyFor(JSON.stringify(body)))
    },
    onMutate: refetchDetail,
    onSuccess: handleSuccess,
    onError: handleError,
  })

  /** 위치를 확인하는 중이면 그만둡니다. 이미 보낸 도착 요청은 그만둘 수 없습니다. */
  function cancelLocating() {
    currentRead.current = null
    setLocating(false)
    arrive.reset()
  }

  return { depart, arrive, locating, cancelLocating, lastLocation }
}
