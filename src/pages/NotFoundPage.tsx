import { Link } from 'react-router'
import { PageTitle } from '../components/PageTitle'

export default function NotFoundPage() {
  return (
    <section className="my-auto flex flex-col items-center gap-4 text-center">
      <PageTitle title="페이지 없음" />
      <h1 className="text-xl font-bold">페이지를 찾을 수 없어요</h1>
      <p>주소를 다시 확인해 주세요.</p>
      <Link to="/" className="inline-flex min-h-11 items-center px-4 underline">
        홈으로 가기
      </Link>
    </section>
  )
}
