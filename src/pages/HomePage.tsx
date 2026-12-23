import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import type { MeetingGroupSummary } from '../api/groups'
import { primaryAction, secondaryAction } from '../components/actionStyles'
import { PageTitle } from '../components/PageTitle'
import { useGroups } from '../hooks/useGroups'
import { useLogout } from '../hooks/useLogout'
import { readCreatedGroupName } from '../lib/createdGroupNotice'
import { formatLocalDate, formatLocalTime, formatRelativeDay } from '../lib/localDateTime'

const groupTypeLabel: Record<MeetingGroupSummary['type'], string> = {
  ONE_TIME: '일회성',
  RECURRING: '정기',
}

/**
 * 그룹 한 줄. 왼쪽 표식은 노선 모양으로 종류를 함께 알려줍니다(글자로도 씁니다).
 * - 일회성: 노선이 원에서 끝나는 종착역
 * - 정기: 노선이 원을 지나 계속 이어지는 경유역
 * 상세 화면이 생기기 전이라 아직 링크가 아닙니다.
 */
function GroupRow({ group }: { group: MeetingGroupSummary }) {
  const date = formatLocalDate(group.startDate)
  const time = formatLocalTime(group.meetingTime)
  const relativeDay = formatRelativeDay(group.startDate)
  const recurring = group.type === 'RECURRING'

  return (
    <li className="relative py-4 pl-10">
      {/* 원의 중심은 이름 줄 가운데(위에서 28px)입니다. */}
      <span
        className={`absolute top-0 left-[7px] w-1.5 bg-line ${recurring ? 'bottom-0' : 'h-7'}`}
        aria-hidden="true"
      />
      <span
        className="absolute top-[18px] left-0 size-5 rounded-full border-[3px] border-ink bg-paper"
        aria-hidden="true"
      />
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="line-clamp-2 text-base font-bold">{group.name}</h2>
          {group.myRole === 'OWNER' && <span className="shrink-0 text-sm font-medium text-ink-soft">방장</span>}
        </div>
        <p className="truncate text-[15px] text-ink-soft">{group.placeName}</p>
        <p className="text-sm font-medium text-ink-soft">
          {groupTypeLabel[group.type]}
          <span aria-hidden="true"> · </span>
          <span className="sr-only">, </span>
          {recurring ? (
            <>
              <time className="font-sign font-semibold text-ink tabular-nums">{time}</time>
              <span aria-hidden="true"> · </span>
              <span className="sr-only">, </span>
              {relativeDay && <span className="font-semibold text-ink">{relativeDay} </span>}
              {date} 시작
            </>
          ) : (
            <>
              {relativeDay && <span className="font-semibold text-ink">{relativeDay} </span>}
              <span className="font-semibold text-ink">{date}</span>{' '}
              <time className="font-sign font-semibold text-ink tabular-nums">{time}</time>
            </>
          )}
        </p>
      </div>
    </li>
  )
}

function GroupList() {
  const groups = useGroups()

  if (groups.isPending) {
    return (
      <p role="status" className="py-10 text-center text-ink-soft">
        그룹을 불러오고 있어요.
      </p>
    )
  }

  if (groups.isError && !groups.data) {
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center">
        <p role="alert">{groups.error.message}</p>
        <button type="button" onClick={() => void groups.refetch()} className={secondaryAction}>
          다시 시도
        </button>
      </div>
    )
  }

  if (groups.data.length === 0) {
    return (
      <div className="flex flex-col gap-2 py-10 text-center">
        <p className="text-lg font-bold">아직 속한 그룹이 없어요</p>
        <p className="text-pretty text-ink-soft">그룹을 만들거나 방장에게 받은 초대 코드로 참여하면 여기에 약속이 보여요.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <ul aria-label="내 그룹 목록" className="divide-y divide-rule border-y border-rule">
        {groups.data.map((group) => (
          <GroupRow key={group.id} group={group} />
        ))}
      </ul>
      {groups.isFetchNextPageError && (
        <p role="alert" className="text-center text-sm">
          {groups.error?.message}
        </p>
      )}
      {groups.hasNextPage && (
        <button
          type="button"
          onClick={() => void groups.fetchNextPage()}
          disabled={groups.isFetchingNextPage}
          className={secondaryAction}
        >
          {groups.isFetchingNextPage ? '불러오고 있어요' : groups.isFetchNextPageError ? '다시 불러오기' : '더 보기'}
        </button>
      )}
    </div>
  )
}

/** 방금 만든 약속 안내. 한 번 보여준 뒤 주소 기록에서 지워 새로고침하면 다시 나오지 않습니다. */
function CreatedNotice() {
  const location = useLocation()
  const navigate = useNavigate()
  const [name] = useState(() => readCreatedGroupName(location.state))

  useEffect(() => {
    if (readCreatedGroupName(location.state) !== null) void navigate('.', { replace: true, state: null })
  }, [location.state, navigate])

  if (name === null) return null
  return (
    <p role="status" className="mb-4 rounded-xl bg-wash px-4 py-3 text-[15px]">
      <span className="font-semibold">‘{name}’</span> 약속을 만들었어요.
    </p>
  )
}

/** 로그인 뒤 첫 화면: 내가 속한 그룹 목록 */
export default function HomePage() {
  const logout = useLogout()

  return (
    <section className="flex flex-1 flex-col">
      <PageTitle title="내 그룹" />
      <p className="font-sign text-sm font-semibold text-ink-soft">OnTime</p>
      <h1 className="mt-2 mb-3 text-2xl font-bold">내 그룹</h1>
      <CreatedNotice />
      <GroupList />
      <div className="mt-auto flex justify-center pt-10">
        <button
          type="button"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
          className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-medium text-ink-soft underline-offset-4 hover:text-ink hover:underline disabled:opacity-50"
        >
          {logout.isPending ? '로그아웃하고 있어요' : '로그아웃'}
        </button>
      </div>
      {/* 목록이 길어도 엄지가 닿는 화면 아래에 남깁니다. */}
      <div className="sticky bottom-0 -mb-6 bg-paper pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <Link to="/groups/new" className={`w-full ${primaryAction}`}>
          약속 만들기
        </Link>
      </div>
    </section>
  )
}
