import { useEffect, useRef } from 'react'
import type { GroupMember } from '../api/groups'
import { useGroupMembers } from '../hooks/useGroupMembers'
import { secondaryAction } from './actionStyles'

function MemberRow({ member }: { member: GroupMember }) {
  return (
    <li tabIndex={-1} className="flex min-h-14 items-center gap-3 py-2">
      {member.profileImageUrl ? (
        <img src={member.profileImageUrl} alt="" className="size-9 shrink-0 rounded-full bg-wash object-cover" />
      ) : (
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-wash text-sm font-semibold text-ink-soft"
          aria-hidden="true"
        >
          {[...member.nickname][0]}
        </span>
      )}
      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{member.nickname}</span>
      {member.role === 'OWNER' && <span className="shrink-0 text-sm font-medium text-ink-soft">방장</span>}
    </li>
  )
}

/** 그룹 멤버(참여 순). 이 목록만 실패해도 그룹 정보는 그대로 보입니다. */
export function GroupMembers({ groupId }: { groupId: number }) {
  const members = useGroupMembers(groupId)
  const listRef = useRef<HTMLUListElement>(null)
  /** 더 보기를 누를 때의 멤버 수 = 새로 붙을 첫 줄의 위치 */
  const firstNewIndex = useRef<number | null>(null)
  const count = members.data?.length ?? 0

  // 마지막 페이지를 받으면 누른 버튼이 사라지므로, 새로 붙은 첫 멤버로 포커스를 옮깁니다.
  useEffect(() => {
    const index = firstNewIndex.current
    if (index === null || count <= index) return
    firstNewIndex.current = null
    if (!members.hasNextPage) (listRef.current?.children[index] as HTMLElement | undefined)?.focus()
  }, [count, members.hasNextPage])

  return (
    <section aria-labelledby="members-title" className="flex flex-col gap-3">
      <h2 id="members-title" className="text-base font-bold">
        멤버
      </h2>
      {members.isPending && (
        <p role="status" className="text-[15px] text-ink-soft">
          멤버를 불러오고 있어요.
        </p>
      )}
      {members.data && (
        <ul ref={listRef} aria-labelledby="members-title" className="divide-y divide-rule border-y border-rule">
          {members.data.map((member) => (
            <MemberRow key={member.memberId} member={member} />
          ))}
        </ul>
      )}
      {members.isError && (!members.data || members.isFetchNextPageError) && (
        <p role="alert" className="text-sm font-semibold">
          {members.error.message}
        </p>
      )}
      {members.isError && !members.data && (
        <button type="button" onClick={() => void members.refetch()} className={secondaryAction}>
          멤버 다시 불러오기
        </button>
      )}
      {members.data && members.hasNextPage && (
        <button
          type="button"
          onClick={() => {
            if (members.isFetchingNextPage) return
            firstNewIndex.current = count
            void members.fetchNextPage()
          }}
          aria-disabled={members.isFetchingNextPage || undefined}
          className={secondaryAction}
        >
          {members.isFetchingNextPage ? '불러오고 있어요' : members.isFetchNextPageError ? '다시 불러오기' : '멤버 더 보기'}
        </button>
      )}
    </section>
  )
}
