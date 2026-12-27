import { useId, useRef, useState, type FormEvent } from 'react'
import type { MemberFineSummary } from '../api/fines'
import { useRecordPayment } from '../hooks/useFineActions'
import { isOutcomeUnknown, paymentAmountError } from '../lib/fines'
import { formatWon } from '../lib/money'
import { pendingAction, primaryAction, secondaryAction } from './actionStyles'
import { FieldError } from './FieldError'
import { fieldHint, textField } from './fieldStyles'
import { FocusOnMount } from './FocusOnMount'

interface RecordPaymentProps {
  groupId: number
  member: MemberFineSummary
  /** 금액 입력이 열려 있는지. 한 화면에서 하나만 엽니다. */
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 방장이 아니라고 거절됨. 이 영역이 사라지므로 안내는 화면이 맡습니다. */
  onForbidden: (message: string) => void
}

/** 금액이 문제라 입력칸으로 돌아가야 하는 에러 */
const AMOUNT_ERROR_CODES: ReadonlySet<string> = new Set(['VALIDATION_FAILED', 'PAYMENT_EXCEEDS_BALANCE'])

/** 받은 돈 기록: 금액 입력 → 확인 → 기록. 남은 벌금이 없으면 결과 안내만 보여줍니다. */
export function RecordPayment({ groupId, member, open, onOpenChange, onForbidden }: RecordPaymentProps) {
  const { userId, nickname, balance } = member
  const payment = useRecordPayment(groupId)
  const [input, setInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  /** 확인 단계에 올린 금액. null 이면 입력 단계입니다. */
  const [confirming, setConfirming] = useState<number | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const returning = useRef(false)
  const id = useId()

  const recorded = !open && payment.isSuccess ? payment.data.amount : null
  if (!open && balance <= 0 && recorded === null) return null

  function review(event: FormEvent) {
    event.preventDefault()
    const problem = paymentAmountError(input, balance)
    setError(problem)
    if (problem) inputRef.current?.focus()
    else setConfirming(Number(input))
  }

  function send(amount: number) {
    payment.record(
      { userId, amount },
      {
        onSuccess: () => {
          setInput('')
          setConfirming(null)
          onOpenChange(false)
        },
        onError: ({ code, message }) => {
          if (code === 'OWNER_ONLY') onForbidden(message)
          if (AMOUNT_ERROR_CODES.has(code)) {
            setError(message)
            setConfirming(null)
          }
        },
      },
    )
  }

  function close() {
    returning.current = true
    setError(null)
    payment.reset()
    onOpenChange(false)
  }

  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-3">
      <h2 id={`${id}-title`} className="text-base font-bold">
        받은 돈 기록
      </h2>
      {recorded !== null && (
        <FocusOnMount className="font-semibold">{formatWon(recorded)}을 납부로 기록했어요.</FocusOnMount>
      )}

      {!open && balance > 0 && (
        <>
          <p className={fieldHint}>앱에서 결제되지 않아요. {nickname}님에게 직접 받은 돈을 적어 두는 기록이에요.</p>
          <button
            ref={(button) => {
              if (button && returning.current) button.focus()
              returning.current = false
            }}
            type="button"
            onClick={() => {
              payment.reset()
              onOpenChange(true)
            }}
            className={secondaryAction}
          >
            납부 기록하기
          </button>
        </>
      )}

      {open && confirming === null && (
        <form onSubmit={review} noValidate className="flex flex-col gap-3">
          <label htmlFor={`${id}-amount`} className="text-sm font-medium">
            받은 금액
          </label>
          <div className="flex items-center gap-2">
            <input
              // 입력 단계로 들어올 때마다 새로 그려지므로 바로 적을 수 있게 합니다.
              ref={(node) => {
                if (node && !inputRef.current) node.focus()
                inputRef.current = node
              }}
              id={`${id}-amount`}
              inputMode="numeric"
              autoComplete="off"
              value={input}
              onChange={(event) => setInput(event.target.value.replace(/\D/g, ''))}
              aria-invalid={error !== null || undefined}
              aria-describedby={`${error ? `${id}-error ` : ''}${id}-hint`}
              className={`flex-1 text-right font-sign font-semibold tabular-nums ${textField}`}
            />
            <span className="text-[15px]">원</span>
            <button
              type="button"
              onClick={() => {
                setInput(String(balance))
                setError(null)
              }}
              className={`shrink-0 px-4! ${secondaryAction}`}
            >
              전액
            </button>
          </div>
          {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
          <p id={`${id}-hint`} className={fieldHint}>
            남은 벌금은 {formatWon(balance)}이에요. 일부만 받았으면 받은 만큼만 적어요.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={close} className={`px-2! ${secondaryAction}`}>
              취소
            </button>
            <button type="submit" className={`px-2! ${primaryAction}`}>
              다음
            </button>
          </div>
        </form>
      )}

      {open && confirming !== null && (
        <>
          <FocusOnMount>
            {nickname}님에게 <strong className="font-semibold">{formatWon(confirming)}</strong>을 받았다고 기록할까요? 기록하면
            되돌릴 수 없어요.
          </FocusOnMount>
          {payment.isError && (
            <p role="alert" className="text-sm font-semibold">
              {payment.error.message}
              {isOutcomeUnknown(payment.error) && ' 이미 기록됐을 수도 있으니 아래 내역을 확인해 주세요.'}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-disabled={payment.isPending || undefined}
              onClick={() => {
                if (payment.isPending) return
                payment.reset()
                setConfirming(null)
              }}
              className={`px-2! ${secondaryAction}`}
            >
              금액 고치기
            </button>
            <button
              type="button"
              aria-disabled={payment.isPending || undefined}
              onClick={() => send(confirming)}
              className={`px-2! ${primaryAction} ${pendingAction}`}
            >
              {payment.isPending ? '기록하고 있어요' : '기록하기'}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
