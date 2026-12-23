import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import type { ApiError } from '../api/errors'
import type { MeetingGroup } from '../api/groups'
import { primaryAction, secondaryAction } from '../components/actionStyles'
import { BackLink } from '../components/BackLink'
import { CreatedGroupNotice } from '../components/CreatedGroupNotice'
import { GroupMembers } from '../components/GroupMembers'
import { InviteCodeSection } from '../components/InviteCodeSection'
import { PageTitle } from '../components/PageTitle'
import { useGroup } from '../hooks/useGroup'
import { groupTypeLabel } from '../lib/groupLabels'
import { formatLocalDate, formatLocalTime, formatRelativeDay, formatTimeAfter, formatWeekdays } from '../lib/localDateTime'
import { formatWon } from '../lib/money'
import NotFoundPage from './NotFoundPage'

/** 더 볼 수 없는 그룹. 다시 불러와도 같으므로 홈으로 보냅니다. */
const UNAVAILABLE_CODES: ReadonlySet<string> = new Set(['GROUP_NOT_FOUND', 'NOT_GROUP_MEMBER'])

/** 그룹 상세: 일정과 장소, 초대 코드(방장), 규칙, 멤버 */
export default function GroupDetailPage() {
  const { groupId = '' } = useParams()
  if (!/^[1-9]\d{0,15}$/.test(groupId)) return <NotFoundPage />
  // 다른 그룹으로 바로 옮겨 가면 확인 중이던 상태가 남지 않게 새로 그립니다.
  return <GroupDetail key={groupId} groupId={Number(groupId)} />
}

function GroupDetail({ groupId }: { groupId: number }) {
  const group = useGroup(groupId)

  // 보던 그룹이 삭제됐거나 더는 멤버가 아니면, 받아 둔 정보를 계속 보여주지 않습니다.
  if (group.isError && (!group.data || UNAVAILABLE_CODES.has(group.error.code))) {
    return <GroupError error={group.error} onRetry={() => void group.refetch()} />
  }

  return (
    <section className="flex flex-1 flex-col">
      <PageTitle title={group.data?.name ?? '그룹'} />
      <BackLink to="/">내 그룹으로</BackLink>
      {group.data ? (
        <GroupContent group={group.data} />
      ) : (
        <p role="status" className="my-auto text-center text-ink-soft">
          그룹을 불러오고 있어요.
        </p>
      )}
    </section>
  )
}

function GroupError({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  const unavailable = UNAVAILABLE_CODES.has(error.code)
  return (
    <section className="my-auto flex flex-col items-center gap-3 text-center">
      <PageTitle title="그룹" />
      <h1 className="text-xl font-bold">{unavailable ? '이 그룹을 볼 수 없어요' : '그룹을 불러오지 못했어요'}</h1>
      <p role="alert" className="text-pretty text-ink-soft">
        {error.message}
      </p>
      <div className="mt-4 flex flex-col gap-2.5">
        {!unavailable && (
          <button type="button" onClick={onRetry} className={primaryAction}>
            다시 불러오기
          </button>
        )}
        <Link to="/" className={unavailable ? primaryAction : secondaryAction}>
          홈으로 가기
        </Link>
      </div>
    </section>
  )
}

function GroupContent({ group }: { group: MeetingGroup }) {
  const isOwner = group.myRole === 'OWNER'
  return (
    <>
      <h1 className="mt-1 text-2xl font-bold">{group.name}</h1>
      <p className="mt-1 text-sm font-medium text-ink-soft">
        {groupTypeLabel[group.type]}
        {isOwner && ', 내가 방장이에요'}
      </p>
      <CreatedGroupNotice />
      <div className="mt-6 flex flex-col gap-9">
        <Schedule group={group} />
        {isOwner && <InviteCodeSection groupId={group.id} />}
        <Rules group={group} />
        <GroupMembers groupId={group.id} />
      </div>
    </>
  )
}

function Time({ children }: { children: ReactNode }) {
  return <span className="font-sign font-semibold tabular-nums">{children}</span>
}

/** 노선 위의 약속 장소. 홈 목록과 같이 일회성은 종착역, 정기는 계속 이어지는 경유역으로 그립니다. */
function Schedule({ group }: { group: MeetingGroup }) {
  const recurring = group.type === 'RECURRING'
  const time = formatLocalTime(group.meetingTime)
  const relativeDay = recurring ? null : formatRelativeDay(group.startDate)

  return (
    <section aria-label="일정과 장소" className="relative flex items-center gap-4 border-y border-rule py-5">
      <span
        className={`absolute top-0 left-[13px] w-1.5 bg-line ${recurring ? 'bottom-0' : 'h-1/2'}`}
        aria-hidden="true"
      />
      <span className="relative size-8 shrink-0 rounded-full border-[6px] border-ink bg-paper" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-lg font-bold">
          {recurring ? formatWeekdays(group.daysOfWeek ?? []) : formatLocalDate(group.startDate)} <Time>{time}</Time>
          {relativeDay && <span className="ml-2 text-sm font-semibold text-ink-soft">{relativeDay}</span>}
        </p>
        {recurring && (
          <p className="text-[15px] text-ink-soft">
            {formatLocalDate(group.startDate)}부터
            {group.endDate && ` ${formatLocalDate(group.endDate)}까지`}
          </p>
        )}
        <p className="mt-0.5 text-[15px]">{group.placeName}</p>
      </div>
    </section>
  )
}

function Rules({ group }: { group: MeetingGroup }) {
  const lateAt = formatTimeAfter(group.meetingTime, group.graceMinutes)
  const absentAt = formatTimeAfter(group.meetingTime, group.absentAfterMinutes)
  const money = group.fineType === 'MONEY'

  return (
    <section aria-labelledby="rules-title" className="flex flex-col gap-3">
      <h2 id="rules-title" className="text-base font-bold">
        지각 규칙
      </h2>
      <dl className="divide-y divide-rule border-y border-rule">
        <RuleRow
          term="지각"
          when={
            <>
              {lateAt ? <Time>{lateAt}</Time> : `약속 ${group.graceMinutes}분 뒤`}부터
            </>
          }
          result={money ? formatWon(group.fineAmount) : '벌칙 1회'}
        />
        <RuleRow
          term="결석"
          when={
            <>
              {absentAt ? <Time>{absentAt}</Time> : `약속 ${group.absentAfterMinutes}분 뒤`}부터
            </>
          }
          result={money ? formatWon(group.fineAmount * 2) : '벌칙 2회'}
        />
        {!money && <RuleRow term="벌칙" when={group.penaltyText} />}
        <RuleRow
          term="도착"
          when={
            <>
              장소 <Time>{group.arrivalRadiusM}m</Time> 안에서 누를 수 있어요
            </>
          }
        />
      </dl>
    </section>
  )
}

function RuleRow({ term, when, result }: { term: string; when: ReactNode; result?: string }) {
  return (
    <div className="flex items-baseline gap-4 py-3 text-[15px]">
      <dt className="w-8 shrink-0 font-semibold">{term}</dt>
      <dd className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
        <span className="min-w-0">{when}</span>{' '}
        {result && <span className="shrink-0 font-semibold tabular-nums">{result}</span>}
      </dd>
    </div>
  )
}
