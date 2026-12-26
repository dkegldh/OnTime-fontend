import { useQuery } from '@tanstack/react-query'
import type { ApiError } from '../api/errors'
import { getFineSummary, type FineSummary } from '../api/fines'

/** 그룹의 멤버별 벌금 요약 */
export function useFineSummary(groupId: number) {
  return useQuery<FineSummary, ApiError>({
    queryKey: ['meeting-groups', groupId, 'fine-summary'],
    queryFn: ({ signal }) => getFineSummary(groupId, signal),
  })
}
