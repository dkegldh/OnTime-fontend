import { useId, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { primaryAction, secondaryAction } from '../components/actionStyles'
import { PageTitle } from '../components/PageTitle'
import { RouteLine } from '../components/RouteLine'
import { useChangeNickname } from '../hooks/useChangeNickname'
import { useMe } from '../hooks/useMe'
import { loginRedirectTarget } from '../lib/loginRedirect'
import { NICKNAME_MAX_LENGTH, nicknameLength } from '../lib/nickname'

/**
 * 첫 로그인 때 보는 닉네임 설정 화면. 서버가 가입하면서 저장한 소셜 닉네임을 미리 채웁니다.
 * 저장하거나 그대로 쓰면 로그인 전에 가려던 화면(state.from)으로 갑니다.
 */
export default function NicknameSetupPage() {
  const me = useMe()

  return (
    <section className="flex flex-1 flex-col">
      <PageTitle title="닉네임 설정" />
      {me.isPending && (
        <p role="status" className="my-auto text-center text-ink-soft">
          내 정보를 불러오고 있어요.
        </p>
      )}
      {me.isError && (
        <div className="my-auto flex flex-col items-center gap-3 text-center">
          <h1 className="text-xl font-bold">내 정보를 불러오지 못했어요</h1>
          <p role="alert" className="text-pretty text-ink-soft">
            {me.error.message}
          </p>
          <button type="button" onClick={() => me.refetch()} className={`mt-4 ${primaryAction}`}>
            다시 불러오기
          </button>
        </div>
      )}
      {me.isSuccess && <NicknameForm savedNickname={me.data.nickname ?? ''} />}
    </section>
  )
}

function NicknameForm({ savedNickname }: { savedNickname: string }) {
  const [nickname, setNickname] = useState(savedNickname)
  const changeNickname = useChangeNickname()
  const navigate = useNavigate()
  const location = useLocation()
  const inputId = useId()
  const hintId = useId()
  const errorId = useId()

  const length = nicknameLength(nickname)
  const tooLong = length > NICKNAME_MAX_LENGTH
  const canSubmit = length > 0 && !tooLong && !changeNickname.isPending
  const previewName = nickname.trim() || '닉네임'

  function goOn() {
    navigate(loginRedirectTarget(location.state), { replace: true })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) return
    changeNickname.mutate(nickname, { onSuccess: goOn })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col">
      <figure className="flex flex-col gap-4">
        <figcaption className="self-start rounded-full border border-rule bg-paper px-2.5 py-0.5 text-xs font-semibold text-ink-soft">
          미리보기
        </figcaption>
        <RouteLine
          label="약속 노선에 보이는 모습"
          stops={[
            { id: 'me', name: previewName, status: '출발 전', tone: 'ready' },
            { id: 'meeting', name: '첫 약속', status: '약속', tone: 'destination' },
          ]}
        />
      </figure>

      <h1 className="mt-9 text-xl font-bold">모임에서 쓸 닉네임을 정해 주세요</h1>
      <p className="mt-2 text-pretty text-ink-soft">모임 사람들에게 이 이름으로 보여요.</p>

      <div className="mt-6 flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={inputId} className="text-sm font-medium">
            닉네임
          </label>
          <span
            className={`font-sign text-sm font-semibold tabular-nums ${tooLong ? 'text-ink' : 'text-ink-soft'}`}
            aria-hidden="true"
          >
            {length}/{NICKNAME_MAX_LENGTH}
          </span>
        </div>
        <input
          id={inputId}
          name="nickname"
          type="text"
          autoComplete="nickname"
          enterKeyHint="done"
          value={nickname}
          onChange={(event) => {
            setNickname(event.target.value)
            if (changeNickname.isError) changeNickname.reset()
          }}
          aria-invalid={tooLong || changeNickname.isError || undefined}
          aria-describedby={changeNickname.isError ? `${hintId} ${errorId}` : hintId}
          className="min-h-12 rounded-xl border border-rule bg-paper px-4 text-base outline-offset-0 aria-invalid:border-ink"
        />
        <p id={hintId} className="text-sm text-ink-soft">
          {tooLong
            ? `${NICKNAME_MAX_LENGTH}자를 넘었어요. 지금 ${length}자예요.`
            : `앞뒤 공백을 빼고 1~${NICKNAME_MAX_LENGTH}자로 써 주세요.`}
        </p>
        {changeNickname.isError && (
          <p id={errorId} role="alert" className="text-sm font-semibold">
            {changeNickname.error.message}
          </p>
        )}
      </div>

      <div className="mt-auto flex flex-col gap-2.5 pt-10">
        <button type="submit" disabled={!canSubmit} className={primaryAction}>
          {changeNickname.isPending ? '저장하고 있어요' : '이 닉네임으로 시작하기'}
        </button>
        <button type="button" onClick={goOn} disabled={changeNickname.isPending} className={secondaryAction}>
          원래 닉네임 그대로 쓸게요
        </button>
      </div>
    </form>
  )
}
