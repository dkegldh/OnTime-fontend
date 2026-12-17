import type { MeetingGroupSummary } from '../api/groups'
import { secondaryAction } from '../components/actionStyles'
import { PageTitle } from '../components/PageTitle'
import { useGroups } from '../hooks/useGroups'
import { useLogout } from '../hooks/useLogout'
import { formatLocalDate, formatLocalTime } from '../lib/localDateTime'

const groupTypeLabel: Record<MeetingGroupSummary['type'], string> = {
  ONE_TIME: '일회성',
  RECURRING: '정기',
}

/**
 * 그룹 한 줄. 왼쪽은 약속 장소(종착역)로 들어오는 노선 조각, 오른쪽은 이름·장소·일정입니다.
 * 상세 화면이 생기기 전이라 아직 링크가 아닙니다.
 */
function GroupRow({ group }: { group: MeetingGroupSummary }) {
  const date = formatLocalDate(group.startDate)
  const time = formatLocalTime(group.meetingTime)

  return (
    <li className="relative py-4 pl-10">
      {/* 줄 위쪽 경계에서 내려온 노선이 종착역 원으로 들어옵니다. 원의 중심은 이름 줄 가운데(위에서 28px)입니다. */}
      <span className="absolute top-0 left-[7px] h-7 w-2.5 bg-line" aria-hidden="true" />
      <span
        className="absolute top-4 left-0 size-6 rounded-full border-[5px] border-ink bg-paper"
        aria-hidden="true"
      />
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="truncate text-base font-bold">{group.name}</h2>
          {group.myRole === 'OWNER' && <span className="shrink-0 text-sm font-medium text-ink-soft">방장</span>}
        </div>
        <p className="truncate text-[15px] text-ink-soft">{group.placeName}</p>
        <p className="text-sm font-medium text-ink-soft">
          {groupTypeLabel[group.type]}
          <span aria-hidden="true"> · </span>
          <span className="sr-only">, </span>
          <span className="font-sign font-semibold text-ink tabular-nums">
            {date}
            {group.type === 'RECURRING' && <span className="font-sans font-medium text-ink-soft">부터</span>}{' '}
            {time}
          </span>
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
        <p className="text-ink-soft text-pretty">그룹을 만들거나 초대받아 참여하면 여기에 보여요.</p>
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

/** 로그인 뒤 첫 화면: 내가 속한 그룹 목록 */
export default function HomePage() {
  const logout = useLogout()

  return (
    <section className="flex flex-1 flex-col">
      <PageTitle title="내 그룹" />
      <p className="font-sign text-xl font-bold tracking-[-0.02em]">
        OnTime
      </p>
      <h1 className="mt-6 mb-2 text-xl font-bold">내 그룹</h1>
      <GroupList />
      <div className="mt-auto pt-10">
        <button
          type="button"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
          className={`w-full ${secondaryAction}`}
        >
          로그아웃
        </button>
      </div>
    </section>
  )
}
