import type { ReactNode } from 'react'
import type { MeetingGroup } from '../api/groups'
import { formatTimeAfter } from '../lib/localDateTime'
import { formatWon } from '../lib/money'
import { TimeText } from './TimeText'

type LateRuleValues = Pick<
  MeetingGroup,
  'graceMinutes' | 'absentAfterMinutes' | 'arrivalRadiusM' | 'fineType' | 'fineAmount' | 'penaltyText'
>

/** 지각 규칙. 분 대신 실제 시각과 금액으로 풀어 씁니다. 회차에는 그 회차에 저장된 규칙을 넘깁니다. */
export function LateRules({ rules, meetingTime }: { rules: LateRuleValues; meetingTime: string }) {
  const lateAt = formatTimeAfter(meetingTime, rules.graceMinutes)
  const absentAt = formatTimeAfter(meetingTime, rules.absentAfterMinutes)
  const money = rules.fineType === 'MONEY'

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
              {lateAt ? <TimeText>{lateAt}</TimeText> : `약속 ${rules.graceMinutes}분 뒤`}부터
            </>
          }
          result={money ? formatWon(rules.fineAmount) : '벌칙 1회'}
        />
        <RuleRow
          term="결석"
          when={
            <>
              {absentAt ? <TimeText>{absentAt}</TimeText> : `약속 ${rules.absentAfterMinutes}분 뒤`}부터
            </>
          }
          result={money ? formatWon(rules.fineAmount * 2) : '벌칙 2회'}
        />
        {!money && <RuleRow term="벌칙" when={rules.penaltyText} />}
        <RuleRow
          term="도착"
          when={
            <>
              장소 <TimeText>{rules.arrivalRadiusM}m</TimeText> 안에서 누를 수 있어요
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
