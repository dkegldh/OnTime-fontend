import { Link, useParams } from 'react-router'
import type { MeetingGroup } from '../api/groups'
import { secondaryAction } from '../components/actionStyles'
import { BackLink } from '../components/BackLink'
import { Destination } from '../components/Destination'
import { GroupMeetings } from '../components/GroupMeetings'
import { GroupMembers } from '../components/GroupMembers'
import { GroupNotice } from '../components/GroupNotice'
import { InviteCodeSection } from '../components/InviteCodeSection'
import { LateRules } from '../components/LateRules'
import { LoadError } from '../components/LoadError'
import { PageTitle } from '../components/PageTitle'
import { TimeText } from '../components/TimeText'
import { useGroup } from '../hooks/useGroup'
import { fineTypeLabel } from '../lib/fines'
import { groupTypeLabel } from '../lib/groupLabels'
import { formatLocalDate, formatLocalTime, formatRelativeDay, formatWeekdays } from '../lib/localDateTime'
import { parseResourceId } from '../lib/resourceId'
import NotFoundPage from './NotFoundPage'

/** 더 볼 수 없는 그룹. 다시 불러와도 같으므로 홈으로 보냅니다. */
const UNAVAILABLE_CODES: ReadonlySet<string> = new Set(['GROUP_NOT_FOUND', 'NOT_GROUP_MEMBER'])

/** 그룹 상세: 일정과 장소, 회차, 초대 코드(방장), 규칙과 벌금, 멤버 */
export default function GroupDetailPage() {
  const groupId = parseResourceId(useParams().groupId)
  if (groupId === null) return <NotFoundPage />
  // 다른 그룹으로 바로 옮겨 가면 확인 중이던 상태가 남지 않게 새로 그립니다.
  return <GroupDetail key={groupId} groupId={groupId} />
}

function GroupDetail({ groupId }: { groupId: number }) {
  const group = useGroup(groupId)

  // 보던 그룹이 삭제됐거나 더는 멤버가 아니면, 받아 둔 정보를 계속 보여주지 않습니다.
  if (group.isError && (!group.data || UNAVAILABLE_CODES.has(group.error.code))) {
    const unavailable = UNAVAILABLE_CODES.has(group.error.code)
    return (
      <LoadError
        pageTitle="그룹"
        heading={unavailable ? '이 그룹을 볼 수 없어요' : '그룹을 불러오지 못했어요'}
        error={group.error}
        onRetry={unavailable ? undefined : () => void group.refetch()}
      />
    )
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

function GroupContent({ group }: { group: MeetingGroup }) {
  const isOwner = group.myRole === 'OWNER'
  return (
    <>
      <h1 className="mt-1 text-2xl font-bold">{group.name}</h1>
      <p className="mt-1 text-sm font-medium text-ink-soft">
        {groupTypeLabel[group.type]}
        {isOwner && ', 내가 방장이에요'}
      </p>
      <GroupNotice />
      <div className="mt-6 flex flex-col gap-9">
        <Schedule group={group} />
        <GroupMeetings groupId={group.id} recurring={group.type === 'RECURRING'} />
        {isOwner && <InviteCodeSection groupId={group.id} />}
        <div className="flex flex-col gap-3">
          <LateRules rules={group} meetingTime={group.meetingTime} />
          <Link to={`/groups/${group.id}/fines`} className={secondaryAction}>
            {fineTypeLabel[group.fineType]} 현황 보기
          </Link>
        </div>
        <GroupMembers groupId={group.id} />
      </div>
    </>
  )
}

/** 노선 위의 약속 장소. 홈 목록과 같이 일회성은 종착역, 정기는 계속 이어지는 경유역으로 그립니다. */
function Schedule({ group }: { group: MeetingGroup }) {
  const recurring = group.type === 'RECURRING'
  const time = formatLocalTime(group.meetingTime)
  const relativeDay = recurring ? null : formatRelativeDay(group.startDate)

  return (
    <Destination continues={recurring}>
      <p className="text-lg font-bold">
        {recurring ? formatWeekdays(group.daysOfWeek ?? []) : formatLocalDate(group.startDate)} <TimeText>{time}</TimeText>
        {relativeDay && <span className="ml-2 text-sm font-semibold text-ink-soft">{relativeDay}</span>}
      </p>
      {recurring && (
        <p className="text-[15px] text-ink-soft">
          {formatLocalDate(group.startDate)}부터
          {group.endDate && ` ${formatLocalDate(group.endDate)}까지`}
        </p>
      )}
      <p className="mt-0.5 text-[15px]">{group.placeName}</p>
    </Destination>
)
}
