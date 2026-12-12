import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { exchangeLoginCode } from '../api/auth'
import { isApiError } from '../api/errors'
import { primaryAction } from '../components/actionStyles'
import { PageTitle } from '../components/PageTitle'
import { sessionQueryKey } from '../hooks/useSession'
import { clearLoginRedirect, loginRedirectState, readLoginRedirect } from '../lib/loginRedirect'

type CallbackState =
  | { kind: 'exchanging'; code: string; newUser: boolean }
  | { kind: 'failed'; message: string }

const LOGIN_FAILED_MESSAGE = '소셜 로그인을 마치지 못했어요. 다시 시도해 주세요.'
const MISSING_CODE_MESSAGE = '로그인 정보를 받지 못했어요. 다시 시도해 주세요.'
const UNKNOWN_FAILURE_MESSAGE = '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.'

function initialState(params: URLSearchParams): CallbackState {
  if (params.get('error')) return { kind: 'failed', message: LOGIN_FAILED_MESSAGE }
  const code = params.get('code')
  if (!code) return { kind: 'failed', message: MISSING_CODE_MESSAGE }
  return { kind: 'exchanging', code, newUser: params.get('newUser') === 'true' }
}

/**
 * 소셜 로그인에서 돌아오는 화면(`/oauth/callback?code=...&newUser=...` 또는 `?error=login_failed`).
 * 1회용 코드(60초)를 바로 액세스 토큰으로 바꾸고, 주소창·방문 기록에서 코드를 지웁니다.
 * 첫 로그인(`newUser=true`)이면 닉네임 설정 화면을 거칩니다.
 */
export default function OAuthCallbackPage() {
  const [params] = useSearchParams()
  const [state, setState] = useState(() => initialState(params))
  // 실패하면 로그인 화면에 다시 넘깁니다.
  const [redirectTarget] = useState(readLoginRedirect)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  // 코드는 한 번만 쓸 수 있습니다. 개발 모드(StrictMode)에서 effect 가 두 번 돌아도 한 번만 교환합니다.
  const exchangeStarted = useRef(false)

  useEffect(() => {
    const { pathname, hash } = window.location
    window.history.replaceState(window.history.state, '', `${pathname}${hash}`)
  }, [])

  useEffect(() => {
    if (state.kind !== 'exchanging' || exchangeStarted.current) return
    exchangeStarted.current = true

    exchangeLoginCode(state.code).then(
      () => {
        // 방금 받은 토큰이 있으니 세션 복구(재발급)를 따로 부르지 않게 합니다.
        queryClient.setQueryData(sessionQueryKey, true)
        clearLoginRedirect()
        if (state.newUser) {
          // 첫 로그인이면 닉네임부터 정하고, 저장한 뒤 원래 가려던 화면으로 갑니다.
          navigate('/onboarding/nickname', { replace: true, state: loginRedirectState(redirectTarget) })
        } else {
          navigate(redirectTarget, { replace: true })
        }
      },
      (error: unknown) => {
        setState({ kind: 'failed', message: isApiError(error) ? error.message : UNKNOWN_FAILURE_MESSAGE })
      },
    )
  }, [state, navigate, queryClient, redirectTarget])

  if (state.kind === 'exchanging') {
    return (
      <section className="my-auto flex flex-col items-center gap-3 text-center">
        <PageTitle title="로그인 중" />
        <h1 className="sr-only">로그인 중</h1>
        <p role="status" className="text-ink-soft">
          로그인하고 있어요.
        </p>
      </section>
    )
  }

  return (
    <section className="my-auto flex flex-col items-center gap-3 text-center">
      <PageTitle title="로그인 실패" />
      <h1 className="text-xl font-bold">로그인하지 못했어요</h1>
      <p role="alert" className="text-pretty text-ink-soft">
        {state.message}
      </p>
      <Link
        to="/login"
        replace
        state={loginRedirectState(redirectTarget)}
        className={`mt-4 ${primaryAction}`}
      >
        다시 로그인하기
      </Link>
    </section>
  )
}
