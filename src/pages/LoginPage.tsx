import { Navigate, useLocation } from 'react-router'
import { socialLoginUrl } from '../api/auth'
import googleG from '../assets/brand/google-g.png'
import { KakaoSymbol } from '../components/brand/KakaoSymbol'
import { PageTitle } from '../components/PageTitle'
import { RouteLine, type RouteStop } from '../components/RouteLine'
import { useSession } from '../hooks/useSession'
import { loginRedirectTarget, saveLoginRedirect } from '../lib/loginRedirect'

/** 처음 온 사람에게 서비스를 보여주는 예시 노선. 실제 데이터가 아닙니다. */
const EXAMPLE_STOPS: RouteStop[] = [
  { id: 'minji', name: '민지', status: '출발 전', tone: 'ready' },
  { id: 'jisu', name: '지수', status: '이동 중', time: '08:41', tone: 'moving' },
  { id: 'seoyeon', name: '서연', status: '도착', time: '08:55', tone: 'arrived' },
  { id: 'place', name: '강남역 11번 출구', status: '약속', time: '09:00', tone: 'destination' },
]

export default function LoginPage() {
  const session = useSession()
  const location = useLocation()

  if (session.status === 'authenticated') {
    return <Navigate to={loginRedirectTarget(location.state)} replace />
  }

  // 소셜 로그인은 다른 사이트를 거쳐 돌아오므로, 떠나기 전에 돌아갈 주소를 남겨 둡니다.
  const rememberRedirect = () => saveLoginRedirect(location.state)

  return (
    <section className="flex flex-1 flex-col">
      <PageTitle title="로그인" />

      <figure className="mt-2">
        <figcaption className="mb-2 flex justify-end">
          <span className="rounded-full border border-rule bg-paper px-2.5 py-0.5 text-xs font-semibold text-ink-soft">예시</span>
        </figcaption>
        <RouteLine label="예시: 약속 장소로 가는 친구들" stops={EXAMPLE_STOPS} />
      </figure>

      <h1 className="mt-9 font-sign text-[2.75rem] leading-none font-bold tracking-[-0.02em]">OnTime</h1>
      <p className="mt-3 text-lg leading-relaxed font-medium text-pretty text-ink-soft">
        누가 출발했는지 함께 보고, 늦으면 정해 둔 벌금이 자동으로 매겨져요.
      </p>

      <div className="mt-auto flex flex-col gap-2.5 pt-10">
        <h2 className="sr-only">로그인</h2>
        <a
          href={socialLoginUrl('kakao')}
          onClick={rememberRedirect}
          className="flex min-h-13 items-center justify-center gap-2.5 rounded-xl bg-[#FEE500] px-4 text-[15px] font-semibold text-black/85 transition-[filter] hover:brightness-95 active:brightness-90"
        >
          <KakaoSymbol className="size-[18px]" />
          카카오 로그인
        </a>
        <a
          href={socialLoginUrl('google')}
          onClick={rememberRedirect}
          className="flex min-h-13 items-center justify-center gap-2.5 rounded-xl border border-[#747775] bg-white px-4 text-[15px] font-semibold text-[#1f1f1f] transition-colors hover:bg-[#f7f8f8] active:bg-[#eef0f0]"
        >
          <img src={googleG} alt="" className="size-5" />
          Google 계정으로 로그인
        </a>
        <p className="mt-1.5 text-center text-sm text-ink-soft">처음이면 로그인하면서 가입돼요.</p>
      </div>
    </section>
  )
}
