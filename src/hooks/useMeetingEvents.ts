import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { components } from '../api/generated/schema'
import { connectMeetingEvents, type ConnectionState } from '../api/meetingEvents'
import type { MeetingDetail } from '../api/meetings'
import { applyAttendanceEvent, applyMeetingStatus } from '../lib/attendance'
import { meetingQueryKey } from './useMeeting'
import { meQueryKey } from './useMe'

type UserResponse = components['schemas']['UserResponse']

/**
 * 회차의 실시간 상태를 받아 상세 쿼리(`useMeeting`)의 캐시에 반영합니다.
 * @param enabled 상세를 받았고 아직 끝나지 않은 회차일 때만 연결합니다.
 */
export function useMeetingEvents(meetingId: number, enabled: boolean): ConnectionState {
  const queryClient = useQueryClient()
  const [state, setState] = useState<ConnectionState>('idle')

  useEffect(() => {
    // 실시간을 쓸 수 없는 브라우저에서는 새로고침으로 봅니다.
    if (!enabled || typeof EventSource === 'undefined') return
    const queryKey = meetingQueryKey(meetingId)

    function update(change: (meeting: MeetingDetail) => MeetingDetail) {
      const before = queryClient.getQueryData<MeetingDetail>(queryKey)
      if (!before) return
      const after = change(before)
      if (after === before) return
      queryClient.setQueryData<MeetingDetail>(queryKey, after)
      // 받는 중이던 조회는 이 이벤트보다 오래된 상태일 수 있어 버립니다.
      return queryClient.cancelQueries({ queryKey })
    }

    return connectMeetingEvents(meetingId, {
      onStateChange: setState,
      onSnapshot: (meeting) => void update(() => meeting),
      onAttendance: async (event) => {
        const myUserId = queryClient.getQueryData<UserResponse>(meQueryKey)?.id
        await update((meeting) => applyAttendanceEvent(meeting, event, myUserId))
        // 내 정보를 아직 못 받아 누구의 상태인지 모르면, 내 상태(`myStatus`)를 놓치지 않게 상세를 다시 받습니다.
        if (myUserId === undefined) void queryClient.invalidateQueries({ queryKey })
      },
      onMeetingStatus: async (status) => {
        await update((meeting) => applyMeetingStatus(meeting, status))
        // 종료 직전의 도착이 빠졌을 수 있어 최종 상태를 한 번 다시 받습니다.
        if (status === 'CLOSED') void queryClient.invalidateQueries({ queryKey })
      },
      // 화면이 상세 조회의 에러(볼 수 없는 약속)로 바뀝니다.
      onRejected: () => void queryClient.invalidateQueries({ queryKey }),
    })
  }, [queryClient, meetingId, enabled])

  return enabled ? state : 'idle'
}
