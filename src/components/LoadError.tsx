import { Link } from 'react-router'
import type { ApiError } from '../api/errors'
import { primaryAction, secondaryAction } from './actionStyles'
import { PageTitle } from './PageTitle'

interface Props {
  pageTitle: string
  heading: string
  error: ApiError
  /** 다시 불러와도 같은 결과면 비웁니다. 홈으로 가기만 보여줍니다. */
  onRetry?: () => void
}

/** 화면에 보여줄 것을 하나도 받지 못했을 때의 에러 화면 */
export function LoadError({ pageTitle, heading, error, onRetry }: Props) {
  return (
    <section className="my-auto flex flex-col items-center gap-3 text-center">
      <PageTitle title={pageTitle} />
      <h1 className="text-xl font-bold">{heading}</h1>
      <p role="alert" className="text-pretty text-ink-soft">
        {error.message}
      </p>
      <div className="mt-4 flex flex-col gap-2.5">
        {onRetry && (
          <button type="button" onClick={onRetry} className={primaryAction}>
            다시 불러오기
          </button>
        )}
        <Link to="/" className={onRetry ? secondaryAction : primaryAction}>
          홈으로 가기
        </Link>
      </div>
    </section>
  )
}
