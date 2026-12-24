import { useId, useState } from 'react'
import { Link } from 'react-router'
import type { MeetingSummary } from '../api/meetings'
import { useGroupMeetings } from '../hooks/useGroupMeetings'
import { attendanceLabel, meetingStatusLabel, pickCurrentMeetings } from '../lib/attendance'
import { formatDateTime } from '../lib/localDateTime'
import { secondaryAction } from './actionStyles'
import { TimeText } from './TimeText'

function MeetingRow({ meeting, title }: { meeting: MeetingSummary; title?: string }) {
  const at = formatDateTime(meeting.meetingAt)
  return (
    <li>
      <Link
        to={`/meetings/${meeting.id}`}
        className="flex min-h-14 items-center justify-between gap-3 py-3 transition-colors hover:bg-wash"
      >
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold">
            {title ?? (
              <>
                {at?.date} <TimeText>{at?.time}</TimeText>
              </>
            )}
          </span>{' '}
          <span className="mt-0.5 block text-sm font-medium text-ink-soft">
            <span className={meeting.status === 'ONGOING' ? 'font-semibold text-ink' : ''}>
              {meetingStatusLabel[meeting.status]}
            </span>
            , {meeting.myStatus ? `나는 ${attendanceLabel[meeting.myStatus]}` : '내 참석 기록 없음'}
          </span>
        </span>
        <svg viewBox="0 0 20 20" className="size-5 shrink-0 text-ink-soft" fill="none" aria-hidden="true">
          <path d="m7.5 4.5 5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>
    </li>
  )
}

const listClass = 'divide-y divide-rule border-y border-rule'

/** 펼쳤을 때 나오는 나머지 회차. 지금 회차의 자리는 그대로 두고 그 아래에 붙입니다. */
function MeetingGroup({ title, meetings }: { title: string; meetings: MeetingSummary[] }) {
  const titleId = useId()
  if (meetings.length === 0) return null
  return (
    <div className="flex flex-col gap-2 pt-2">
      <h3 id={titleId} className="text-sm font-medium text-ink-soft">
        {title}
      </h3>
      <ul aria-labelledby={titleId} className={listClass}>
        {meetings.map((meeting) => (
          <MeetingRow key={meeting.id} meeting={meeting} />
        ))}
      </ul>
    </div>
  )
}

/** 그룹의 회차. 진행 중이거나 다음인 회차부터 보여주고, 나머지는 펼쳐 봅니다. 이 목록만 실패해도 그룹 정보는 그대로 보입니다. */
export function GroupMeetings({ groupId, recurring }: { groupId: number; recurring: boolean }) {
  const meetings = useGroupMeetings(groupId)
  const [expanded, setExpanded] = useState(false)
  const all = meetings.data ?? []
  const current = pickCurrentMeetings(all)
  const others = all.filter((meeting) => !current.includes(meeting))
  const noun = recurring ? '회차' : '참석 현황'

  return (
    <section aria-labelledby="meetings-title" className="flex flex-col gap-3">
      <h2 id="meetings-title" className="text-base font-bold">
        {noun}
      </h2>
      {meetings.isPending && (
        <p role="status" className="text-[15px] text-ink-soft">
          {recurring ? '회차를' : '참석 현황을'} 불러오고 있어요.
        </p>
      )}
      {meetings.isError && !meetings.data && (
        <>
          <p role="alert" className="text-sm font-semibold">
            {meetings.error.message}
          </p>
          <button type="button" onClick={() => void meetings.refetch()} className={secondaryAction}>
            {noun} 다시 불러오기
          </button>
        </>
      )}
      {current.length > 0 && (
        <ul aria-labelledby="meetings-title" className={listClass}>
          {current.map((meeting) => (
            // 한 번뿐인 약속의 일시는 바로 위에 있으므로, 이 줄이 여는 화면을 알려줍니다.
            <MeetingRow key={meeting.id} meeting={meeting} title={recurring ? undefined : '멤버 현황 보기'} />
          ))}
        </ul>
      )}
      {expanded && (
        <>
          <MeetingGroup title="다음 회차" meetings={others.filter(({ status }) => status === 'SCHEDULED')} />
          <MeetingGroup title="지난 회차" meetings={others.filter(({ status }) => status !== 'SCHEDULED').reverse()} />
        </>
      )}
      {others.length > 0 && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
          className={secondaryAction}
        >
          {expanded ? '접기' : `다른 회차 ${others.length}개 보기`}
        </button>
      )}
    </section>
  )
}
