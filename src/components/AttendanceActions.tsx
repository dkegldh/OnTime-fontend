import { useEffect, useRef, useState, type Ref } from 'react'
import { isApiError } from '../api/errors'
import type { MeetingDetail, MyAttendance } from '../api/meetings'
import { LocationError, useAttendanceActions } from '../hooks/useAttendanceActions'
import { useHasPassed } from '../hooks/useHasPassed'
import { attendanceActionsFor, buttonsOpenAt } from '../lib/attendance'
import { formatDateTime, formatRelativeInstant, formatTimeAfter } from '../lib/localDateTime'
import { LOCATION_TIMEOUT_SECONDS, type LocationFailure } from '../platform/location'
import { pendingAction, primaryAction, secondaryAction } from './actionStyles'
import { TimeText } from './TimeText'

const locationMessage: Record<LocationFailure, string> = {
  denied: '위치 권한이 꺼져 있어요. 휴대폰이나 브라우저 설정에서 위치를 허용한 뒤 다시 눌러 주세요.',
  timeout: '위치를 찾는 데 시간이 너무 오래 걸렸어요. 실외나 창가에서 다시 눌러 주세요.',
  unavailable: '지금은 위치를 확인할 수 없어요. 휴대폰의 위치 서비스가 켜져 있는지 확인해 주세요.',
}

/** 출발한 자리에 도착 버튼이 나타나므로, 급하게 두 번 누른 손이 도착까지 누르지 않게 잠깐 막습니다. */
const SETTLE_MS = 1000

/** 화면 아래에 고정하는 출발·도착 버튼. 무엇을 누를 수 있는지는 서버가 준 내 상태로 정합니다. */
export function AttendanceActions({ meeting }: { meeting: MeetingDetail }) {
  const { depart, arrive, locating, cancelLocating, lastLocation } = useAttendanceActions(meeting.id)
  const opensAt = buttonsOpenAt(meeting.meetingAt)
  const open = useHasPassed(opensAt)
  const [openAtFirst] = useState(open)
  const [settling, setSettling] = useState(false)
  const actions = attendanceActionsFor(meeting)
  const resultRef = useRef<HTMLParagraphElement>(null)
  const errorRef = useRef<HTMLParagraphElement>(null)

  const sending = depart.isPending || (arrive.isPending && !locating)
  const result = arrive.data ?? depart.data
  const error = arrive.error ?? depart.error
  const hasButtons = actions.length > 0 && open

  // 누른 버튼이 사라지면 결과나 에러 안내로 포커스를 옮깁니다.
  useEffect(() => {
    if (result) resultRef.current?.focus({ preventScroll: true })
  }, [result])
  useEffect(() => {
    if (error && !hasButtons) errorRef.current?.focus({ preventScroll: true })
  }, [error, hasButtons])

  if (actions.length === 0 && !result && !error) return null

  function pressDepart() {
    if (sending) return
    // 도착을 잘못 눌렀어도 위치를 기다리지 않고 출발할 수 있습니다.
    if (locating) cancelLocating()
    else arrive.reset()
    depart.mutate(undefined, {
      onSuccess: () => {
        setSettling(true)
        setTimeout(() => setSettling(false), SETTLE_MS)
      },
    })
  }

  function pressArrive() {
    if (sending || locating || settling) return
    depart.reset()
    arrive.mutate()
  }

  const canDepart = actions.includes('depart')
  const justOpened = hasButtons && !openAtFirst && !result && !error

  return (
    <div
      data-bottom-bar
      className="sticky bottom-0 -mb-6 mt-9 border-t border-rule bg-paper pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] [@media(max-height:480px)]:static"
    >
      {result && <ResultText ref={resultRef} result={result} />}
      {error && (
        <div className="mb-3 text-pretty">
          <p ref={errorRef} role="alert" tabIndex={-1} className="rounded-lg text-[15px] font-semibold">
            {error instanceof LocationError ? locationMessage[error.reason] : error.message}
          </p>
          {isApiError(error) && error.code === 'ARRIVE_TOO_FAR' && lastLocation && (
            <p className="mt-1 text-sm text-ink-soft">
              <TimeText>{formatDateTime(new Date(lastLocation.checkedAt).toISOString())?.time}</TimeText>에 확인한 위치예요.
              {lastLocation.accuracyM > meeting.arrivalRadiusM &&
                ' 위치가 정확하지 않을 수 있으니 실외나 창가에서 다시 눌러 주세요.'}
            </p>
          )}
        </div>
      )}
      <p aria-live="polite" className={locating ? 'mb-3 text-[15px] font-semibold' : 'sr-only'}>
        {locating && `위치를 확인하고 있어요. 길면 ${LOCATION_TIMEOUT_SECONDS}초쯤 걸려요.`}
        {sending && '보내고 있어요.'}
        {justOpened && !locating && !sending && '이제 출발과 도착을 누를 수 있어요.'}
      </p>
      {actions.length > 0 && !open && <OpensAtText opensAt={opensAt} />}
      {hasButtons && (
        <>
          <Deadline meeting={meeting} />
          {!error && !locating && (
            <p className="-mt-2 mb-3 text-pretty text-sm text-ink-soft">
              {canDepart
                ? '출발은 되돌릴 수 없어요. 위치는 도착을 누를 때만 확인해요.'
                : `장소 ${meeting.arrivalRadiusM}m 안에서 눌러 주세요. 위치는 누를 때만 확인해요.`}
            </p>
          )}
          <div className={`grid gap-2 ${canDepart ? 'grid-cols-2' : ''}`}>
            <button
              type="button"
              onClick={pressArrive}
              aria-disabled={sending || locating || settling || undefined}
              className={`px-2! ${canDepart ? secondaryAction : primaryAction} ${arrive.isPending ? pendingAction : ''}`}
            >
              {locating ? '위치 확인 중' : arrive.isPending ? '보내는 중' : '도착하기'}
            </button>
            {canDepart && (
              <button
                type="button"
                onClick={pressDepart}
                aria-disabled={sending || undefined}
                className={`px-2! ${primaryAction} ${depart.isPending ? pendingAction : ''}`}
              >
                {depart.isPending ? '보내는 중' : '출발하기'}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

/** 다음 경계의 규칙. 기기 시계로 판정하지 않고, 회차에 저장된 규칙의 시각만 알려줍니다. */
function Deadline({ meeting }: { meeting: MeetingDetail }) {
  const late = meeting.myStatus === 'LATE'
  const meetingTime = formatDateTime(meeting.meetingAt)?.time ?? ''
  const at = formatTimeAfter(meetingTime, late ? meeting.absentAfterMinutes : meeting.graceMinutes)
  return (
    <p className="mb-3 text-[15px] font-medium">
      <TimeText>{at}</TimeText>부터 {late ? '결석이에요.' : '지각이에요.'}
    </p>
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
