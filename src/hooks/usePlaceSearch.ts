import { useQuery } from '@tanstack/react-query'
import type { ApiError } from '../api/errors'
import { searchPlaces, type PlaceSearchResult } from '../api/places'

/**
 * 장소 검색. `query` 가 null 이면 검색하지 않습니다.
 * 검색 버튼·엔터로 확정한 검색어만 넘깁니다. 입력 중인 글자를 그대로 넘기지 않습니다(Nominatim 정책상 자동완성 금지).
 * 같은 이유로 자동 재시도와 자동 재조회도 하지 않습니다. 실패하면 사용자가 다시 검색합니다.
 */
export function usePlaceSearch(query: string | null) {
  return useQuery<PlaceSearchResult, ApiError>({
    queryKey: ['places', query],
    queryFn: ({ signal }) => searchPlaces({ query: query ?? '', signal }),
    enabled: query !== null,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}
