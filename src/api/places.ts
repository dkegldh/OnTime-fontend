import { apiRequest } from './client'
import type { components } from './generated/schema'

export type Place = components['schemas']['PlaceResponse']
export type PlaceSearchResult = components['schemas']['PlaceSearchResponse']

export interface SearchPlacesParams {
  /** 1~100자 */
  query: string
  /** 1~10, 비우면 서버 기본값(10) */
  size?: number
  signal?: AbortSignal
}

/** 국내 장소 검색. 결과가 없으면 `items` 가 빈 배열입니다. */
export function searchPlaces({ query, size, signal }: SearchPlacesParams): Promise<PlaceSearchResult> {
  return apiRequest<PlaceSearchResult>('/api/v1/places', { query: { query, size }, signal })
}
