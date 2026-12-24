import { useState } from 'react'
import { Link } from 'react-router'
import type { MeetingSummary } from '../api/meetings'
import { useGroupMeetings } from '../hooks/useGroupMeetings'
import { attendanceLabel, meetingStatusLabel, pickCurrentMeetings } from '../lib/attendance'
import { formatDateTime } from '../lib/localDateTime'
import { secondaryAction } from './actionStyles'
import { TimeText } from './TimeText'

function MeetingRow({ meeting }: { meeting: MeetingSummary }) {
  const at = formatDateTime(meeting.meetingAt)
  return (
    <li>
      <Link
        to={`/meetings/${meeting.id}`}
        className="flex min-h-14 items-center justify-between gap-3 py-3 transition-colors hover:bg-wash"
      >
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold">
            {at ? (
              <>
                {at.date} <TimeText>{at.time}</TimeText>
              </>
            ) : (
              meeting.meetingAt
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

/** 그룹의 회차. 진행 중이거나 다음인 회차부터 보여주고, 나머지는 펼쳐 봅니다. 이 목록만 실패해도 그룹 정보는 그대로 보입니다. */
export function GroupMeetings({ groupId, title }: { groupId: number; title: string }) {
  const meetings = useGroupMeetings(groupId)
  const [expanded, setExpanded] = useState(false)
  const all = meetings.data ?? []
  const current = pickCurrentMeetings(all)

  return (
    <section aria-labelledby="meetings-title" className="flex flex-col gap-3">
      <h2 id="meetings-title" className="text-base font-bold">
        {title}
      </h2>
      {meetings.isPending && (
        <p role="status" className="text-[15px] text-ink-soft">
          회차를 불러오고 있어요.
        </p>
      )}
      {meetings.isError && !meetings.data && (
        <>
          <p role="alert" className="text-sm font-semibold">
            {meetings.error.message}
          </p>
          <button type="button" onClick={() => void meetings.refetch()} className={secondaryAction}>
            회차 다시 불러오기
          </button>
        </>
      )}
      {all.length > 0 && (
        <ul aria-labelledby="meetings-title" className="divide-y divide-rule border-y border-rule">
          {(expanded ? all : current).map((meeting) => (
            <MeetingRow key={meeting.id} meeting={meeting} />
          ))}
        </ul>
      )}
      {all.length > current.length && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
          className={secondaryAction}
        >
          {expanded ? '접기' : `회차 ${all.length}개 모두 보기`}
        </button>
      )}
    </section>
  )
}
