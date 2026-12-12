import { Link } from 'react-router'
import { primaryAction } from '../components/actionStyles'
import { PageTitle } from '../components/PageTitle'

export default function NotFoundPage() {
  return (
    <section className="my-auto flex flex-col items-center gap-3 text-center">
      <PageTitle title="페이지 없음" />
      <h1 className="text-xl font-bold">페이지를 찾을 수 없어요</h1>
      <p className="text-ink-soft">주소를 다시 확인해 주세요.</p>
      <Link to="/" className={`mt-4 ${primaryAction}`}>
        홈으로 가기
      </Link>
    </section>
  )
}
