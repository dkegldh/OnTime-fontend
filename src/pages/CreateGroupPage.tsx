import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { primaryAction } from '../components/actionStyles'
import { BackLink } from '../components/BackLink'
import { FieldError } from '../components/FieldError'
import { fieldHint, fieldTitle, textField } from '../components/fieldStyles'
import { PageTitle } from '../components/PageTitle'
import { PlacePicker } from '../components/PlacePicker'
import { RadioOption } from '../components/RadioOption'
import { RecurringScheduleFields } from '../components/RecurringScheduleFields'
import { TimeText } from '../components/TimeText'
import { useCreateGroup } from '../hooks/useCreateGroup'
import {
  GROUP_LIMITS,
  initialGroupForm,
  parseWholeNumber,
  recurringDates,
  toGroupRequest,
  validateGroupForm,
  type GroupFormErrors,
  type GroupFormValues,
} from '../lib/groupForm'
import type { GroupNoticeState } from '../lib/groupNotice'
import { isPlainEnter } from '../lib/keyboard'
import { formatLocalDate, formatLocalTime, formatTimeAfter, formatWeekdays, isLocalDate, seoulTodayString } from '../lib/localDateTime'
import { formatWon } from '../lib/money'

/** 약속 만들기. 한 번뿐인 약속과 정기 모임은 일정 칸만 다르고 나머지는 같습니다. */
export default function CreateGroupPage() {
  const [values, setValues] = useState<GroupFormValues>(initialGroupForm)
  // 처음 제출하기 전에는 빈 칸을 나무라지 않고, 그 뒤로는 고치는 대로 안내를 바꿉니다.
  const [submitted, setSubmitted] = useState(false)
  const createGroup = useCreateGroup()
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)
  const focusFirstInvalid = useRef(false)

  const errors = submitted ? validateGroupForm(values) : {}
  const serverError = createGroup.error
  const timeInPast = serverError?.code === 'MEETING_TIME_IN_PAST' ? serverError.message : undefined
  const noMeeting = serverError?.code === 'NO_MEETING_IN_PERIOD' ? serverError.message : undefined

  // 안내가 화면에 그려진 뒤 첫 번째 잘못된 칸으로 갑니다.
  useEffect(() => {
    if (!focusFirstInvalid.current) return
    focusFirstInvalid.current = false
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  })

  function update(patch: Partial<GroupFormValues>) {
    setValues((current) => ({ ...current, ...patch }))
    if (createGroup.isError) createGroup.reset()
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (createGroup.isPending) return
    setSubmitted(true)
    const request = toGroupRequest(values)
    if (request === null || Object.keys(validateGroupForm(values)).length > 0) {
      focusFirstInvalid.current = true
      return
    }
    createGroup.mutate(request, {
      onSuccess: (group) => {
        const state: GroupNoticeState = { groupNotice: { kind: 'created', groupName: group.name } }
        void navigate(`/groups/${group.id}`, { replace: true, state })
      },
      onError: (error) => {
        if (error.code === 'MEETING_TIME_IN_PAST' || error.code === 'NO_MEETING_IN_PERIOD') focusFirstInvalid.current = true
      },
    })
  }

  // 날짜는 만든 뒤 바꿀 수 없으므로, 입력칸의 엔터로는 제출하지 않고 키보드만 닫습니다.
  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.defaultPrevented || !isPlainEnter(event) || !(event.target instanceof HTMLInputElement)) return
    event.preventDefault()
    event.target.blur()
  }

  return (
    <section className="flex flex-1 flex-col">
      <PageTitle title="약속 만들기" />
      <BackLink to="/">내 그룹으로</BackLink>
      <h1 className="mt-1 text-2xl font-bold">약속 만들기</h1>

      <form ref={formRef} onSubmit={handleSubmit} onKeyDown={handleKeyDown} noValidate className="mt-7 flex flex-1 flex-col gap-9">
        <TypeField value={values.type} onChange={(type) => update({ type })} />
        <NameField value={values.name} error={errors.name} onChange={(name) => update({ name })} />
        {values.type === 'RECURRING' ? (
          <RecurringScheduleFields
            values={values}
            errors={errors}
            startError={timeInPast}
            periodError={noMeeting}
            onChange={update}
          />
        ) : (
          <ScheduleFields values={values} errors={errors} serverError={timeInPast} onChange={update} />
        )}
        <PlacePicker value={values.place} onChange={(place) => update({ place })} error={errors.place} />
        <RuleFields values={values} errors={errors} onChange={update} />
        <FineFields values={values} errors={errors} onChange={update} />

        <div className="mt-auto flex flex-col gap-3">
          {serverError && !timeInPast && !noMeeting && (
            <p role="alert" className="text-sm font-semibold">
              {serverError.message}
            </p>
          )}
          <RecurringSummary values={values} />
          {/* disabled 로 두면 실패했을 때 포커스를 잃습니다. 두 번 제출은 handleSubmit 이 막습니다. */}
          <button type="submit" aria-disabled={createGroup.isPending || undefined} className={primaryAction}>
            {createGroup.isPending ? '만들고 있어요' : '약속 만들기'}
          </button>
        </div>
      </form>
    </section>
  )
}

interface SectionProps {
  values: GroupFormValues
  errors: GroupFormErrors
  onChange: (patch: Partial<GroupFormValues>) => void
}

function TypeField({ value, onChange }: { value: GroupFormValues['type']; onChange: (type: GroupFormValues['type']) => void }) {
  const hintId = useId()
  return (
    <fieldset className="min-w-0" aria-describedby={hintId}>
      <legend className={fieldTitle}>약속 종류</legend>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <RadioOption name="type" label="한 번" checked={value === 'ONE_TIME'} onSelect={() => onChange('ONE_TIME')} />
        <RadioOption name="type" label="정기" checked={value === 'RECURRING'} onSelect={() => onChange('RECURRING')} />
      </div>
      <p id={hintId} className={`mt-3 ${fieldHint}`}>
        {value === 'RECURRING' ? '기간 안에 정한 요일마다 만나요.' : '하루만 만나는 약속이에요.'} 만든 뒤에는 종류를 바꿀 수
        없어요.
      </p>
    </fieldset>
  )
}

/** 되돌릴 수 없는 일정을 만들기 버튼 곁에서 한 번 더 보여줍니다. */
function RecurringSummary({ values }: { values: GroupFormValues }) {
  const count = recurringDates(values).length
  if (count === 0) return null
  return (
    <p className="text-pretty text-[15px]">
      {formatWeekdays(values.daysOfWeek)} <TimeText>{formatLocalTime(values.meetingTime)}</TimeText>, 모두{' '}
      <TimeText>{count}</TimeText>번이에요. 만든 뒤에는 일정을 바꿀 수 없어요.
    </p>
  )
}

function NameField({ value, error, onChange }: { value: string; error?: string; onChange: (value: string) => void }) {
  const id = useId()
  const errorId = useId()
  const length = value.trim().length
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className={fieldTitle}>
          약속 이름
        </label>
        <span
          className={`font-sign text-sm font-semibold tabular-nums ${length > GROUP_LIMITS.nameLength ? 'text-ink' : 'text-ink-soft'}`}
          aria-hidden="true"
        >
          {length}/{GROUP_LIMITS.nameLength}
        </span>
      </div>
      <input
        id={id}
        type="text"
        autoComplete="off"
        enterKeyHint="done"
        placeholder="예: 금요일 저녁 모임"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={textField}
      />
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  )
}

function ScheduleFields({ values, errors, serverError, onChange }: SectionProps & { serverError?: string }) {
  const dateId = useId()
  const timeId = useId()
  const hintId = useId()
  const dateErrorId = useId()
  const timeErrorId = useId()
  const serverErrorId = useId()
  const describe = (error: string | undefined, id: string) =>
    [serverError ? serverErrorId : error ? id : null, hintId].filter(Boolean).join(' ')
  const complete = isLocalDate(values.startDate) && values.meetingTime !== ''

  return (
    <fieldset className="min-w-0">
      <legend className={fieldTitle}>날짜와 시각</legend>
      <div className="mt-2 flex flex-col gap-2">
        {/* iOS 의 빈 날짜·시각 칸은 아무 글자도 없어서 라벨을 눈에 보이게 둡니다. */}
        <div className="grid grid-cols-2 gap-2 max-[359px]:grid-cols-1">
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor={dateId} className="text-sm font-medium">
              <span className="sr-only">약속 </span>날짜
            </label>
            <input
              id={dateId}
              type="date"
              min={seoulTodayString()}
              value={values.startDate}
              onChange={(event) => onChange({ startDate: event.target.value })}
              aria-invalid={errors.startDate || serverError ? true : undefined}
              aria-describedby={describe(errors.startDate, dateErrorId)}
              className={`${textField} px-3!`}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor={timeId} className="text-sm font-medium">
              <span className="sr-only">약속 </span>시각
            </label>
            <input
              id={timeId}
              type="time"
              value={values.meetingTime}
              onChange={(event) => onChange({ meetingTime: event.target.value })}
              aria-invalid={errors.meetingTime || serverError ? true : undefined}
              aria-describedby={describe(errors.meetingTime, timeErrorId)}
              className={`${textField} px-3!`}
            />
          </div>
        </div>
        {serverError && <FieldError id={serverErrorId}>{serverError}</FieldError>}
        {!serverError && errors.startDate && <FieldError id={dateErrorId}>{errors.startDate}</FieldError>}
        {!serverError && errors.meetingTime && <FieldError id={timeErrorId}>{errors.meetingTime}</FieldError>}
        {complete && (
          <p className="text-[15px]">
            <span className="font-semibold">{formatLocalDate(values.startDate)}</span>{' '}
            <TimeText>{formatLocalTime(values.meetingTime)}</TimeText>에 만나요.
          </p>
        )}
        <p id={hintId} className={fieldHint}>
          만든 뒤에는 날짜와 시각을 바꿀 수 없어요.
        </p>
      </div>
    </fieldset>
  )
}

function RuleFields({ values, errors, onChange }: SectionProps) {
  return (
    <fieldset className="min-w-0">
      <legend className={fieldTitle}>지각 규칙</legend>
      <div className="mt-3 divide-y divide-rule border-y border-rule">
        <NumberRow
          label="유예시간"
          hint="이 시간 전에 도착하면 지각이 아니에요"
          unit="분"
          value={values.graceMinutes}
          error={errors.graceMinutes}
          onChange={(graceMinutes) => onChange({ graceMinutes })}
        />
        <NumberRow
          label="결석 판정"
          hint="이 시간이 되면 결석이에요"
          unit="분"
          value={values.absentAfterMinutes}
          error={errors.absentAfterMinutes}
          onChange={(absentAfterMinutes) => onChange({ absentAfterMinutes })}
        />
        <NumberRow
          label="도착 인정 거리"
          hint="이 안에서 도착을 누를 수 있어요"
          unit="m"
          value={values.arrivalRadiusM}
          error={errors.arrivalRadiusM}
          onChange={(arrivalRadiusM) => onChange({ arrivalRadiusM })}
        />
      </div>
      <RuleSummary values={values} />
    </fieldset>
  )
}

interface NumberRowProps {
  label: string
  hint: string
  unit: string
  value: string
  error?: string
  onChange: (value: string) => void
}

function NumberRow({ label, hint, unit, value, error, onChange }: NumberRowProps) {
  const id = useId()
  const hintId = useId()
  const errorId = useId()
  return (
    <div className="py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <label htmlFor={id} className="text-[15px] font-semibold">
            {label}
          </label>
          <p id={hintId} className={fieldHint}>
            {hint}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <input
            id={id}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={value}
            onChange={(event) => onChange(event.target.value.replace(/\D/g, ''))}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${errorId} ${hintId}` : hintId}
            className="min-h-12 w-20 rounded-xl border border-rule bg-paper px-3 text-right font-sign text-lg font-semibold tabular-nums outline-offset-0 aria-invalid:border-ink"
          />
          <span className="w-4 text-[15px]">{unit}</span>
        </div>
      </div>
      {error && (
        <div className="mt-2">
          <FieldError id={errorId}>{error}</FieldError>
        </div>
      )}
    </div>
  )
}

/** 분으로 적은 규칙을 실제 시각으로 풀어 줍니다. 경계는 정각부터 다음 구간입니다. */
function RuleSummary({ values }: { values: GroupFormValues }) {
  const grace = parseWholeNumber(values.graceMinutes)
  const absent = parseWholeNumber(values.absentAfterMinutes)
  const { max: maxAbsent } = GROUP_LIMITS.absentAfterMinutes
  if (grace === null || absent === null || absent <= grace || absent > maxAbsent) return null
  const lateAt = formatTimeAfter(values.meetingTime, grace)
  const absentAt = formatTimeAfter(values.meetingTime, absent)
  if (lateAt === null || absentAt === null) return null

  return (
    <p className="mt-3 text-[15px]">
      <TimeText>{lateAt}</TimeText>
      부터 지각, <TimeText>{absentAt}</TimeText>
      부터 결석이에요.
    </p>
  )
}

function FineFields({ values, errors, onChange }: SectionProps) {
  const amountId = useId()
  const penaltyId = useId()
  const hintId = useId()
  const errorId = useId()
  const money = values.fineType === 'MONEY'
  const error = money ? errors.fineAmount : errors.penaltyText
  const describedBy = error ? `${errorId} ${hintId}` : hintId
  const amount = parseWholeNumber(values.fineAmount)
  const showAmounts = amount !== null && amount >= GROUP_LIMITS.fineAmount.min && amount <= GROUP_LIMITS.fineAmount.max

  return (
    <fieldset className="min-w-0">
      <legend className={fieldTitle}>늦으면</legend>
      <div className="mt-3 flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          <RadioOption name="fineType" label="벌금" checked={money} onSelect={() => onChange({ fineType: 'MONEY' })} />
          <RadioOption name="fineType" label="벌칙" checked={!money} onSelect={() => onChange({ fineType: 'TEXT' })} />
        </div>
        {money ? (
          <div className="flex items-center gap-2">
            <label htmlFor={amountId} className="sr-only">
              지각 벌금
            </label>
            <input
              id={amountId}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="예: 3000"
              value={values.fineAmount}
              onChange={(event) => onChange({ fineAmount: event.target.value.replace(/\D/g, '') })}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy}
              className={textField}
            />
            <span className="text-[15px]">원</span>
          </div>
        ) : (
          <>
            <label htmlFor={penaltyId} className="sr-only">
              벌칙 내용
            </label>
            <input
              id={penaltyId}
              type="text"
              autoComplete="off"
              enterKeyHint="done"
              placeholder="예: 커피 사기"
              value={values.penaltyText}
              onChange={(event) => onChange({ penaltyText: event.target.value })}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy}
              className={textField}
            />
          </>
        )}
        {error && <FieldError id={errorId}>{error}</FieldError>}
        <p id={hintId} className={fieldHint}>
          {money
            ? showAmounts
              ? `지각하면 ${formatWon(amount)}, 결석하면 두 배인 ${formatWon(amount * 2)}이에요.`
              : '결석하면 지각 벌금의 두 배예요.'
            : '지각하면 벌칙 1회, 결석하면 2회예요.'}
        </p>
      </div>
    </fieldset>
  )
}
