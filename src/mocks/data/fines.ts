import type { components } from '../../api/generated/schema'

type Schemas = components['schemas']
type FineLedgerItem = Schemas['FineLedgerItem']
type FineSummaryResponse = Schemas['FineSummaryResponse']
type GroupMemberSummary = Schemas['GroupMemberSummary']
type MeetingDetailResponse = Schemas['MeetingDetailResponse']

const MINUTE_MS = 60 * 1000
const DAY_MS = 24 * 60 * MINUTE_MS

/** 첫 회차에 지각한 뒤 그룹을 나간 멤버 */
const LEFT_MEMBER = { userId: 199, nickname: '이사간친구' }

/** 회차에 복사된 규칙이 벌칙(TEXT)인지. 원장의 금액은 0원으로 남습니다. */
const isPenalty = (item: FineLedgerItem) => item.type === 'CHARGE' && item.amount === 0

/**
 * 벌금 원장(오래된 순서). 끝난 회차의 지각 도착·결석마다 부과가 하나씩 있습니다.
 * `withHistory` 면 나간 멤버의 지각, 면제 한 번, 일부 납부 한 번을 더합니다.
 */
export function createMockLedger(
  groupId: number,
  meetings: MeetingDetailResponse[],
  myUserId: number,
  now: number,
  withHistory: boolean,
): FineLedgerItem[] {
  type Entry = Omit<FineLedgerItem, 'id' | 'refLedgerId'> & { waives?: Entry }
  const entries = meetings
    .filter(({ status }) => status === 'CLOSED')
    .flatMap((meeting, index): Entry[] => {
      const { id: meetingId, meetingAt, fineAmount, absentAfterMinutes } = meeting
      const createdAt = new Date(Date.parse(meetingAt) + absentAfterMinutes * MINUTE_MS).toISOString()
      const charge = (userId: number, nickname: string, reason: 'LATE' | 'ABSENT'): Entry => ({
        type: 'CHARGE',
        reason,
        amount: reason === 'ABSENT' ? fineAmount * 2 : fineAmount,
        userId,
        nickname,
        meetingId,
        meetingAt,
        createdAt,
      })
      return [
        ...meeting.attendances.flatMap(({ userId, nickname, status }) =>
          status === 'LATE_ARRIVED' || status === 'ABSENT'
            ? [charge(userId, nickname, status === 'ABSENT' ? 'ABSENT' : 'LATE')]
            : [],
        ),
        ...(withHistory && index === 0 ? [charge(LEFT_MEMBER.userId, LEFT_MEMBER.nickname, 'LATE')] : []),
      ]
    })

  if (withHistory) {
    const later = ({ createdAt }: Entry, days: number) => new Date(Date.parse(createdAt) + days * DAY_MS).toISOString()
    const late = entries.find(({ reason, userId }) => reason === 'LATE' && userId !== myUserId)
    const absent = entries.find(({ reason }) => reason === 'ABSENT')
    if (late) entries.push({ ...late, type: 'WAIVE', reason: null, createdAt: later(late, 1), waives: late })
    if (absent && absent.amount > 0) {
      const { userId, nickname } = absent
      const createdAt = later(absent, 2)
      entries.push({ type: 'PAYMENT', reason: null, amount: 2000, userId, nickname, meetingId: null, meetingAt: null, createdAt })
    }
  }

  const recorded = entries
    .filter(({ createdAt }) => Date.parse(createdAt) <= now)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
  const idOf = (entry: Entry) => groupId * 1000 + recorded.indexOf(entry) + 1
  return recorded.map((entry) => {
    const { waives, ...item } = entry
    return { ...item, id: idOf(entry), refLedgerId: waives ? idOf(waives) : null }
  })
}

/** 백엔드처럼 원장에서 계산합니다. 현재 멤버 전원(참여 순) 뒤에 기록이 남은 나간 멤버가 옵니다. */
export function summarizeMockLedger(
  { fineType, penaltyText }: Pick<FineSummaryResponse, 'fineType' | 'penaltyText'>,
  members: Pick<GroupMemberSummary, 'userId' | 'nickname' | 'profileImageUrl'>[],
  ledger: FineLedgerItem[],
): FineSummaryResponse {
  const left = ledger
    .filter(({ userId }, index) => !members.some((one) => one.userId === userId) && ledger.findIndex((one) => one.userId === userId) === index)
    .map(({ userId, nickname }) => ({ userId, nickname, profileImageUrl: null }))
  const waived = new Set(ledger.map(({ refLedgerId }) => refLedgerId))
  return {
    fineType,
    penaltyText,
    members: [...members, ...left].map(({ userId, nickname, profileImageUrl }) => {
      const rows = ledger.filter((item) => item.userId === userId)
      const sum = (type: FineLedgerItem['type']) =>
        rows.reduce((total, item) => (item.type === type ? total + item.amount : total), 0)
      const counted = rows.filter(({ id, type }) => type === 'CHARGE' && !waived.has(id))
      const [chargedAmount, waivedAmount, paidAmount] = [sum('CHARGE'), sum('WAIVE'), sum('PAYMENT')]
      return {
        userId,
        nickname,
        profileImageUrl,
        currentMember: members.some((one) => one.userId === userId),
        lateCount: counted.filter(({ reason }) => reason === 'LATE').length,
        absentCount: counted.filter(({ reason }) => reason === 'ABSENT').length,
        penaltyCount: counted.filter(isPenalty).reduce((total, { reason }) => total + (reason === 'ABSENT' ? 2 : 1), 0),
        chargedAmount,
        waivedAmount,
        paidAmount,
        balance: chargedAmount - waivedAmount - paidAmount,
      }
    }),
  }
}
