import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query'
import type { ApiError } from '../api/errors'
import { listFineLedger, type FineLedgerItem, type FineLedgerPage } from '../api/fines'

/** 그룹의 모든 내역(전체와 멤버별) */
export const fineLedgersQueryKey = (groupId: number) => ['meeting-groups', groupId, 'fine-ledger'] as const

const fineLedgerQueryKey = (groupId: number, userId?: number) =>
  [...fineLedgersQueryKey(groupId), userId ?? 'all'] as const

/** 벌금 내역(최신순). `userId` 를 주면 그 멤버의 내역만 받습니다. */
export function useFineLedger(groupId: number, userId?: number) {
  return useInfiniteQuery<
    FineLedgerPage,
    ApiError,
    FineLedgerItem[],
    ReturnType<typeof fineLedgerQueryKey>,
    number | undefined
  >({
    queryKey: fineLedgerQueryKey(groupId, userId),
    queryFn: ({ pageParam, signal }) => listFineLedger(groupId, { cursor: pageParam, userId, signal }),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => (lastPage.hasNext ? (lastPage.nextCursor ?? undefined) : undefined),
    select: (data: InfiniteData<FineLedgerPage, number | undefined>) => data.pages.flatMap((page) => page.items),
  })
}
