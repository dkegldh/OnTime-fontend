import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query'
import type { ApiError } from '../api/errors'
import { listMyGroups, type MeetingGroupPage, type MeetingGroupSummary } from '../api/groups'

export const groupsQueryKey = ['meeting-groups', 'mine'] as const

/** 내가 속한 그룹 목록. 받은 페이지를 이어 붙인 배열을 주고, 다음 페이지는 `fetchNextPage` 로 받습니다. */
export function useGroups() {
  return useInfiniteQuery<
    MeetingGroupPage,
    ApiError,
    MeetingGroupSummary[],
    typeof groupsQueryKey,
    number | undefined
  >({
    queryKey: groupsQueryKey,
    queryFn: ({ pageParam, signal }) => listMyGroups({ cursor: pageParam, signal }),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => (lastPage.hasNext ? (lastPage.nextCursor ?? undefined) : undefined),
    select: (data: InfiniteData<MeetingGroupPage, number | undefined>) => data.pages.flatMap((page) => page.items),
  })
}
