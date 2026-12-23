import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { readGroupNotice } from '../lib/groupNotice'

/** 방금 만들거나 참여한 그룹 안내. 한 번 보여준 뒤 주소 기록에서 지워 새로고침하면 다시 나오지 않습니다. */
export function GroupNotice() {
  const location = useLocation()
  const navigate = useNavigate()
  const [notice] = useState(() => readGroupNotice(location.state))

  useEffect(() => {
    if (readGroupNotice(location.state) !== null) void navigate('.', { replace: true, state: null })
  }, [location.state, navigate])

  if (notice === null) return null
  return (
    <p role="status" className="mt-4 rounded-xl bg-wash px-4 py-3 text-[15px]">
      <span className="font-semibold">‘{notice.groupName}’</span>
      {notice.kind === 'created'
        ? ' 약속을 만들었어요. 초대 코드로 친구를 불러 보세요.'
        : '에 참여했어요. 아래에서 지각 규칙을 확인해 주세요.'}
    </p>
  )
}
