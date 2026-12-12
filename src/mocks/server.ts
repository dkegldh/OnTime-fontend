import { setupServer } from 'msw/node'
import { handlers } from './handlers'

/** 테스트용. 브라우저 목업과 같은 핸들러를 씁니다. */
export const server = setupServer(...handlers)
