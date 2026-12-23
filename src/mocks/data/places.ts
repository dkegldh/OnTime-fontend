import type { components } from '../../api/generated/schema'

type PlaceResponse = components['schemas']['PlaceResponse']

export const MOCK_PLACE_ATTRIBUTION = '© OpenStreetMap contributors'

/**
 * 실제 검색(Nominatim)과 비슷한 목업 장소. 좌표는 대략적인 값입니다.
 * 역 이름은 같은 이름의 정류장이 여러 개 나오고, 가게 지점명은 실제처럼 넣지 않습니다(결과 없음).
 */
export const mockPlaces: readonly PlaceResponse[] = [
  { name: '강남역', address: '서울특별시 강남구 강남대로', latitude: 37.4979, longitude: 127.0276 },
  { name: '강남역', address: '서울특별시 서초구 서초대로', latitude: 37.4972, longitude: 127.0269 },
  { name: '강남역 11번 출구', address: '서울특별시 강남구 강남대로 지하396', latitude: 37.4983, longitude: 127.028 },
  { name: '홍대입구역', address: '서울특별시 마포구 양화로', latitude: 37.5568, longitude: 126.9237 },
  { name: '코엑스', address: '서울특별시 강남구 영동대로 513', latitude: 37.5118, longitude: 127.0592 },
  { name: '카카오 판교 아지트', address: '경기도 성남시 분당구 판교역로 166', latitude: 37.3957, longitude: 127.1105 },
  { name: '아이디스 타워', address: '경기도 성남시 분당구 판교로 344', latitude: 37.4015, longitude: 127.1163 },
  {
    name: '서울특별시교육청 산하 한강이 보이는 광나루 어린이 천문대와 과학 체험관 별관 옥상 전망 쉼터 앞 광장',
    address: '서울특별시 광진구 아차산로 어린이 천문대 진입로',
    latitude: 37.5453,
    longitude: 127.1035,
  },
  { name: '북한산 둘레길 쉼터', address: null, latitude: 37.6607, longitude: 127.0117 },
]
