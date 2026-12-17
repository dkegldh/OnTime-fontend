import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { createQueryClient } from './api/queryClient'
import { clearAccessToken } from './api/tokenStore'
import { resetMockDb } from './mocks/db'
import { server } from './mocks/server'

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(() => {
  resetMockDb()
  clearAccessToken()
})

describe('App', () => {
  it('앱을 열면 세션을 복구하고 워드마크와 홈(내 그룹)을 보여준다', async () => {
    render(
      <QueryClientProvider client={createQueryClient()}>
        <App />
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('heading', { level: 1, name: '내 그룹' })).toBeInTheDocument()
    expect(screen.getByText('OnTime')).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main')
  })
})
