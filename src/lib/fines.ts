import type { ApiError } from '../api/errors'
import type { FineLedgerItem, FineType, MemberFineSummary } from '../api/fines'
import { parseWholeNumber } from './groupForm'
import { formatDateTime } from './localDateTime'
import { formatWon } from './money'

export const fineTypeLabel: Record<FineType, string> = { MONEY: '벌금', TEXT: '벌칙' }

const penalties = (count: number) => `벌칙 ${count}회`

/**
 * 지금 남은 몫. 벌금 그룹은 잔액, 벌칙 그룹은 횟수입니다.
 * 중간에 종류를 바꿨으면 이전 종류로 남은 값을 `other` 로 함께 줍니다. 모두 서버가 계산한 값입니다.
 */
export function describeOwed(
  { balance, penaltyCount }: MemberFineSummary,
  fineType: FineType,
): { main: string; other: string | null } {
  return fineType === 'MONEY'
    ? { main: formatWon(balance), other: penaltyCount > 0 ? penalties(penaltyCount) : null }
    : { main: penalties(penaltyCount), other: balance > 0 ? formatWon(balance) : null }
}

/** `지각 1회, 결석 2회`. 면제된 것은 서버가 빼고 셉니다. 벌금이 모두 면제됐으면 없던 일처럼 쓰지 않습니다. */
export function describeCounts({ lateCount, absentCount, chargedAmount }: MemberFineSummary): string {
  const parts = [lateCount > 0 && `지각 ${lateCount}회`, absentCount > 0 && `결석 ${absentCount}회`].filter(Boolean)
  if (parts.length > 0) return parts.join(', ')
  return chargedAmount > 0 ? '모두 면제됨' : '지각·결석 없음'
}

/** 횟수에 이미 낸 금액을 붙입니다. 횟수와 남은 금액이 달라 보이는 까닭입니다. */
export const describeRecord = (member: MemberFineSummary) =>
  member.paidAmount > 0 ? `${describeCounts(member)}, ${formatWon(member.paidAmount)} 납부` : describeCounts(member)

/** 셀 것도 낼 것도 없는 멤버 */
export const hasNothingOwed = ({ lateCount, absentCount, balance }: MemberFineSummary) =>
  lateCount === 0 && absentCount === 0 && balance === 0

/** 줄어든 금액: `−3,000원`. 0원에는 부호를 붙이지 않습니다. */
export const formatReduction = (amount: number) => (amount > 0 ? `−${formatWon(amount)}` : formatWon(amount))

export interface LedgerEntry {
  title: string
  detail: string
  /** 금액이나 벌칙 횟수. 벌칙 면제처럼 쓸 값이 없으면 null */
  value: string | null
}

/** 원장 한 줄. 벌칙 회차의 기록은 금액이 0원이라 지각 1회, 결석 2회로 풀어 씁니다(백엔드 환산 규칙). */
export function describeLedgerItem({ type, reason, amount, meetingAt, createdAt }: FineLedgerItem): LedgerEntry {
  const meeting = `${(meetingAt && formatDateTime(meetingAt)?.date) ?? ''} 약속`
  if (type === 'PAYMENT') return { title: '납부', detail: `${formatDateTime(createdAt)?.date ?? ''}에 기록`, value: formatReduction(amount) }
  if (type === 'WAIVE') {
    return amount > 0
      ? { title: '벌금 면제', detail: meeting, value: formatReduction(amount) }
      : { title: '벌칙 면제', detail: meeting, value: null }
  }
  const absent = reason === 'ABSENT'
  return {
    title: absent ? '결석' : '지각',
    detail: meeting,
    value: amount > 0 ? formatWon(amount) : penalties(absent ? 2 : 1),
  }
}

/** 면제된 부과의 원장 번호. 최신순 목록에서 면제는 늘 원래 부과보다 앞에 있어, 받은 줄만으로 알 수 있습니다. */
export function waivedChargeIds(items: readonly FineLedgerItem[]): ReadonlySet<number> {
  return new Set(items.flatMap(({ refLedgerId }) => (refLedgerId === null ? [] : [refLedgerId])))
}

/** 적은 금액의 문제. 허용 여부는 서버가 정하고, 여기서는 보내기 전에 알 수 있는 것만 알려줍니다. */
export function paymentAmountError(input: string, balance: number): string | null {
  const amount = parseWholeNumber(input)
  if (amount === null) return '받은 금액을 적어 주세요.'
  if (amount < 1) return '1원부터 적을 수 있어요.'
  return amount > balance ? `남은 벌금 ${formatWon(balance)}까지 적을 수 있어요.` : null
}

/** 요청이 처리됐는지 알 수 없는 실패(응답을 못 받음, 5xx). 중복 방지 저장소가 꺼진 503 은 실행 전에 거절된 것입니다. */
export const isOutcomeUnknown = ({ fromServer, status, code }: ApiError) =>
  !fromServer || (status >= 500 && code !== 'IDEMPOTENCY_UNAVAILABLE')
