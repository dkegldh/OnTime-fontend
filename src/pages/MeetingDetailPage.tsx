import { useParams } from 'react-router'
import type { ConnectionState } from '../api/meetingEvents'
import type { AttendanceStatus, MeetingAttendance, MeetingDetail } from '../api/meetings'
import { AttendanceActions } from '../components/AttendanceActions'
import { BackLink } from '../components/BackLink'
import { Destination } from '../components/Destination'
import { LateRules } from '../components/LateRules'
import { LoadError } from '../components/LoadError'
import { PageTitle } from '../components/PageTitle'
import { RouteLine, StopMarker, type RouteStop } from '../components/RouteLine'
import { stopStatusClass } from '../components/routeStopStyles'
import { TimeText } from '../components/TimeText'
import { useMe } from '../hooks/useMe'
import { useMeeting } from '../hooks/useMeeting'
import { useMeetingEvents } from '../hooks/useMeetingEvents'
import {
  attendanceLabel,
  attendanceTone,
  describeAttendance,
  meetingStatusLabel,
  splitByRoute,
  summarizeAttendances,
} from '../lib/attendance'
import { formatDateTime, formatRelativeInstant, formatTimeAfter } from '../lib/localDateTime'
import { formatWon } from '../lib/money'
import { parseResourceId } from '../lib/resourceId'
import NotFoundPage from './NotFoundPage'

/** 더 볼 수 없는 회차. 다시 불러와도 같으므로 홈으로 보냅니다. */
const UNAVAILABLE_CODES: ReadonlySet<string> = new Set(['MEETING_NOT_FOUND', 'NOT_GROUP_MEMBER'])

const timeOf = (instant: string | null) => (instant === null ? undefined : formatDateTime(instant)?.time)

/** 회차 상세: 일정과 장소, 내 상태, 멤버 현황, 지각 규칙, 출발·도착 버튼 */
export default function MeetingDetailPage() {
  const meetingId = parseResourceId(useParams().meetingId)
  if (meetingId === null) return <NotFoundPage />
  return <MeetingDetailView key={meetingId} meetingId={meetingId} />
}

function MeetingDetailView({ meetingId }: { meetingId: number }) {
  const query = useMeeting(meetingId)
  const { data: meeting, error } = query
  const connection = useMeetingEvents(meetingId, meeting !== undefined && meeting.status !== 'CLOSED')

  if (error && (!meeting || UNAVAILABLE_CODES.has(error.code))) {
    const unavailable = UNAVAILABLE_CODES.has(error.code)
    return (
      <LoadError
        pageTitle="약속"
        heading={unavailable ? '이 약속을 볼 수 없어요' : '약속을 불러오지 못했어요'}
        error={error}
        onRetry={unavailable ? undefined : () => void query.refetch()}
      />
    )
  }

  if (!meeting) {
    return (
      <section className="flex flex-1 flex-col">
        <PageTitle title="약속" />
        <BackLink to="/">내 그룹으로</BackLink>
        <p role="status" className="my-auto text-center text-ink-soft">
          약속을 불러오고 있어요.
        </p>
      </section>
    )
  }

  const at = formatDateTime(meeting.meetingAt)
  const relativeDay = meeting.status === 'SCHEDULED' ? formatRelativeInstant(meeting.meetingAt) : null

  return (
    <section className="flex flex-1 flex-col">
      {/* 그룹 화면이나 같은 그룹의 다른 회차와 구분되게 날짜를 앞에 둡니다. */}
      <PageTitle title={at ? `${at.date} 약속, ${meeting.groupName}` : meeting.groupName} />
      <BackLink to={`/groups/${meeting.groupId}`}>그룹으로</BackLink>
      <h1 className="mt-1 text-2xl font-bold">{meeting.groupName}</h1>
      <p className={`mt-1 text-sm ${meeting.status === 'ONGOING' ? 'font-semibold' : 'font-medium text-ink-soft'}`}>
        {meetingStatusLabel[meeting.status]}
      </p>
      <div className="mt-6 flex flex-col gap-9">
        <Destination>
          <p className="text-lg font-bold">
            {at?.date} <TimeText>{at?.time}</TimeText>
            {relativeDay && <span className="ml-2 text-sm font-semibold text-ink-soft">{relativeDay}</span>}
          </p>
          <p className="mt-0.5 text-[15px]">{meeting.placeName}</p>
        </Destination>
        <MyStatus meeting={meeting} />
        <Members
          meeting={meeting}
          connection={connection}
          updatedAt={query.dataUpdatedAt}
          refreshing={query.isFetching}
          errorMessage={error?.message}
          onRefresh={() => void query.refetch()}
        />
        <LateRules rules={meeting} meetingTime={at?.time ?? ''} />
      </div>
      <div className="mt-auto" />
      <AttendanceActions meeting={meeting} />
    </section>
  )
}

/** 상태는 서버 값 그대로 보여줍니다. 유예가 막 지났어도 기기 시계로 앞질러 지각이라고 하지 않습니다. */
function MyStatus({ meeting }: { meeting: MeetingDetail }) {
  const me = useMe()
  const { myStatus } = meeting
  const mine = meeting.attendances.find(({ userId }) => userId === me.data?.id)
  const shown = mine
    ? describeAttendance(mine)
    : myStatus && { label: attendanceLabel[myStatus], tone: attendanceTone[myStatus] }
  const arrivedTime = timeOf(mine?.arrivedAt ?? null)
  const departedTime = timeOf(mine?.departedAt ?? null)

  return (
    <section aria-labelledby="my-status-title" className="flex flex-col gap-3">
      <h2 id="my-status-title" className="text-base font-bold">
        내 상태
      </h2>
      {!myStatus || !shown ? (
        <p className="text-pretty text-[15px] text-ink-soft">
          약속이 시작된 뒤 그룹에 참여해서, 이 약속에는 참석 기록이 없어요.
        </p>
      ) : (
        <div className="flex items-center gap-4">
          <span className="flex w-10 shrink-0 justify-center">
            <StopMarker tone={shown.tone} />
          </span>
          <div className="min-w-0">
            <p>
              <span className={`text-lg font-bold ${stopStatusClass[shown.tone]}`}>{shown.label}</span>
              {(departedTime || arrivedTime) && (
                <span className="ml-3 text-[15px] text-ink-soft">
                  {departedTime && (
                    <>
                      <TimeText>{departedTime}</TimeText> 출발
                    </>
                  )}
                  {departedTime && arrivedTime && ', '}
                  {arrivedTime && (
                    <>
                      <TimeText>{arrivedTime}</TimeText> 도착
                    </>
                  )}
                </span>
              )}
            </p>
            <MyRule meeting={meeting} status={myStatus} />
          </div>
        </div>
      )}
    </section>
  )
}

/** 지각·결석이면 근거가 된 규칙을 함께 보여줍니다. 실제로 매겨진 벌금은 서버의 원장이 기준이라 여기서 확정하지 않습니다. */
function MyRule({ meeting, status }: { meeting: MeetingDetail; status: AttendanceStatus }) {
  const absent = status === 'ABSENT'
  if (!absent && status !== 'LATE' && status !== 'LATE_ARRIVED') return null
  const from = formatTimeAfter(timeOf(meeting.meetingAt) ?? '', absent ? meeting.absentAfterMinutes : meeting.graceMinutes)
  const times = absent ? 2 : 1
  return (
    <p className="mt-0.5 text-sm text-ink-soft">
      규칙: <TimeText>{from}</TimeText>부터 {absent ? '결석' : '지각'},{' '}
      {meeting.fineType === 'MONEY' ? `벌금 ${formatWon(meeting.fineAmount * times)}` : `벌칙 ${times}회`}
    </p>
  )
}

interface MembersProps {
  meeting: MeetingDetail
  connection: ConnectionState
  updatedAt: number
  refreshing: boolean
  errorMessage?: string
  onRefresh: () => void
}

function Members({ meeting, connection, updatedAt, refreshing, errorMessage, onRefresh }: MembersProps) {
  const me = useMe()
  const { onRoute, away } = splitByRoute(meeting.attendances)
  const updatedTime = timeOf(new Date(updatedAt).toISOString())

  const toStop = (attendance: MeetingAttendance): RouteStop => {
    const { label, tone } = describeAttendance(attendance)
    return {
      id: String(attendance.userId),
      name: attendance.nickname,
      isMe: attendance.userId === me.data?.id,
      status: label,
      time: timeOf(attendance.arrivedAt),
      departedTime: timeOf(attendance.departedAt),
      tone,
    }
  }

  return (
    <section aria-labelledby="attendance-title" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="attendance-title" className="text-base font-bold">
          멤버 현황
        </h2>
        <div className="flex items-center gap-3">
          {/* 다시 받으면 기준 시각이 바뀌므로, 스크린 리더도 새로고침이 끝난 것을 알 수 있습니다. */}
          <p role="status" className="text-sm text-ink-soft">
            {refreshing ? (
              '새로 받고 있어요'
            ) : connection === 'live' ? (
              '실시간 연결됨'
            ) : (
              <>
                <TimeText>{updatedTime}</TimeText> 기준
              </>
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              if (!refreshing) onRefresh()
            }}
            aria-disabled={refreshing || undefined}
            className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4 aria-disabled:opacity-50"
          >
            새로고침
          </button>
        </div>
      </div>
      {errorMessage && !refreshing && (
        <p role="alert" className="text-pretty text-sm font-semibold">
          {errorMessage} 마지막으로 받은 상태를 보여주고 있어요.
        </p>
      )}
      {/* 실시간으로 바뀐 인원을 스크린 리더도 알 수 있게 합니다. */}
      <div aria-live="polite" className="flex flex-col gap-3">
        {connection === 'reconnecting' && !errorMessage && (
          <p className="text-pretty text-sm font-semibold">
            실시간 연결이 끊겨서 다시 연결하고 있어요. 마지막으로 받은 상태를 보여주고 있어요.
          </p>
        )}
        <p className="text-pretty text-[15px] font-medium">{summarizeAttendances(meeting.attendances)}</p>
      </div>
      <RouteLine
        dense
        label="약속 장소로 가는 멤버"
        stops={[
          ...onRoute.map(toStop),
          { id: 'place', name: meeting.placeName, status: '약속', time: timeOf(meeting.meetingAt), tone: 'destination' },
        ]}
      />
      {away.length > 0 && (
        <div className="mt-3 flex flex-col gap-4 border-t border-rule pt-4">
          <h3 id="away-title" className="text-sm font-medium text-ink-soft">
            참석하지 않는 멤버
          </h3>
          <RouteLine dense connected={false} label="참석하지 않는 멤버" stops={away.map(toStop)} />
        </div>
      )}
    </section>
  )
}
