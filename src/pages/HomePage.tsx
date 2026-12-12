import { secondaryAction } from '../components/actionStyles'
import { PageTitle } from '../components/PageTitle'
import { useLogout } from '../hooks/useLogout'
import { useMe } from '../hooks/useMe'

/** 임시 홈. F2 에서 그룹 목록으로 바뀝니다. */
export default function HomePage() {
  const me = useMe()
  const logout = useLogout()

  return (
    <section className="flex flex-col gap-4">
      <PageTitle title="홈" />
      <h1 className="font-sign text-3xl font-bold tracking-[-0.02em]">OnTime</h1>
      {me.isPending && <p role="status">내 정보를 불러오고 있어요.</p>}
      {me.isError && <p role="alert">{me.error.message}</p>}
      {me.isSuccess && <p>{me.data.nickname}님, 반가워요.</p>}
      <button
        type="button"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
        className={`self-start ${secondaryAction}`}
      >
        로그아웃
      </button>
    </section>
  )
}
