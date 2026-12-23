import { useEffect, useRef, useState } from 'react'
import { useInviteCode } from '../hooks/useInviteCode'
import { formatDateTime } from '../lib/localDateTime'
import { copyText } from '../platform/clipboard'
import { primaryAction, secondaryAction } from './actionStyles'
import { TimeText } from './TimeText'

type CopyResult = 'copied' | 'failed' | null

/** 방장에게만 보이는 초대 코드. 새로 만들면 전에 보낸 코드가 막히므로 누르기 전에 알립니다. */
export function InviteCodeSection({ groupId }: { groupId: number }) {
  const { inviteCode, issue } = useInviteCode(groupId)
  const [confirming, setConfirming] = useState(false)
  const [copyResult, setCopyResult] = useState<CopyResult>(null)
  const codeRef = useRef<HTMLParagraphElement>(null)
  const confirmRef = useRef<HTMLParagraphElement>(null)
  const reissueRef = useRef<HTMLButtonElement>(null)
  const nextFocus = useRef<'code' | 'confirm' | 'reissue' | null>(null)

  // 누른 버튼이 사라지므로, 바뀐 내용으로 포커스를 옮깁니다.
  useEffect(() => {
    if (nextFocus.current === 'code') codeRef.current?.focus()
    if (nextFocus.current === 'confirm') confirmRef.current?.focus()
    if (nextFocus.current === 'reissue') reissueRef.current?.focus()
    nextFocus.current = null
  })

  function create() {
    if (issue.isPending) return
    setCopyResult(null)
    issue.mutate(undefined, {
      onSuccess: () => {
        nextFocus.current = 'code'
        setConfirming(false)
      },
    })
  }

  async function copy(code: string) {
    // 다시 눌러도 안내가 새로 나오도록 먼저 지웁니다.
    setCopyResult(null)
    setCopyResult((await copyText(code)) ? 'copied' : 'failed')
  }

  const expiresAt = inviteCode ? formatDateTime(inviteCode.expiresAt) : null
  const createLabel = issue.isPending ? '만들고 있어요' : inviteCode ? '새로 만들기' : '초대 코드 만들기'

  return (
    <section aria-labelledby="invite-title" className="flex flex-col gap-3">
      <h2 id="invite-title" className="text-base font-bold">
        친구 초대
      </h2>

      {inviteCode ? (
        <>
          <div>
            <div className="flex items-center justify-between gap-3 border-y border-rule py-3">
              <div className="min-w-0">
                <p
                  ref={codeRef}
                  tabIndex={-1}
                  className="rounded-lg font-sign text-[28px] leading-tight font-semibold tracking-wider"
                >
                  <span className="sr-only select-none">초대 코드 </span>
                  {/* 길게 눌러 직접 복사해도 코드만 선택되게 합니다. */}
                  <span className="select-all">{inviteCode.code}</span>
                </p>
                {expiresAt && (
                  <p className="mt-1 text-sm text-ink-soft">
                    {expiresAt.date} <TimeText>{expiresAt.time}</TimeText>까지 쓸 수 있어요.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => void copy(inviteCode.code)}
                className={`shrink-0 ${confirming ? secondaryAction : primaryAction}`}
              >
                복사
              </button>
            </div>
            {/* 비어 있을 때도 남겨 둬야 스크린 리더가 바뀐 안내를 읽습니다. */}
            <p role="status" className="text-sm font-medium">
              {copyResult && (
                <span className="block pt-3">
                  {copyResult === 'copied'
                    ? '초대 코드를 복사했어요.'
                    : '복사하지 못했어요. 코드를 길게 눌러 직접 복사해 주세요.'}
                </span>
              )}
            </p>
          </div>
          {confirming ? (
            <div className="flex flex-col gap-3">
              <p ref={confirmRef} tabIndex={-1} className="rounded-lg text-pretty text-[15px]">
                새로 만들면 지금 코드 <span className="font-sign font-semibold">{inviteCode.code}</span>는 바로 쓸 수 없게
                돼요. 이미 보냈다면 새 코드를 다시 보내야 해요.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    nextFocus.current = 'reissue'
                    issue.reset()
                    setConfirming(false)
                  }}
                  className={secondaryAction}
                >
                  그대로 두기
                </button>
                <button
                  type="button"
                  onClick={create}
                  aria-disabled={issue.isPending || undefined}
                  className={primaryAction}
                >
                  {createLabel}
                </button>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-pretty text-sm text-ink-soft">
                {copyResult === 'copied'
                  ? '새로고침하면 이 코드를 다시 볼 수 없어요.'
                  : '새로고침하면 이 코드를 다시 볼 수 없으니 지금 복사해 보내 주세요.'}
              </p>
              <button
                ref={reissueRef}
                type="button"
                onClick={() => {
                  nextFocus.current = 'confirm'
                  setCopyResult(null)
                  setConfirming(true)
                }}
                className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
              >
                코드 새로 만들기
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="text-pretty text-[15px] text-ink-soft">
            7일 동안 쓸 수 있는 코드를 만들어 친구에게 보내요.
          </p>
          <p className="text-pretty text-[15px] font-medium">이미 보낸 코드가 있으면 그 코드는 바로 쓸 수 없게 돼요.</p>
          <button type="button" onClick={create} aria-disabled={issue.isPending || undefined} className={primaryAction}>
            {createLabel}
          </button>
        </>
      )}

      {issue.isError && (
        <p role="alert" className="text-sm font-semibold">
          {issue.error.message}
        </p>
      )}
    </section>
  )
}
