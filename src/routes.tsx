import type { RouteObject } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { RequireAuth } from './components/RequireAuth'
import { RouteError } from './components/RouteError'
import CreateGroupPage from './pages/CreateGroupPage'
import FinesPage from './pages/FinesPage'
import GroupDetailPage from './pages/GroupDetailPage'
import HomePage from './pages/HomePage'
import JoinGroupPage from './pages/JoinGroupPage'
import LoginPage from './pages/LoginPage'
import MeetingDetailPage from './pages/MeetingDetailPage'
import NicknameSetupPage from './pages/NicknameSetupPage'
import NotFoundPage from './pages/NotFoundPage'
import OAuthCallbackPage from './pages/OAuthCallbackPage'

interface ExtraRoutes {
  /** 로그인해야 볼 수 있는 화면 (테스트에서 추가할 때 씁니다) */
  protectedRoutes?: RouteObject[]
  publicRoutes?: RouteObject[]
}

export function createAppRoutes({ protectedRoutes = [], publicRoutes = [] }: ExtraRoutes = {}): RouteObject[] {
  return [
    {
      element: <AppLayout />,
      errorElement: <RouteError />,
      children: [
        {
          // 레이아웃 안에서 에러 화면을 보여주려고 한 단계 더 감쌉니다.
          errorElement: <RouteError />,
          children: [
            { path: 'login', element: <LoginPage /> },
            { path: 'oauth/callback', element: <OAuthCallbackPage /> },
            ...publicRoutes,
            {
              element: <RequireAuth />,
              children: [
                // 같은 주소면 앞의 것이 쓰이므로, 테스트가 넣은 화면을 먼저 둡니다.
                ...protectedRoutes,
                { index: true, element: <HomePage /> },
                { path: 'groups/new', element: <CreateGroupPage /> },
                { path: 'groups/join', element: <JoinGroupPage /> },
                { path: 'groups/:groupId', element: <GroupDetailPage /> },
                { path: 'groups/:groupId/fines', element: <FinesPage /> },
                { path: 'groups/:groupId/fines/:userId', element: <FinesPage /> },
                { path: 'meetings/:meetingId', element: <MeetingDetailPage /> },
                { path: 'onboarding/nickname', element: <NicknameSetupPage /> },
              ],
            },
            { path: '*', element: <NotFoundPage /> },
          ],
        },
      ],
    },
  ]
}
