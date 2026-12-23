import type { RouteObject } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { RequireAuth } from './components/RequireAuth'
import { RouteError } from './components/RouteError'
import CreateGroupPage from './pages/CreateGroupPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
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
                { index: true, element: <HomePage /> },
                { path: 'groups/new', element: <CreateGroupPage /> },
                { path: 'onboarding/nickname', element: <NicknameSetupPage /> },
                ...protectedRoutes,
              ],
            },
            { path: '*', element: <NotFoundPage /> },
          ],
        },
      ],
    },
  ]
}
