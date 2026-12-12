import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'
import { createQueryClient } from '../api/queryClient'
import { createAppRoutes } from '../routes'

interface Options {
  protectedRoutes?: RouteObject[]
  publicRoutes?: RouteObject[]
}

/** 앱 라우트를 메모리 라우터로 그립니다. 테스트마다 새 QueryClient 를 씁니다. */
export function renderRoutes(initialPath: string, options: Options = {}) {
  const router = createMemoryRouter(createAppRoutes(options), { initialEntries: [initialPath] })
  const queryClient = createQueryClient()
  const result = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { ...result, router, queryClient }
}
