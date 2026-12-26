import { authHandlers } from './auth'
import { fineHandlers } from './fines'
import { groupHandlers } from './groups'
import { meetingHandlers } from './meetings'
import { placeHandlers } from './places'
import { userHandlers } from './users'

/** 브라우저 목업과 테스트가 함께 쓰는 핸들러. 도메인별 파일을 만들면 여기에 더합니다. */
export const handlers = [
  ...authHandlers,
  ...userHandlers,
  ...groupHandlers,
  ...meetingHandlers,
  ...fineHandlers,
  ...placeHandlers,
]
