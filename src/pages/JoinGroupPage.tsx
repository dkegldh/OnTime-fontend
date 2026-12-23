import { useId, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { primaryAction, secondaryAction } from '../components/actionStyles'
import { BackLink } from '../components/BackLink'
import { textField } from '../components/fieldStyles'
import { PageTitle } from '../components/PageTitle'
import { useJoinGroup } from '../hooks/useJoinGroup'
import type { GroupNoticeState } from '../lib/groupNotice'
import { findInviteCodeProblem, normalizeInviteCode } from '../lib/inviteCode'

/** 코드를 고쳐야 풀리는 에러. 바로 고칠 수 있게 입력칸으로 돌아갑니다. */
const CODE_ERRORS: ReadonlySet<string> = new Set(['INVALID_INVITE_CODE', 'INVITE_CODE_EXPIRED'])

/** 초대 코드로 그룹 참여. 코드는 이 화면의 상태에만 두고 주소나 브라우저 저장소에 남기지 않습니다. */
export default function JoinGroupPage() {
  const [input, setInput] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  // 같은 문제로 다시 눌러도 안내를 새로 읽게 하는 번호
  const [attempt, setAttempt] = useState(0)
  const joinGroup = useJoinGroup()
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const inputId = useId()
  const hintId = useId()
  const errorId = useId()

  const serverError = joinGroup.error
  const error = problem ?? serverError?.message
  const alreadyMember = serverError?.code === 'ALREADY_MEMBER'
  const invalid = problem !== null || (serverError !== null && CODE_ERRORS.has(serverError.code))

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (joinGroup.isPending) return
    const inviteCode = normalizeInviteCode(input)
    const found = findInviteCodeProblem(inviteCode)
    setProblem(found)
    setAttempt((current) => current + 1)
    if (found) {
      joinGroup.reset()
      inputRef.current?.focus()
      return
    }
    joinGroup.mutate(
      { inviteCode },
      {
        onSuccess: (group) => {
          const state: GroupNoticeState = { groupNotice: { kind: 'joined', groupName: group.name } }
          void navigate(`/groups/${group.id}`, { replace: true, state })
        },
        onError: ({ code }) => {
          if (CODE_ERRORS.has(code)) inputRef.current?.focus()
        },
      },
    )
  }

  return (
    <section className="flex flex-1 flex-col">
      <PageTitle title="초대 코드로 참여" />
      <BackLink to="/">내 그룹으로</BackLink>
      <h1 className="mt-1 text-2xl font-bold">초대 코드로 참여</h1>

      <form onSubmit={handleSubmit} noValidate className="mt-7 flex flex-col">
        <label htmlFor={inputId} className="text-base font-bold">
          초대 코드
        </label>
        <p id={hintId} className="mt-1 text-pretty text-sm text-ink-soft">
          방장에게 받은 8자 코드를 입력해 주세요.
        </p>
        {/* 글자를 치는 중에 값을 바꾸면 커서와 한글 조합이 깨져서, 대문자는 모양만 맞추고 보낼 때 정리합니다. */}
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          value={input}
          onChange={(event) => {
            // 요청 중에 바꾸면 보낸 코드와 화면의 코드가 달라집니다.
            if (joinGroup.isPending) return
            setInput(event.target.value)
            setProblem(null)
            if (joinGroup.isError) joinGroup.reset()
          }}
          aria-invalid={invalid || undefined}
          aria-describedby={error ? `${errorId} ${hintId}` : hintId}
          className={`mt-3 h-16 font-sign text-[28px]! font-semibold tracking-wider uppercase ${textField}`}
        />
        {error && (
          <p key={attempt} id={errorId} role="alert" className="mt-2 text-pretty text-sm font-semibold">
            {error}
          </p>
        )}
        {/* 같은 코드로는 더 할 일이 없으므로, 이때만 내 그룹으로 가는 쪽을 주 버튼으로 둡니다. */}
        {alreadyMember && (
          <Link to="/" className={`mt-4 ${primaryAction}`}>
            내 그룹에서 보기
          </Link>
        )}

        <p className="mt-6 text-pretty text-[15px]">
          참여하면 그룹의 지각 규칙이 바로 적용돼요. 늦으면 벌금이나 벌칙이 생길 수 있어요.
        </p>
        <p className="mt-1 text-pretty text-sm text-ink-soft">
          자세한 규칙은 참여한 뒤에 볼 수 있어요. 궁금하면 방장에게 먼저 물어보세요.
        </p>
        <button
          type="submit"
          aria-disabled={joinGroup.isPending || undefined}
          className={`mt-4 ${alreadyMember ? secondaryAction : primaryAction}`}
        >
          {joinGroup.isPending ? '참여하고 있어요' : '참여하기'}
        </button>
        <p role="status" className="sr-only">
          {joinGroup.isPending && '참여하고 있어요.'}
        </p>
      </form>
    </section>
  )
}
