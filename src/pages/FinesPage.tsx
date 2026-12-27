import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import type { FineSummary, FineType, MemberFineSummary } from '../api/fines'
import { secondaryAction } from '../components/actionStyles'
import { BackLink } from '../components/BackLink'
import { Chevron } from '../components/Chevron'
import { FineLedger } from '../components/FineLedger'
import { LoadError } from '../components/LoadError'
import { FocusOnMount } from '../components/FocusOnMount'
import { PageTitle } from '../components/PageTitle'
import { RecordPayment } from '../components/RecordPayment'
import { useFineSummary } from '../hooks/useFineSummary'
import { useGroup } from '../hooks/useGroup'
import { useMe } from '../hooks/useMe'
import { describeCounts, describeOwed, describeRecord, fineTypeLabel, formatReduction, hasNothingOwed } from '../lib/fines'
import { formatWon } from '../lib/money'
import { parseResourceId } from '../lib/resourceId'
import NotFoundPage from './NotFoundPage'

/** 더 볼 수 없는 그룹. 다시 불러와도 같으므로 홈으로 보냅니다. */
const UNAVAILABLE_CODES: ReadonlySet<string> = new Set(['GROUP_NOT_FOUND', 'NOT_GROUP_MEMBER'])

/** 그룹의 벌금: 내 몫, 멤버별 요약, 전체 내역. 주소에 멤버 번호가 있으면 그 멤버의 계산 근거와 내역(방장은 면제와 납부 기록) */
export default function FinesPage() {
  const params = useParams()
  const groupId = parseResourceId(params.groupId)
  const userId = params.userId === undefined ? undefined : parseResourceId(params.userId)
  if (groupId === null || userId === null) return <NotFoundPage />
  return <Fines key={`${groupId}/${userId}`} groupId={groupId} userId={userId} />
}

function Fines({ groupId, userId }: { groupId: number; userId?: number }) {
  const summary = useFineSummary(groupId)
  // 어느 그룹인지와 내가 방장인지 아는 데 씁니다. 실패해도 벌금은 볼 수 있습니다.
  const group = useGroup(groupId).data
  /** 열려 있는 동작: 납부 기록 또는 면제할 원장 번호. 주 버튼이 하나만 보이도록 한 번에 하나만 엽니다. */
  const [active, setActive] = useState<'payment' | number | null>(null)
  const [forbidden, setForbidden] = useState<string | null>(null)

  if (summary.isError && UNAVAILABLE_CODES.has(summary.error.code)) {
    return <LoadError pageTitle="벌금" heading="이 그룹을 볼 수 없어요" error={summary.error} />
  }

  const noun = fineTypeLabel[summary.data?.fineType ?? group?.fineType ?? 'MONEY']
  const member = summary.data?.members.find((one) => one.userId === userId)
  const canManage = member !== undefined && group?.myRole === 'OWNER' && forbidden === null
  const heading = userId === undefined ? noun : (member?.nickname ?? `멤버 ${noun}`)

  return (
    <section className="flex flex-1 flex-col">
      <PageTitle title={userId === undefined ? noun : `${heading} ${noun}`} />
      {userId === undefined ? (
        <BackLink to={`/groups/${groupId}`}>그룹으로</BackLink>
      ) : (
        <BackLink to={`/groups/${groupId}/fines`}>모두의 {noun}</BackLink>
      )}
      <h1 className="mt-1 text-2xl font-bold">{heading}</h1>
      <p className="mt-1 min-h-5 text-sm font-medium text-ink-soft">
        {group?.name}
        {member && !member.currentMember && `${group ? ', ' : ''}나간 멤버`}
      </p>
      <div className="mt-6 flex flex-col gap-9">
        {summary.isPending && (
          <p role="status" className="text-[15px] text-ink-soft">
            {noun} 요약을 불러오고 있어요.
          </p>
        )}
        {summary.isError && !summary.data && (
          <div className="flex flex-col gap-3">
            <p role="alert" className="text-sm font-semibold">
              {summary.error.message}
            </p>
            <button type="button" onClick={() => void summary.refetch()} className={secondaryAction}>
              요약 다시 불러오기
            </button>
          </div>
        )}
        {summary.data &&
          (userId === undefined ? (
            <GroupSummary groupId={groupId} summary={summary.data} />
          ) : member ? (
            <MemberSummary member={member} summary={summary.data} />
          ) : (
            <p className="text-pretty text-[15px] text-ink-soft">이 그룹에서 찾을 수 없는 멤버예요.</p>
          ))}
        {forbidden !== null && <FocusOnMount className="font-semibold">{forbidden}</FocusOnMount>}
        {canManage && (
          <RecordPayment
            groupId={groupId}
            member={member}
            open={active === 'payment'}
            onOpenChange={(open) => setActive(open ? 'payment' : null)}
            onForbidden={setForbidden}
          />
        )}
        {(userId === undefined || !summary.data || member) && (
          <FineLedger
            groupId={groupId}
            userId={userId}
            waiving={
              canManage
                ? {
                    balance: member.balance,
                    openId: typeof active === 'number' ? active : null,
                    onOpenChange: setActive,
                    onForbidden: setForbidden,
                  }
                : undefined
            }
          />
        )}
      </div>
    </section>
  )
}

/** 셀 것도 낼 것도 없는 멤버가 이보다 많으면 접어 둡니다. 내역이 너무 아래로 밀리지 않게 합니다. */
const MAX_QUIET_MEMBERS = 5

function GroupSummary({ groupId, summary }: { groupId: number; summary: FineSummary }) {
  const me = useMe()
  const [expanded, setExpanded] = useState(false)
  const { fineType, penaltyText, members } = summary
  const mine = members.find(({ userId }) => userId === me.data?.id)
  const noun = fineTypeLabel[fineType]
  const quiet = members.filter((member) => member !== mine && hasNothingOwed(member))
  const folds = quiet.length > MAX_QUIET_MEMBERS
  const rest = members.filter((member) => !quiet.includes(member))
  const shown = !folds ? members : expanded ? [...rest, ...quiet] : rest

  return (
    <>
      {mine && (
        <section aria-labelledby="my-fine-title" className="flex flex-col gap-1">
          <h2 id="my-fine-title" className="text-base font-bold">
            {fineType === 'MONEY' ? '내가 낼 벌금' : '내 벌칙'}
          </h2>
          <Owed member={mine} fineType={fineType} />
          <p className="text-[15px] text-ink-soft">{describeRecord(mine)}</p>
          {fineType === 'TEXT' && <p className="text-pretty text-[15px]">벌칙: {penaltyText}</p>}
          {mine.balance > 0 && (
            <p className="mt-1 text-pretty text-sm text-ink-soft">앱에서 결제하지 않고, 서로 직접 주고받아요.</p>
          )}
        </section>
      )}
      <section aria-labelledby="members-fine-title" className="flex flex-col gap-3">
        <h2 id="members-fine-title" className="text-base font-bold">
          멤버별 {noun}
        </h2>
        <ul aria-labelledby="members-fine-title" className="divide-y divide-rule border-y border-rule">
          {shown.map((member) => (
            <MemberRow
              key={member.userId}
              to={`/groups/${groupId}/fines/${member.userId}`}
              member={member}
              fineType={fineType}
              isMe={member === mine}
            />
          ))}
        </ul>
        {folds && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
            className={secondaryAction}
          >
            {expanded ? '접기' : `지각·결석 없는 멤버 ${quiet.length}명 보기`}
          </button>
        )}
      </section>
    </>
  )
}

function Owed({ member, fineType }: { member: MemberFineSummary; fineType: FineType }) {
  const { main, other } = describeOwed(member, fineType)
  return (
    <p className="text-2xl font-bold tabular-nums">
      {main}
      {other && <span className="text-base font-semibold">, {other}</span>}
    </p>
  )
}

interface MemberRowProps {
  to: string
  member: MemberFineSummary
  fineType: FineType
  isMe: boolean
}

function MemberRow({ to, member, fineType, isMe }: MemberRowProps) {
  const { main, other } = describeOwed(member, fineType)
  const note = isMe ? '나' : member.currentMember ? null : '나간 멤버'
  return (
    <li>
      <Link to={to} className="flex min-h-14 items-center gap-2 py-3 transition-colors hover:bg-wash">
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="truncate text-[15px] font-semibold">{member.nickname}</span>{' '}
            {note && <span className="shrink-0 text-sm font-medium text-ink-soft">{note}</span>}
          </span>{' '}
          <span className="mt-0.5 block text-sm font-medium text-ink-soft">{describeRecord(member)}</span>
        </span>{' '}
        <span className="shrink-0 text-right text-[15px] font-semibold tabular-nums">
          {main}
          {other && <span className="block text-sm">{other}</span>}
        </span>
        <Chevron />
      </Link>
    </li>
  )
}

/** 한 멤버의 계산 근거. 합계와 잔액은 서버 값 그대로입니다. */
function MemberSummary({ member, summary }: { member: MemberFineSummary; summary: FineSummary }) {
  const money = summary.fineType === 'MONEY' || member.chargedAmount > 0
  const penalty = summary.fineType === 'TEXT' || member.penaltyCount > 0
  return (
    <section aria-labelledby="member-fine-title" className="flex flex-col gap-3">
      <h2 id="member-fine-title" className="text-base font-bold">
        요약
      </h2>
      <dl className="divide-y divide-rule border-y border-rule">
        <SummaryRow term="횟수">{describeCounts(member)}</SummaryRow>
        {penalty && (
          <SummaryRow term="벌칙" strong={summary.fineType === 'TEXT'}>
            {member.penaltyCount}회
          </SummaryRow>
        )}
        {money && (
          <>
            <SummaryRow term="매겨진 벌금">{formatWon(member.chargedAmount)}</SummaryRow>
            <SummaryRow term="면제">{formatReduction(member.waivedAmount)}</SummaryRow>
            <SummaryRow term="납부">{formatReduction(member.paidAmount)}</SummaryRow>
            <SummaryRow term="남은 벌금" strong>
              {formatWon(member.balance)}
            </SummaryRow>
          </>
        )}
      </dl>
      {penalty && (
        <p className="text-pretty text-sm text-ink-soft">
          벌칙은 지각 1회, 결석 2회로 세요.{summary.penaltyText && ` 지금 벌칙은 ‘${summary.penaltyText}’예요.`}
        </p>
      )}
    </section>
  )
}

function SummaryRow({ term, strong = false, children }: { term: string; strong?: boolean; children: ReactNode }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 py-3 text-[15px] ${strong ? 'font-bold' : ''}`}>
      <dt className={strong ? '' : 'text-ink-soft'}>{term}</dt>
      <dd className={`text-right tabular-nums ${strong ? 'text-lg' : 'font-semibold'}`}>{children}</dd>
    </div>
  )
}
