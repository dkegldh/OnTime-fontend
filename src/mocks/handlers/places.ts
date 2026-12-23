import { http, HttpResponse } from 'msw'
import type { components } from '../../api/generated/schema'
import { MOCK_PLACE_ATTRIBUTION, mockPlaces } from '../data/places'
import { errorResponse, requireAuth, type ErrorResponse } from '../responses'

type PlaceSearchResponse = components['schemas']['PlaceSearchResponse']

/** 목업에서 외부 검색 실패(503)로 취급하는 검색어. 안내 화면을 확인할 때 씁니다. */
export const MOCK_UNAVAILABLE_PLACE_QUERY = '검색불가'

const DEFAULT_SIZE = 10
const MAX_SIZE = 10
const MAX_QUERY_LENGTH = 100

const withoutSpaces = (value: string) => value.replace(/\s+/g, '')

export const placeHandlers = [
  http.get<never, never, PlaceSearchResponse | ErrorResponse>('/api/v1/places', ({ request }) => {
    const unauthorized = requireAuth(request)
    if (unauthorized) return unauthorized

    const params = new URL(request.url).searchParams
    const query = (params.get('query') ?? '').replace(/\s+/g, ' ').trim()
    const queryLength = [...query].length
    if (queryLength < 1 || queryLength > MAX_QUERY_LENGTH) {
      return errorResponse(400, 'VALIDATION_FAILED', '검색어를 1~100자로 입력해 주세요.')
    }
    const size = Number(params.get('size') ?? DEFAULT_SIZE)
    if (!Number.isInteger(size) || size < 1 || size > MAX_SIZE) {
      return errorResponse(400, 'VALIDATION_FAILED', '입력값을 확인해 주세요.')
    }
    if (query === MOCK_UNAVAILABLE_PLACE_QUERY) {
      return errorResponse(
        503,
        'PLACE_SEARCH_UNAVAILABLE',
        '지금은 장소를 검색할 수 없어요. 잠시 후 다시 시도해 주세요.',
      )
    }

    const keyword = withoutSpaces(query)
    const items = mockPlaces
      .filter((place) => withoutSpaces(`${place.name} ${place.address ?? ''}`).includes(keyword))
      .slice(0, size)
    return HttpResponse.json<PlaceSearchResponse>({ items, attribution: MOCK_PLACE_ATTRIBUTION })
  }),
]
