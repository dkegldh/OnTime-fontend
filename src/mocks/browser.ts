import { setupWorker } from 'msw/browser'
import { db, onMockSessionChange } from './db'
import { handlers } from './handlers'
import { meetingEventHandlers } from './handlers/meetingEvents'

/*
 * 실제 리프레시 쿠키처럼, 목업에서 로그아웃하면 새로고침해도 로그아웃 상태가 이어지게 합니다.
 * 이 탭에서만 유지되는 표시일 뿐 토큰은 저장하지 않습니다.
 */
const LOGGED_OUT_KEY = 'ontime.mock.loggedOut'

if (sessionStorage.getItem(LOGGED_OUT_KEY)) {
  db.session.loggedIn = false
}
onMockSessionChange((loggedIn) => {
  if (loggedIn) sessionStorage.removeItem(LOGGED_OUT_KEY)
  else sessionStorage.setItem(LOGGED_OUT_KEY, '1')
})

export const worker = setupWorker(...handlers, ...meetingEventHandlers)
