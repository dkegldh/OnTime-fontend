import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initialGroupForm, validateGroupForm, type GroupFormValues } from './groupForm'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-17T03:00:00Z') })
})
afterEach(() => {
  vi.useRealTimers()
})

const check = (patch: Partial<GroupFormValues>) =>
  validateGroupForm({
    ...initialGroupForm,
    type: 'RECURRING',
    startDate: '2026-12-21',
    endDate: '2026-12-21',
    daysOfWeek: ['MON'],
    ...patch,
  })

describe('정기 모임 기간 검사', () => {
  it('시작일과 종료일이 같아도 되고, 앞서면 안 된다', () => {
    expect(check({}).endDate).toBeUndefined()
    expect(check({ endDate: '2026-12-20' }).endDate).toBe('시작일과 같거나 뒤로 골라 주세요.')
  })

  it('시작일과 종료일을 포함해 90일까지다', () => {
    expect(check({ endDate: '2027-03-20' }).endDate).toBeUndefined()
    expect(check({ endDate: '2027-03-21' }).endDate).toBe('2027년 3월 20일 (토)까지 고를 수 있어요.')
  })

  it('요일이 없거나 기간 안에 고른 요일이 없으면 안내한다', () => {
    expect(check({ daysOfWeek: [] }).daysOfWeek).toBe('요일을 하나 이상 골라 주세요.')
    expect(check({ daysOfWeek: ['TUE'] }).daysOfWeek).toContain('이 기간에는 고른 요일이 없어요.')
    expect(check({}).daysOfWeek).toBeUndefined()
  })

  it('한 번뿐인 약속이면 요일과 종료일을 보지 않는다', () => {
    const errors = check({ type: 'ONE_TIME', endDate: '', daysOfWeek: [] })
    expect(errors).not.toHaveProperty('endDate')
    expect(errors).not.toHaveProperty('daysOfWeek')
  })
})
