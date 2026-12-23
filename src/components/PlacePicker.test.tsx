import { QueryClientProvider } from '@tanstack/react-query'
import { createEvent, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useState, type FormEvent } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../api/queryClient'
import { clearAccessToken } from '../api/tokenStore'
import { resetMockDb } from '../mocks/db'
import { server } from '../mocks/server'
import { PlacePicker, type SelectedPlace } from './PlacePicker'

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(() => {
  resetMockDb()
  clearAccessToken()
})

/** 그룹 생성 화면처럼 폼 안에서 값을 들고 있습니다. */
function renderPicker(initial: SelectedPlace | null = null) {
  const onChange = vi.fn<(place: SelectedPlace) => void>()
  const onSubmit = vi.fn((event: FormEvent) => event.preventDefault())
  function Host() {
    const [place, setPlace] = useState(initial)
    return (
      <form onSubmit={onSubmit}>
        <PlacePicker
          value={place}
          onChange={(next) => {
            onChange(next)
            setPlace(next)
          }}
        />
        <button type="submit">만들기</button>
      </form>
    )
  }
  render(
    <QueryClientProvider client={createQueryClient()}>
      <Host />
    </QueryClientProvider>,
  )
  return { onChange, onSubmit }
}

/** 실제로 보낸 검색어를 모읍니다. 응답은 원래 목업 핸들러가 합니다. */
function captureQueries() {
  const queries: (string | null)[] = []
  server.use(
    http.get('/api/v1/places', ({ request }) => {
      // 첫 요청은 401 → 재발급 → 재요청이라, 인증된 요청만 셉니다.
      if (request.headers.has('Authorization')) queries.push(new URL(request.url).searchParams.get('query'))
    }),
  )
  return queries
}

const searchInput = () => screen.getByRole('textbox', { name: '장소 검색' })
const nameInput = () => screen.getByRole('textbox', { name: '모임에 보일 장소 이름' })

async function search(query: string) {
  await userEvent.clear(searchInput())
  await userEvent.type(searchInput(), query)
  await userEvent.click(screen.getByRole('button', { name: '검색' }))
}

async function pickCoex() {
  await search('코엑스')
  await userEvent.click(await screen.findByRole('button', { name: /코엑스/ }))
}

describe('장소 검색', () => {
  it('결과를 고르면 이름과 좌표를 알리고, 고른 장소로 포커스를 옮긴다', async () => {
    const { onChange } = renderPicker()

    await search('강남역')
    const list = await screen.findByRole('list', { name: '장소 검색 결과' })
    expect(within(list).getAllByRole('button')).toHaveLength(3)
    expect(screen.getByRole('status')).toHaveTextContent('‘강남역’ 검색 결과 3곳')

    // 이름이 같은 결과는 주소로 구분합니다.
    await userEvent.click(within(list).getByRole('button', { name: '강남역 서울특별시 서초구 서초대로' }))

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ placeName: '강남역', latitude: 37.4972, longitude: 127.0269 })
    const selected = screen.getByRole('group', { name: '고른 장소 강남역 서울특별시 서초구 서초대로' })
    expect(selected).toHaveFocus()
  })

  it('치는 동안에는 검색하지 않고, 엔터를 누르면 바깥 폼을 제출하지 않고 검색한다', async () => {
    const queries = captureQueries()
    const { onSubmit } = renderPicker()

    await userEvent.type(searchInput(), ' 판교역로   166 ')
    expect(queries).toEqual([])

    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('button', { name: /카카오 판교 아지트/ })).toBeInTheDocument()
    expect(queries).toEqual(['판교역로 166'])
    expect(onSubmit).not.toHaveBeenCalled()

    // 같은 검색어는 다시 요청하지 않습니다.
    await userEvent.click(screen.getByRole('button', { name: '검색' }))
    expect(queries).toHaveLength(1)
  })

  it('한글 조합을 끝내는 엔터로는 검색하지 않는다', async () => {
    const queries = captureQueries()
    renderPicker()
    await userEvent.type(searchInput(), '코엑스')

    const composingEnter = createEvent.keyDown(searchInput(), { key: 'Enter', isComposing: true })
    fireEvent(searchInput(), composingEnter)

    expect(screen.queryByText('장소를 찾고 있어요.')).not.toBeInTheDocument()
    expect(queries).toEqual([])
  })

  it('결과 근처에 서버가 준 출처 문구를 그대로 보여준다', async () => {
    server.use(
      http.get('/api/v1/places', () =>
        HttpResponse.json({
          items: [{ name: '쉼터', address: null, latitude: 37.1, longitude: 127.1 }],
          attribution: '© 다른 제공자',
        }),
      ),
    )
    renderPicker()
    await search('쉼터')

    expect(await screen.findByText('© 다른 제공자')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '쉼터 주소 정보가 없어요' })).toBeInTheDocument()
  })

  it('결과가 없으면 주소로 검색하도록 안내한다', async () => {
    renderPicker()
    await search('스타벅스 강남점')

    expect(await screen.findByText('‘스타벅스 강남점’ 검색 결과가 없어요')).toBeInTheDocument()
    expect(screen.getByText(/가게의 도로명 주소로 검색한 뒤/)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('검색 결과가 없어요.')
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('PLACE_SEARCH_UNAVAILABLE 이면 서버 안내를 그대로 보여주고, 자동 재시도 없이 다시 검색할 수 있다', async () => {
    let calls = 0
    server.use(
      http.get('/api/v1/places', () => {
        calls += 1
        if (calls === 1) {
          return HttpResponse.json(
            { code: 'PLACE_SEARCH_UNAVAILABLE', message: '지금은 장소를 검색할 수 없어요. 잠시 후 다시 시도해 주세요.' },
            { status: 503 },
          )
        }
      }),
    )
    renderPicker()
    await search('코엑스')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '지금은 장소를 검색할 수 없어요. 잠시 후 다시 시도해 주세요.',
    )
    expect(calls).toBe(1)
    expect(searchInput()).not.toHaveAttribute('aria-invalid')

    await userEvent.click(screen.getByRole('button', { name: '검색' }))
    expect(await screen.findByRole('button', { name: /코엑스/ })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('빈 검색어는 요청하지 않고, 너무 긴 검색어는 서버 안내를 입력칸에 연결한다', async () => {
    const queries = captureQueries()
    renderPicker()

    await userEvent.click(screen.getByRole('button', { name: '검색' }))
    expect(screen.getByRole('alert')).toHaveTextContent('검색할 주소나 건물 이름을 입력해 주세요.')
    expect(searchInput()).toHaveFocus()
    expect(queries).toEqual([])

    await search('가'.repeat(101))
    expect(await screen.findByText('검색어를 1~100자로 입력해 주세요.')).toHaveAttribute('role', 'alert')
    expect(searchInput()).toHaveAttribute('aria-invalid', 'true')
    expect(searchInput()).toHaveAccessibleDescription(expect.stringContaining('검색어를 1~100자로 입력해 주세요.'))
  })
})

describe('장소 이름 고치기', () => {
  it('이름을 고쳐도 좌표는 고른 결과 그대로이고, 앞뒤 공백은 빼고 알린다', async () => {
    const { onChange, onSubmit } = renderPicker()
    await pickCoex()

    await userEvent.type(nameInput(), ' 동문 앞 ')

    expect(nameInput()).toHaveValue('코엑스 동문 앞 ')
    expect(onChange).toHaveBeenLastCalledWith({ placeName: '코엑스 동문 앞', latitude: 37.5118, longitude: 127.0592 })

    // '완료'(엔터)는 바깥 폼을 제출하지 않습니다.
    await userEvent.keyboard('{Enter}')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(nameInput()).not.toHaveFocus()
  })

  it('고른 결과의 이름이 50자를 넘으면 이름 칸으로 포커스를 옮겨 줄이게 한다', async () => {
    renderPicker()
    await search('광나루')
    await userEvent.click(await screen.findByRole('button', { name: /광나루/ }))

    expect(nameInput()).toHaveFocus()
    expect(nameInput()).toHaveAttribute('aria-invalid', 'true')
    expect(nameInput()).toHaveAccessibleDescription(expect.stringContaining('50자까지 줄여 주세요.'))
  })

  it('비었거나 50자를 넘으면 안내한다', async () => {
    renderPicker()
    await pickCoex()

    await userEvent.clear(nameInput())
    expect(nameInput()).toHaveAttribute('aria-invalid', 'true')
    expect(nameInput()).toHaveAccessibleDescription('장소 이름을 입력해 주세요.')

    await userEvent.type(nameInput(), '가'.repeat(51))
    expect(nameInput()).toHaveAccessibleDescription('장소 이름이 51자예요. 50자까지 줄여 주세요.')

    await userEvent.type(nameInput(), '{Backspace}')
    expect(nameInput()).not.toHaveAttribute('aria-invalid')
  })
})

describe('다시 고르기', () => {
  it('새로 고르기 전까지 지금 장소를 유지하고, 그대로 쓰기로 돌아올 수 있다', async () => {
    const { onChange } = renderPicker({ placeName: '우리 집 앞', latitude: 37.5, longitude: 127 })

    await userEvent.click(screen.getByRole('button', { name: '다시 고르기' }))
    expect(searchInput()).toHaveFocus()
    expect(screen.getByText('우리 집 앞')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: '그대로 쓰기' }))
    expect(nameInput()).toHaveValue('우리 집 앞')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('지금 장소를 목록에 표시하고, 같은 장소를 다시 골라도 고친 이름을 지킨다', async () => {
    const { onChange } = renderPicker()
    await pickCoex()
    await userEvent.type(nameInput(), ' 동문')
    onChange.mockClear()

    await userEvent.click(screen.getByRole('button', { name: '다시 고르기' }))
    await userEvent.click(screen.getByRole('button', { name: /코엑스.*지금 장소/ }))

    expect(nameInput()).toHaveValue('코엑스 동문')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('다른 결과를 고르면 이름과 좌표가 모두 바뀐다', async () => {
    const { onChange } = renderPicker({ placeName: '우리 집 앞', latitude: 37.5, longitude: 127 })

    await userEvent.click(screen.getByRole('button', { name: '다시 고르기' }))
    await pickCoex()

    expect(nameInput()).toHaveValue('코엑스')
    expect(onChange).toHaveBeenLastCalledWith({ placeName: '코엑스', latitude: 37.5118, longitude: 127.0592 })
  })
})
