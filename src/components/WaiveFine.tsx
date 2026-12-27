import { useRef } from 'react'
import type { FineLedgerItem } from '../api/fines'
import { useWaiveFine } from '../hooks/useFineActions'
import { describeLedgerItem, isOutcomeUnknown } from '../lib/fines'
import { pendingAction, primaryAction, secondaryAction } from './actionStyles'
import { FocusOnMount } from './FocusOnMount'

interface WaiveFineProps {
  groupId: number
  charge: FineLedgerItem
  waived: boolean
  /** 이 멤버의 남은 벌금(서버 값) */
  balance: number
  /** 확인 단계가 열려 있는지. 한 화면에서 하나만 엽니다. */
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 방장이 아니라고 거절됨. 이 버튼이 사라지므로 안내는 화면이 맡습니다. */
  onForbidden: (message: string) => void
}

/** 부과 한 줄 아래의 면제. 되돌릴 수 없으므로 그 자리에서 한 번 더 확인합니다. */
export function WaiveFine({ groupId, charge, waived, balance, open, onOpenChange, onForbidden }: WaiveFineProps) {
  const waive = useWaiveFine(groupId, charge.id)
  const returning = useRef(false)
  const { title, detail, value } = describeLedgerItem(charge)

  if (waive.isSuccess) return <FocusOnMount className="pb-3 font-semibold">면제했어요.</FocusOnMount>
  if (waived) {
    // 응답을 못 받았거나 이미 면제돼 있던 경우. 다시 받은 내역에서 면제를 확인했습니다.
    return waive.isError ? (
      <FocusOnMount className="pb-3 font-semibold">
        {waive.error.code === 'ALREADY_WAIVED' ? waive.error.message : '면제된 것을 확인했어요.'}
      </FocusOnMount>
    ) : null
  }

  // 전액 면제만 되므로 남은 벌금보다 크면 서버가 거절합니다. 누르기 전에 알려줍니다.
  if (!open && charge.amount > balance) {
    return balance > 0 ? (
      <p className="pb-3 text-pretty text-sm text-ink-soft">남은 벌금보다 커서 면제할 수 없어요.</p>
    ) : null
  }

  if (!open) {
    return (
      <button
        ref={(button) => {
          if (button && returning.current) button.focus()
          returning.current = false
        }}
        type="button"
        aria-label={`${detail} ${title} 면제하기`}
        onClick={() => onOpenChange(true)}
        className="-mt-2 mb-1 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
      >
        면제하기
      </button>
    )
  }

  return (
    <div className="flex flex-col gap-3 pb-4">
      <FocusOnMount>
        {detail}에 {title}한 {charge.nickname}님의{' '}
        <strong className="font-semibold">
          {charge.amount > 0 ? '벌금 ' : ''}
          {value}
        </strong>
        {charge.amount > 0 ? '을' : '를'} 모두 면제할까요? 면제하면 되돌릴 수 없어요.
      </FocusOnMount>
      {waive.isError && (
        <p role="alert" className="text-sm font-semibold">
          {waive.error.message}
          {isOutcomeUnknown(waive.error) && ' 면제됐을 수도 있으니 내역을 확인해 주세요.'}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-disabled={waive.isPending || undefined}
          onClick={() => {
            if (waive.isPending) return
            returning.current = true
            waive.reset()
            onOpenChange(false)
          }}
          className={`px-2! ${secondaryAction}`}
        >
          그대로 두기
        </button>
        <button
          type="button"
          aria-disabled={waive.isPending || undefined}
          onClick={() =>
            waive.waive({
              onSuccess: () => onOpenChange(false),
              onError: (error) => {
                if (error.code === 'OWNER_ONLY') onForbidden(error.message)
              },
            })
          }
          className={`px-2! ${primaryAction} ${pendingAction}`}
        >
          {waive.isPending ? '면제하고 있어요' : '면제하기'}
        </button>
      </div>
    </div>
  )
}
