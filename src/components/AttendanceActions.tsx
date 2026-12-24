import { useEffect, useRef, type Ref } from 'react'
import { isApiError } from '../api/errors'
import type { MeetingDetail, MyAttendance } from '../api/meetings'
import { LocationError, useAttendanceActions } from '../hooks/useAttendanceActions'
import { useHasPassed } from '../hooks/useHasPassed'
import { attendanceActionsFor, buttonsOpenAt } from '../lib/attendance'
import { formatDateTime, formatRelativeInstant } from '../lib/localDateTime'
import type { LocationFailure } from '../platform/location'
import { primaryAction, secondaryAction } from './actionStyles'
import { TimeText } from './TimeText'

const locationMessage: Record<LocationFailure, string> = {
  denied: '위치 권한이 꺼져 있어요. 휴대폰이나 브라우저 설정에서 위치를 허용한 뒤 다시 눌러 주세요.',
  timeout: '위치를 찾는 데 시간이 너무 오래 걸렸어요. 실외나 창가에서 다시 눌러 주세요.',
  unavailable: '지금은 위치를 확인할 수 없어요. 휴대폰의 위치 서비스가 켜져 있는지 확인해 주세요.',
}

/** 화면 아래에 고정하는 출발·도착 버튼. 무엇을 누를 수 있는지는 서버가 준 내 상태로 정합니다. */
export function AttendanceActions({ meeting }: { meeting: MeetingDetail }) {
  const { depart, arrive, locating, accuracyM } = useAttendanceActions(meeting.id)
  const opensAt = buttonsOpenAt(meeting.meetingAt)
  const open = useHasPassed(opensAt)
  const actions = attendanceActionsFor(meeting)
  const resultRef = useRef<HTMLParagraphElement>(null)

  const pending = depart.isPending || arrive.isPending
  const result = arrive.data ?? depart.data
  const error = arrive.error ?? depart.error

  // 누른 버튼이 사라지므로 결과 안내로 포커스를 옮깁니다.
  useEffect(() => {
    if (result) resultRef.current?.focus({ preventScroll: true })
  }, [result])

  if (actions.length === 0 && !result && !error) return null

  function press(action: 'depart' | 'arrive') {
    if (pending) return
    // 앞에서 누른 결과와 에러는 지우고 이번 것만 보여줍니다.
    depart.reset()
    arrive.reset()
    if (action === 'depart') depart.mutate()
    else arrive.mutate()
  }

  const canDepart = actions.includes('depart')
  const progress = locating ? '위치 확인 중' : pending ? '보내는 중' : null

  return (
    <div className="sticky bottom-0 -mb-6 mt-9 border-t border-rule bg-paper pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {result && <ResultText ref={resultRef} result={result} />}
      {error && (
        <p role="alert" className="mb-3 text-pretty text-[15px] font-semibold">
          {error instanceof LocationError ? locationMessage[error.reason] : error.message}
          {isApiError(error) &&
            error.code === 'ARRIVE_TOO_FAR' &&
            accuracyM !== null &&
            accuracyM > meeting.arrivalRadiusM &&
            ' 지금 위치가 정확하지 않을 수 있어요. 실외나 창가에서 다시 눌러 주세요.'}
        </p>
      )}
      <p aria-live="polite" className="sr-only">
        {progress && `${progress}이에요.`}
      </p>
      {actions.length > 0 && !open && <OpensAtText opensAt={opensAt} />}
      {actions.length > 0 && open && (
        <>
          <p className="mb-3 text-pretty text-sm text-ink-soft">
            {canDepart && '출발은 되돌릴 수 없어요. '}
            도착은 장소 <TimeText>{meeting.arrivalRadiusM}m</TimeText> 안에서, 누를 때만 위치를 확인해요.
          </p>
          <div className={`grid gap-2 ${canDepart ? 'grid-cols-2' : ''}`}>
            <button
              type="button"
              onClick={() => press('arrive')}
              aria-disabled={pending || undefined}
              className={`px-2! ${canDepart ? secondaryAction : primaryAction}`}
            >
              {arrive.isPending ? progress : '도착하기'}
            </button>
            {canDepart && (
              <button
                type="button"
                onClick={() => press('depart')}
                aria-disabled={pending || undefined}
                className={`px-2! ${primaryAction}`}
              >
                {depart.isPending ? progress : '출발하기'}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function ResultText({ result, ref }: { result: MyAttendance; ref: Ref<HTMLParagraphElement> }) {
  const at = formatDateTime(result.arrivedAt ?? result.departedAt ?? '')
  return (
    <p ref={ref} tabIndex={-1} className="mb-3 rounded-lg text-[15px] font-semibold">
      <TimeText>{at?.time}</TimeText>
      {result.status === 'MOVING' && '에 출발했어요.'}
      {result.status === 'ARRIVED' && '에 도착했어요.'}
      {result.status === 'LATE_ARRIVED' && '에 도착했어요. 지각 도착으로 기록됐어요.'}
    </p>
  )
}

function OpensAtText({ opensAt }: { opensAt: number }) {
  const instant = new Date(opensAt).toISOString()
  const at = formatDateTime(instant)
  return (
    <p className="text-pretty text-[15px] font-medium">
      {formatRelativeInstant(instant) !== '오늘' && `${at?.date} `}
      <TimeText>{at?.time}</TimeText>부터 출발과 도착을 누를 수 있어요.
    </p>
  )
}
