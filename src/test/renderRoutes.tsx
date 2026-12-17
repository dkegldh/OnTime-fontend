import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'
import { createQueryClient } from '../api/queryClient'
import { createAppRoutes } from '../routes'

interface Options {
  protectedRoutes?: RouteObject[]
  publicRoutes?: RouteObject[]
  /** 기본값: 앱과 같은 설정의 새 QueryClient */
  queryClient?: QueryClient
}

/** 앱 라우트를 메모리 라우터로 그립니다. 테스트마다 새 QueryClient 를 씁니다. */
export function renderRoutes(initialPath: string, { queryClient = createQueryClient(), ...routes }: Options = {}) {
  const router = createMemoryRouter(createAppRoutes(routes), { initialEntries: [initialPath] })
  const result = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { ...result, router, queryClient }
}
