import { Navigate, Outlet, useLocation } from 'react-router'
import { useSession } from '../hooks/useSession'
import type { LoginRedirectState } from '../lib/loginRedirect'
import { secondaryAction } from './actionStyles'

/** 로그인해야 볼 수 있는 화면을 감쌉니다. 로그인 안 됐으면 돌아올 주소를 들고 /login 으로 보냅니다. */
export function RequireAuth() {
  const session = useSession()
  const location = useLocation()

  switch (session.status) {
    case 'checking':
      return (
        <p role="status" className="my-auto text-center text-ink-soft">
          로그인 정보를 확인하고 있어요.
        </p>
      )
    case 'error':
      return (
        <div role="alert" className="my-auto flex flex-col items-center gap-5 text-center">
          <p className="text-pretty">{session.error.message}</p>
          <button type="button" onClick={session.retry} className={secondaryAction}>
            다시 시도
          </button>
        </div>
      )
    case 'unauthenticated': {
      const state: LoginRedirectState = {
        from: { pathname: location.pathname, search: location.search, hash: location.hash },
      }
      return <Navigate to="/login" replace state={state} />
    }
    case 'authenticated':
      return <Outlet />
  }
}
