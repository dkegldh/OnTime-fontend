import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { primaryAction } from './actionStyles'
import { PageTitle } from './PageTitle'

/** 화면을 그리다 예외가 나면 보여줍니다. 원인은 콘솔에만 남깁니다. */
export function RouteError() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404

  return (
    <section className="my-auto flex flex-col items-center gap-3 text-center">
      <PageTitle title={notFound ? '페이지 없음' : '오류'} />
      <h1 className="text-xl font-bold">{notFound ? '페이지를 찾을 수 없어요' : '화면을 보여주지 못했어요'}</h1>
      <p className="text-ink-soft">{notFound ? '주소를 다시 확인해 주세요.' : '잠시 후 다시 시도해 주세요.'}</p>
      <Link to="/" className={`mt-4 ${primaryAction}`}>
        홈으로 가기
      </Link>
    </section>
  )
}
