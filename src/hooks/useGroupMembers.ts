import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query'
import type { ApiError } from '../api/errors'
import { listGroupMembers, type GroupMember, type GroupMemberPage } from '../api/groups'

const groupMembersQueryKey = (groupId: number) => ['meeting-groups', groupId, 'members'] as const

/** 그룹 멤버(참여 순). 받은 페이지를 이어 붙인 배열을 주고, 다음 페이지는 `fetchNextPage` 로 받습니다. */
export function useGroupMembers(groupId: number) {
  return useInfiniteQuery<
    GroupMemberPage,
    ApiError,
    GroupMember[],
    ReturnType<typeof groupMembersQueryKey>,
    number | undefined
  >({
    queryKey: groupMembersQueryKey(groupId),
    queryFn: ({ pageParam, signal }) => listGroupMembers(groupId, { cursor: pageParam, signal }),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => (lastPage.hasNext ? (lastPage.nextCursor ?? undefined) : undefined),
    select: (data: InfiniteData<GroupMemberPage, number | undefined>) => data.pages.flatMap((page) => page.items),
  })
}
