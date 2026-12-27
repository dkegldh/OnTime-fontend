import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { FineLedgerItem } from '../api/fines'
import { useFineLedger } from '../hooks/useFineLedger'
import { useFocusNewRow } from '../hooks/useFocusNewRow'
import { describeLedgerItem, waivedChargeIds } from '../lib/fines'
import { secondaryAction } from './actionStyles'
import { Chevron } from './Chevron'
import { WaiveFine } from './WaiveFine'

interface FineLedgerProps {
  groupId: number
  /** 이 멤버의 내역만. 비우면 모두의 내역에 이름을 붙여 보여줍니다. */
  userId?: number
  /** 방장이 부과를 면제할 수 있게 합니다. 비우면 조회만 합니다. */
  waiving?: {
    /** 이 멤버의 남은 벌금 */
    balance: number
    /** 확인 단계가 열린 부과의 원장 번호 */
    openId: number | null
    onOpenChange: (ledgerId: number | null) => void
    onForbidden: (message: string) => void
  }
}

/** 벌금 내역(최신순). 이 목록만 실패해도 요약은 그대로 보입니다. */
export function FineLedger({ groupId, userId, waiving }: FineLedgerProps) {
  const ledger = useFineLedger(groupId, userId)
  const listRef = useRef<HTMLUListElement>(null)
  const items = ledger.data ?? []
  const waived = waivedChargeIds(items)
  const markMore = useFocusNewRow(listRef, items.length, ledger.hasNextPage)

  return (
    <section aria-labelledby="ledger-title" className="flex flex-col gap-3">
      <h2 id="ledger-title" className="text-base font-bold">
        내역
      </h2>
      {ledger.isPending && (
        <p role="status" className="text-[15px] text-ink-soft">
          내역을 불러오고 있어요.
        </p>
      )}
      {ledger.data && items.length === 0 && (
        <p className="text-pretty text-[15px] text-ink-soft">아직 내역이 없어요. 지각이나 결석이 확정되면 여기에 남아요.</p>
      )}
      {items.length > 0 && (
        <ul ref={listRef} aria-labelledby="ledger-title" className="divide-y divide-rule border-y border-rule">
          {items.map((item) => (
            <LedgerRow key={item.id} item={item} waived={waived.has(item.id)} showName={userId === undefined}>
              {waiving && item.type === 'CHARGE' && (
                <WaiveFine
                  groupId={groupId}
                  charge={item}
                  waived={waived.has(item.id)}
                  balance={waiving.balance}
                  open={waiving.openId === item.id}
                  onOpenChange={(open) => waiving.onOpenChange(open ? item.id : null)}
                  onForbidden={waiving.onForbidden}
                />
              )}
            </LedgerRow>
          ))}
        </ul>
      )}
      {ledger.isError && (!ledger.data || ledger.isFetchNextPageError) && (
        <p role="alert" className="text-sm font-semibold">
          {ledger.error.message}
        </p>
      )}
      {ledger.isError && !ledger.data && (
        <button type="button" onClick={() => void ledger.refetch()} className={secondaryAction}>
          내역 다시 불러오기
        </button>
      )}
      {ledger.hasNextPage && (
        <button
          type="button"
          onClick={() => {
            if (ledger.isFetchingNextPage) return
            markMore()
            void ledger.fetchNextPage()
          }}
          aria-disabled={ledger.isFetchingNextPage || undefined}
          className={secondaryAction}
        >
          {ledger.isFetchingNextPage ? '불러오고 있어요' : ledger.isFetchNextPageError ? '다시 불러오기' : '내역 더 보기'}
        </button>
      )}
    </section>
  )
}

interface LedgerRowProps {
  item: FineLedgerItem
  waived: boolean
  showName: boolean
  /** 줄 아래에 붙는 동작 */
  children?: ReactNode
}

function LedgerRow({ item, waived, showName, children }: LedgerRowProps) {
  const { title, detail, value } = describeLedgerItem(item)
  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">
          {showName ? `${item.nickname}, ${title}` : title}
          {waived && <span className="font-medium text-ink-soft"> (면제됨)</span>}
        </span>{' '}
        <span className="mt-0.5 block text-pretty text-sm font-medium text-ink-soft">{detail}</span>
      </span>{' '}
      {value && (
        <span
          className={`shrink-0 text-[15px] font-semibold tabular-nums ${waived ? 'text-ink-soft line-through' : ''}`}
        >
          {value}
        </span>
      )}
    </>
  )
  const rowClass = 'flex min-h-14 items-center gap-2 py-3'
  return (
    <li tabIndex={-1}>
      {item.meetingId === null ? (
        // 꺾쇠 자리를 비워 금액이 세로로 맞게 합니다.
        <div className={`${rowClass} pr-7`}>{content}</div>
      ) : (
        <Link to={`/meetings/${item.meetingId}`} className={`${rowClass} transition-colors hover:bg-wash`}>
          {content}
          <Chevron />
        </Link>
      )}
      {children}
    </li>
  )
}
