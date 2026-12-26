import { useId } from 'react'
import { endDateError, GROUP_LIMITS, recurringDates, type GroupFormErrors, type GroupFormValues } from '../lib/groupForm'
import {
  addDays,
  formatLocalDate,
  formatLocalTime,
  formatWeekdays,
  isLocalDate,
  seoulTodayString,
  WEEKDAYS_FROM_MONDAY,
  weekdayLabel,
  type Weekday,
} from '../lib/localDateTime'
import { FieldError } from './FieldError'
import { fieldHint, fieldTitle, textField } from './fieldStyles'
import { TimeText } from './TimeText'

interface RecurringScheduleFieldsProps {
  values: GroupFormValues
  errors: GroupFormErrors
  /** 시작일이 지났다는 서버 문구 */
  startError?: string
  /** 기간 안에 고른 요일의 약속이 없다는 서버 문구 */
  periodError?: string
  onChange: (patch: Partial<GroupFormValues>) => void
}

/** 정기 모임의 요일, 시각, 기간. 모두 한국 시각 값 그대로 다룹니다. */
export function RecurringScheduleFields({ values, errors, startError, periodError, onChange }: RecurringScheduleFieldsProps) {
  const periodErrorId = useId()
  const hintId = useId()
  const { startDate, endDate, daysOfWeek } = values
  const daysError = errors.daysOfWeek
  const periodDescription = periodError ? `${periodErrorId} ${hintId}` : hintId
  const lastEndDate = isLocalDate(startDate) ? addDays(startDate, GROUP_LIMITS.periodDays - 1) : undefined

  return (
    <fieldset className="min-w-0">
      <legend className={fieldTitle}>요일, 시각, 기간</legend>
      <div className="mt-3 flex flex-col gap-5">
        <WeekdayField
          value={daysOfWeek}
          error={daysError}
          invalid={Boolean(periodError)}
          describedBy={periodError ? periodErrorId : undefined}
          onChange={(days) => onChange({ daysOfWeek: days })}
        />
        <ScheduleInput
          type="time"
          label="만나는 시각"
          value={values.meetingTime}
          error={errors.meetingTime}
          onChange={(meetingTime) => onChange({ meetingTime })}
        />
        <div className="grid grid-cols-2 items-start gap-2 max-[359px]:grid-cols-1 max-[359px]:gap-5">
          <ScheduleInput
            type="date"
            label="시작일"
            min={seoulTodayString()}
            value={startDate}
            error={startError ?? errors.startDate}
            invalid={Boolean(periodError)}
            describedBy={periodDescription}
            onChange={(next) => onChange({ startDate: next })}
          />
          <ScheduleInput
            type="date"
            label="종료일"
            min={startDate || seoulTodayString()}
            max={lastEndDate}
            value={endDate}
            error={errors.endDate}
            invalid={Boolean(periodError)}
            describedBy={periodDescription}
            onChange={(next) => onChange({ endDate: next })}
          />
        </div>
        {periodError && <FieldError id={periodErrorId}>{periodError}</FieldError>}
        <div>
          {/* 비어 있어도 남겨 두어야 처음 나온 미리보기도 스크린 리더가 읽습니다. */}
          <div aria-live="polite">
            {!daysError && !periodError && !errors.endDate && <SchedulePreview values={values} />}
          </div>
          <p id={hintId} className={fieldHint}>
            기간은 최대 {GROUP_LIMITS.periodDays}일{lastEndDate ? `, ${formatLocalDate(lastEndDate)}까지예요. ` : '이에요. '}
            만든 뒤에는 요일, 시각, 기간을 바꿀 수 없어요.
          </p>
        </div>
      </div>
    </fieldset>
  )
}

interface WeekdayFieldProps {
  value: readonly Weekday[]
  error?: string
  invalid: boolean
  describedBy?: string
  onChange: (days: Weekday[]) => void
}

function WeekdayField({ value, error, invalid, describedBy, onChange }: WeekdayFieldProps) {
  const errorId = useId()
  const toggle = (day: Weekday) =>
    // 고른 순서와 상관없이 월요일부터 둡니다.
    onChange(WEEKDAYS_FROM_MONDAY.filter((one) => (one === day ? !value.includes(day) : value.includes(one))))

  return (
    <fieldset className="min-w-0" aria-describedby={error ? errorId : describedBy}>
      <legend className="text-sm font-medium">요일</legend>
      <div className="mt-1.5 grid grid-cols-7 gap-1">
        {WEEKDAYS_FROM_MONDAY.map((day) => (
          <label
            key={day}
            className="relative flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-rule font-medium has-checked:border-ink has-checked:bg-ink has-checked:font-bold has-checked:text-paper has-aria-invalid:border-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
          >
            <input
              type="checkbox"
              checked={value.includes(day)}
              onChange={() => toggle(day)}
              aria-label={`${weekdayLabel[day]}요일`}
              aria-invalid={error || invalid ? true : undefined}
              className="absolute inset-0 cursor-pointer appearance-none rounded-xl focus-visible:outline-none"
            />
            <span aria-hidden="true">{weekdayLabel[day]}</span>
          </label>
        ))}
      </div>
      {error && (
        <div className="mt-2">
          <FieldError id={errorId}>{error}</FieldError>
        </div>
      )}
    </fieldset>
  )
}

interface ScheduleInputProps {
  type: 'date' | 'time'
  label: string
  value: string
  min?: string
  max?: string
  error?: string
  /** 안내는 다른 곳에 있지만 이 칸도 고쳐야 함 */
  invalid?: boolean
  describedBy?: string
  onChange: (value: string) => void
}

function ScheduleInput({ type, label, value, min, max, error, invalid, describedBy, onChange }: ScheduleInputProps) {
  const id = useId()
  const errorId = useId()
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {/* iOS 의 빈 날짜·시각 칸은 아무 글자도 없어서 라벨을 눈에 보이게 둡니다. */}
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        type={type}
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error || invalid ? true : undefined}
        aria-describedby={[error && errorId, describedBy].filter(Boolean).join(' ') || undefined}
        className={`${textField} px-3!`}
      />
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  )
}

/** 만들어질 일정. 오늘 약속이 이미 지났는지는 서버가 정하므로 오늘이 들어 있으면 따로 알립니다. */
function SchedulePreview({ values }: { values: GroupFormValues }) {
  const { startDate, endDate, daysOfWeek, meetingTime } = values
  if (daysOfWeek.length === 0 || meetingTime === '' || !isLocalDate(startDate) || !isLocalDate(endDate)) return null
  // 만들 수 없는 일정을 만들 수 있는 것처럼 보여주지 않습니다.
  const periodProblem = endDateError(startDate, endDate)
  if (periodProblem) return <p className="mb-2 text-pretty text-[15px]">종료일은 {periodProblem}</p>
  const dates = recurringDates(values)
  if (dates.length === 0) return <p className="mb-2 text-pretty text-[15px]">이 기간에는 고른 요일이 없어요.</p>
  const time = formatLocalTime(meetingTime)
  return (
    <div className="mb-2 flex flex-col gap-0.5 text-pretty text-[15px]">
      <p>
        <span className="font-semibold">{formatWeekdays(daysOfWeek)}</span> <TimeText>{time}</TimeText>에 모두{' '}
        <TimeText>{dates.length}</TimeText>번 만나요.
      </p>
      <p>첫 약속: {formatLocalDate(dates[0])}</p>
      {dates.length > 1 && <p>마지막 약속: {formatLocalDate(dates[dates.length - 1])}</p>}
      {dates[0] === seoulTodayString() && (
        <p className={fieldHint}>
          만들 때 오늘 <TimeText>{time}</TimeText>이 지났으면 {dates.length > 1 ? '오늘 약속은 빠져요.' : '만들 수 없어요.'}
        </p>
      )}
    </div>
  )
}
