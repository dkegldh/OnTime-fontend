import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { readCreatedGroupName } from '../lib/createdGroupNotice'

/** 방금 만든 약속 안내. 한 번 보여준 뒤 주소 기록에서 지워 새로고침하면 다시 나오지 않습니다. */
export function CreatedGroupNotice() {
  const location = useLocation()
  const navigate = useNavigate()
  const [name] = useState(() => readCreatedGroupName(location.state))

  useEffect(() => {
    if (readCreatedGroupName(location.state) !== null) void navigate('.', { replace: true, state: null })
  }, [location.state, navigate])

  if (name === null) return null
  return (
    <p role="status" className="mt-4 rounded-xl bg-wash px-4 py-3 text-[15px]">
      <span className="font-semibold">‘{name}’</span> 약속을 만들었어요. 초대 코드로 친구를 불러 보세요.
    </p>
  )
}
