import type { components } from '../../api/generated/schema'

type MeetingGroupSummary = components['schemas']['MeetingGroupSummary']
type NextMeeting = Pick<MeetingGroupSummary, 'nextMeetingId' | 'nextMeetingAt'>
type GroupSeed = Omit<MeetingGroupSummary, keyof NextMeeting>

/** 직접 쓴 최근 그룹. 일회성·정기, 방장·멤버, 긴 이름·장소가 섞여 있습니다. */
const recentGroups: GroupSeed[] = [
  {
    id: 24,
    name: '금요일 저녁 모임',
    type: 'ONE_TIME',
    placeName: '강남역 11번 출구',
    startDate: '2026-12-18',
    meetingTime: '19:00',
    myRole: 'OWNER',
  },
  {
    id: 23,
    name: '알고리즘 스터디',
    type: 'RECURRING',
    placeName: '신촌 스터디카페 3층',
    startDate: '2026-12-07',
    meetingTime: '10:00',
    myRole: 'MEMBER',
  },
  {
    id: 22,
    name: '대학 동기 송년회 겸 오랜만에 다 같이 보는 자리',
    type: 'ONE_TIME',
    placeName: '을지로3가역 1번 출구 앞 노가리 골목 첫 번째 가게',
    startDate: '2026-12-27',
    meetingTime: '18:30',
    myRole: 'MEMBER',
  },
  {
    id: 21,
    name: '아침 러닝 크루',
    type: 'RECURRING',
    placeName: '여의나루역 2번 출구',
    startDate: '2027-01-04',
    meetingTime: '06:30',
    myRole: 'OWNER',
  },
]

const olderNames = ['독서 모임', '풋살', '보드게임', '영어 회화', '사진 출사', '등산']
const olderPlaces = ['합정역 7번 출구', '잠실종합운동장', '홍대입구역 9번 출구', '선릉역 5번 출구', '서울숲 정문', '북한산 우이역']

/** "더 보기"를 확인할 수 있도록 기본 페이지 크기(20)보다 많게 채운 지난 그룹 */
const olderGroups: GroupSeed[] = Array.from({ length: 20 }, (_, index) => {
  const id = 20 - index
  const month = String(11 - Math.floor(index / 4)).padStart(2, '0')
  const day = String(1 + ((index * 5) % 27)).padStart(2, '0')
  return {
    id,
    name: `${olderNames[index % olderNames.length]} ${Math.floor(index / olderNames.length) + 1}`,
    type: index % 3 === 0 ? 'RECURRING' : 'ONE_TIME',
    placeName: olderPlaces[index % olderPlaces.length],
    startDate: `2026-${month}-${day}`,
    meetingTime: index % 2 === 0 ? '19:30' : '14:00',
    myRole: index % 4 === 0 ? 'OWNER' : 'MEMBER',
  }
})

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/** 시작 전 회차 중 가장 이른 것. 정기 모임은 시작일과 같은 요일마다 이어진다고 봅니다. 없으면 null 입니다. */
export function nextMeetingOf(group: GroupSeed, now: number): NextMeeting {
  const first = Date.parse(`${group.startDate}T${group.meetingTime}:00+09:00`)
  const passedWeeks = first > now ? 0 : Math.floor((now - first) / WEEK_MS) + 1
  if (passedWeeks > 0 && group.type === 'ONE_TIME') {
    return { nextMeetingId: null, nextMeetingAt: null }
  }
  return {
    nextMeetingId: group.id * 100 + passedWeeks,
    nextMeetingAt: new Date(first + passedWeeks * WEEK_MS).toISOString(),
  }
}

/** id 내림차순(백엔드 목록 순서) */
export function createMockGroups(): MeetingGroupSummary[] {
  const now = Date.now()
  return [...recentGroups, ...olderGroups].map((group) => ({ ...group, ...nextMeetingOf(group, now) }))
}
