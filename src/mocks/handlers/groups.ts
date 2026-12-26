import { http, HttpResponse } from 'msw'
import type { components } from '../../api/generated/schema'
import { createMockGroupDetail, createMockMembers } from '../data/groupDetails'
import { nextMeetingOf } from '../data/groups'
import { meetingTimesOf } from '../data/meetings'
import { addDays, seoulTodayString, WEEKDAYS_FROM_MONDAY } from '../../lib/localDateTime'
import { db } from '../db'
import { errorResponse, requireAuth, type ErrorResponse } from '../responses'

type MeetingGroupPage = components['schemas']['CursorResponseMeetingGroupSummary']
type CreateMeetingGroupRequest = components['schemas']['CreateMeetingGroupRequest']
type MeetingGroupResponse = components['schemas']['MeetingGroupResponse']
type GroupMemberPage = components['schemas']['CursorResponseGroupMemberSummary']
type JoinGroupRequest = components['schemas']['JoinGroupRequest']
type InviteCodeResponse = components['schemas']['InviteCodeResponse']

const DEFAULT_SIZE = 20
const MAX_SIZE = 50

/** 비었으면 기본값, 정수가 아니면 NaN */
function readInt(value: string | null, fallback: number | null): number | null {
  if (value === null || value === '') return fallback
  return /^-?\d+$/.test(value) ? Number(value) : Number.NaN
}

const inRange = (value: number | null | undefined, min: number, max: number) =>
  typeof value === 'number' && value >= min && value <= max
const hasLength = (value: string | null | undefined, max: number) =>
  typeof value === 'string' && value.trim() !== '' && value.length <= max

/** 백엔드 생성 규칙. 어기면 백엔드처럼 `필드 이름: 안내 문구`, 맞으면 null */
function findInvalidField(body: CreateMeetingGroupRequest): string | null {
  if (!hasLength(body.name, 30)) return 'name: 이름을 1~30자로 입력해 주세요.'
  if (!hasLength(body.placeName, 50)) return 'placeName: 장소 이름을 1~50자로 입력해 주세요.'
  if (!inRange(body.latitude, -90, 90)) return 'latitude: 위도를 확인해 주세요.'
  if (!inRange(body.longitude, -180, 180)) return 'longitude: 경도를 확인해 주세요.'
  if (!inRange(body.graceMinutes, 0, 60)) return 'graceMinutes: 0~60 사이로 입력해 주세요.'
  if (!inRange(body.absentAfterMinutes, 1, 180)) return 'absentAfterMinutes: 1~180 사이로 입력해 주세요.'
  if (!inRange(body.arrivalRadiusM, 50, 1000)) return 'arrivalRadiusM: 50~1000 사이로 입력해 주세요.'
  if (body.absentAfterMinutes <= body.graceMinutes) {
    return 'absentAfterLongerThanGrace: 결석 판정 시간은 유예시간보다 길어야 해요.'
  }
  if (body.type === 'RECURRING') {
    const { startDate, endDate, daysOfWeek } = body
    if (!endDate || endDate < startDate || endDate > addDays(startDate, 89)) {
      return 'recurringPeriodValid: 종료일은 시작일부터 90일 안의 날짜로 정해 주세요.'
    }
    if (!daysOfWeek?.length) return 'recurringDaysPresent: 요일을 하나 이상 골라 주세요.'
  }
  const fineComplete =
    body.fineType === 'MONEY' ? inRange(body.fineAmount, 1, 1_000_000) : hasLength(body.penaltyText, 100)
  return fineComplete ? null : 'fineRuleComplete: 벌금은 1원~1,000,000원, 벌칙은 100자 이내로 입력해 주세요.'
}

/** 헷갈리는 문자(0, O, 1, I, L)를 뺀 대문자와 숫자 */
const INVITE_CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const INVITE_CODE_TTL_MS = 7 * 24 * 60 * 60 * 1000

function createInviteCode(): InviteCodeResponse {
  const code = Array.from(
    { length: 8 },
    () => INVITE_CODE_LETTERS[Math.floor(Math.random() * INVITE_CODE_LETTERS.length)],
  ).join('')
  return { code, expiresAt: new Date(Date.now() + INVITE_CODE_TTL_MS).toISOString() }
}

const findGroup = (groupId: string | readonly string[] | undefined) =>
  db.groups.find((group) => String(group.id) === groupId)
const groupNotFound = () => errorResponse(404, 'GROUP_NOT_FOUND', '그룹을 찾을 수 없어요.')

function createdResponse(group: MeetingGroupResponse, replayed: boolean) {
  const headers = new Headers({ Location: `/api/v1/meeting-groups/${group.id}` })
  if (replayed) headers.set('Idempotent-Replayed', 'true')
  return HttpResponse.json<MeetingGroupResponse>(group, { status: 201, headers })
}

export const groupHandlers = [
  http.post<never, CreateMeetingGroupRequest, MeetingGroupResponse | ErrorResponse>(
    '/api/v1/meeting-groups',
    async ({ request }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized

      const key = request.headers.get('Idempotency-Key')
      const rawBody = await request.text()
      const previous = key === null ? undefined : db.createdByKey.get(key)
      if (previous) {
        return previous.body === rawBody
          ? createdResponse(previous.group, true)
          : errorResponse(
              422,
              'IDEMPOTENCY_KEY_REUSED',
              '같은 Idempotency-Key 로 다른 요청을 보냈어요. 새 키로 보내 주세요.',
            )
      }

      const body = JSON.parse(rawBody) as CreateMeetingGroupRequest
      const invalid = findInvalidField(body)
      if (invalid) return errorResponse(400, 'VALIDATION_FAILED', invalid)
      const meetingAt = Date.parse(`${body.startDate}T${body.meetingTime}:00+09:00`)
      if (Number.isNaN(meetingAt)) return errorResponse(400, 'VALIDATION_FAILED', '입력값을 확인해 주세요.')
      const recurring = body.type === 'RECURRING'
      // 정기는 시작일이 오늘(한국 날짜)이면 시각이 지났어도 됩니다.
      if (recurring ? body.startDate < seoulTodayString() : meetingAt <= Date.now()) {
        return errorResponse(400, 'MEETING_TIME_IN_PAST', '약속 시간은 지금 이후로 정해 주세요.')
      }

      const money = body.fineType === 'MONEY'
      const group: MeetingGroupResponse = {
        id: Math.max(0, ...db.groups.map(({ id }) => id)) + 1,
        name: body.name,
        type: recurring ? 'RECURRING' : 'ONE_TIME',
        placeName: body.placeName,
        latitude: body.latitude,
        longitude: body.longitude,
        startDate: body.startDate,
        endDate: recurring ? (body.endDate ?? null) : null,
        daysOfWeek: recurring ? WEEKDAYS_FROM_MONDAY.filter((day) => body.daysOfWeek?.includes(day)) : null,
        meetingTime: body.meetingTime,
        graceMinutes: body.graceMinutes,
        absentAfterMinutes: body.absentAfterMinutes,
        arrivalRadiusM: body.arrivalRadiusM,
        fineType: body.fineType,
        fineAmount: money ? (body.fineAmount ?? 0) : 0,
        penaltyText: money ? null : (body.penaltyText ?? null),
        myRole: 'OWNER',
        createdAt: new Date().toISOString(),
      }
      const [firstMeeting] = meetingTimesOf(group)
      if (firstMeeting === undefined) {
        return errorResponse(
          400,
          'NO_MEETING_IN_PERIOD',
          '기간 안에 고른 요일의 약속이 없어요. 기간이나 요일을 바꿔 주세요.',
        )
      }
      const { id, name, type, placeName, startDate, meetingTime, myRole } = group
      const next = { nextMeetingId: id * 100, nextMeetingAt: new Date(firstMeeting).toISOString() }
      db.groups = [{ id, name, type, placeName, startDate, meetingTime, myRole, ...next }, ...db.groups]
      db.createdGroups.set(id, group)
      if (key !== null) db.createdByKey.set(key, { body: rawBody, group })
      return createdResponse(group, false)
    },
  ),

  http.post<never, JoinGroupRequest, MeetingGroupResponse | ErrorResponse>(
    '/api/v1/meeting-groups/members',
    async ({ request }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized

      const { inviteCode } = await request.json()
      if (!hasLength(inviteCode, 20)) return errorResponse(400, 'VALIDATION_FAILED', '입력값을 확인해 주세요.')
      const code = inviteCode.trim().toUpperCase()
      const invite = db.friendInvites.get(code)
      const mine = [...db.inviteCodes.values()].find((issued) => issued.code === code)
      const expiresAt = invite?.expiresAt ?? mine?.expiresAt
      if (expiresAt === undefined) return errorResponse(404, 'INVALID_INVITE_CODE', '초대 코드를 찾을 수 없어요.')
      // 만료 시각 정각부터 쓸 수 없습니다.
      if (Date.now() >= Date.parse(expiresAt)) {
        return errorResponse(400, 'INVITE_CODE_EXPIRED', '만료된 초대 코드예요. 새 코드를 받아 주세요.')
      }
      // 내가 방장인 그룹의 코드면 이미 멤버입니다.
      if (!invite || invite.joined) return errorResponse(409, 'ALREADY_MEMBER', '이미 참여한 그룹이에요.')

      invite.joined = true
      const id = Math.max(0, ...db.groups.map((group) => group.id)) + 1
      const seed = { ...invite.group, id, myRole: 'MEMBER' as const }
      const group = { ...seed, ...nextMeetingOf(seed, Date.now()) }
      db.groups = [group, ...db.groups]
      return createdResponse(createMockGroupDetail(group), false)
    },
  ),

  http.get<never, never, MeetingGroupPage | ErrorResponse>('/api/v1/meeting-groups', ({ request }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const params = new URL(request.url).searchParams
    const size = readInt(params.get('size'), DEFAULT_SIZE)
    const cursor = readInt(params.get('cursor'), null)
    if (size === null || Number.isNaN(size) || size < 1 || size > MAX_SIZE || Number.isNaN(cursor)) {
      return errorResponse(400, 'VALIDATION_FAILED', '입력값을 확인해 주세요.')
    }

    // 백엔드처럼 id 내림차순, 커서보다 작은 id 부터
    const remaining = db.groups.filter((group) => cursor === null || group.id < cursor)
    const items = remaining.slice(0, size)
    const hasNext = remaining.length > size
    return HttpResponse.json<MeetingGroupPage>({
      items,
      nextCursor: hasNext ? items[items.length - 1].id : null,
      hasNext,
    })
  }),

  http.get<{ groupId: string }, never, MeetingGroupResponse | ErrorResponse>(
    '/api/v1/meeting-groups/:groupId',
    ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized
      const group = findGroup(params.groupId)
      if (!group) return groupNotFound()
      return HttpResponse.json<MeetingGroupResponse>(db.createdGroups.get(group.id) ?? createMockGroupDetail(group))
    },
  ),

  http.get<{ groupId: string }, never, GroupMemberPage | ErrorResponse>(
    '/api/v1/meeting-groups/:groupId/members',
    ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized
      const group = findGroup(params.groupId)
      if (!group) return groupNotFound()

      const cursor = readInt(new URL(request.url).searchParams.get('cursor'), null)
      const members = createMockMembers(group, db.user)
      // 이번에 만든 그룹에는 아직 나만 있습니다.
      const joined = db.createdGroups.has(group.id) ? members.slice(0, 1) : members
      const remaining = joined.filter((member) => cursor === null || member.memberId > cursor)
      const items = remaining.slice(0, DEFAULT_SIZE)
      const hasNext = remaining.length > DEFAULT_SIZE
      return HttpResponse.json<GroupMemberPage>({
        items,
        nextCursor: hasNext ? items[items.length - 1].memberId : null,
        hasNext,
      })
    },
  ),

  http.post<{ groupId: string }, never, InviteCodeResponse | ErrorResponse>(
    '/api/v1/meeting-groups/:groupId/invite-codes',
    ({ request, params }) => {
      const unauthorized = requireAuth(request)
      if (unauthorized) return unauthorized
      const group = findGroup(params.groupId)
      if (!group) return groupNotFound()
      if (group.myRole !== 'OWNER') return errorResponse(403, 'OWNER_ONLY', '방장만 할 수 있어요.')

      // 다시 만들면 이전 코드는 바로 무효입니다.
      const inviteCode = createInviteCode()
      db.inviteCodes.set(group.id, inviteCode)
      return HttpResponse.json<InviteCodeResponse>(inviteCode, { status: 201 })
    },
  ),
]
