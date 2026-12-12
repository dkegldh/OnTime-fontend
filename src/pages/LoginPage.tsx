import { Navigate, useLocation } from 'react-router'
import { PageTitle } from '../components/PageTitle'
import { useSession } from '../hooks/useSession'
import { loginRedirectTarget } from '../lib/loginRedirect'

/** 임시 로그인 화면. 소셜 로그인 버튼과 콜백은 F1 에서 만듭니다. */
export default function LoginPage() {
  const session = useSession()
  const location = useLocation()

  if (session.status === 'authenticated') {
    return <Navigate to={loginRedirectTarget(location.state)} replace />
  }

  return (
    <section className="flex flex-col gap-4">
      <PageTitle title="로그인" />
      <h1 className="text-xl font-bold">로그인</h1>
      <p>소셜 로그인은 준비 중이에요.</p>
    </section>
  )
}
