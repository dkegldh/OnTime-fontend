import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import type { components } from '../api/generated/schema'
import type { Place } from '../api/places'
import { usePlaceSearch } from '../hooks/usePlaceSearch'
import { isPlaceNameValid, PLACE_NAME_MAX_LENGTH, placeNameLength } from '../lib/placeName'
import { secondaryAction } from './actionStyles'
import { textField } from './fieldStyles'

/** 그룹 생성 요청에 그대로 넣는 약속 장소 */
export type SelectedPlace = Pick<
  components['schemas']['CreateMeetingGroupRequest'],
  'placeName' | 'latitude' | 'longitude'
>

interface PlacePickerProps {
  value: SelectedPlace | null
  /**
   * 장소를 고르거나 이름을 고칠 때 부릅니다. `placeName` 은 앞뒤 공백을 뺀 값입니다.
   * 이름이 비었거나 길어도 그대로 알리므로, 제출 전에 `isPlaceNameValid` 로 확인합니다.
   */
  onChange: (place: SelectedPlace) => void
  /** 장소를 고르지 않고 제출했을 때처럼, 검색 칸에 보여줄 안내 */
  error?: string
}

const textAction = 'inline-flex min-h-11 shrink-0 items-center text-sm font-semibold underline underline-offset-4'

const NO_ADDRESS = '주소 정보가 없어요'

type Coordinates = Pick<SelectedPlace, 'latitude' | 'longitude'>

function isSamePosition(a: Coordinates | null, b: Coordinates | null): boolean {
  return a !== null && b !== null && a.latitude === b.latitude && a.longitude === b.longitude
}

/** 한글 조합을 끝내는 엔터는 빼고, 실제로 누른 엔터인지 */
function isPlainEnter(event: KeyboardEvent): boolean {
  return event.key === 'Enter' && !event.nativeEvent.isComposing
}

/**
 * 약속 장소 고르기: 검색 → 결과 고르기 → 이름 고치기.
 * 이름을 고쳐도 좌표는 고른 결과 그대로입니다. 그룹 생성 폼 안에 들어가므로 `<form>` 을 쓰지 않습니다.
 */
export function PlacePicker({ value, onChange, error }: PlacePickerProps) {
  const [reselecting, setReselecting] = useState(false)
  // 검색 화면을 닫았다 다시 열어도 이어서 고를 수 있게 검색어를 여기에 둡니다.
  const [input, setInput] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null)
  const [pickedPlace, setPickedPlace] = useState<Place | null>(null)

  const searchInputRef = useRef<HTMLInputElement>(null)
  const selectedRef = useRef<HTMLDivElement>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const nextFocus = useRef<'search' | 'selected' | 'name' | null>(null)

  // 누른 버튼이 사라지므로, 바뀐 화면에서 이어 갈 곳으로 포커스를 옮깁니다.
  useEffect(() => {
    if (nextFocus.current === 'search') {
      searchInputRef.current?.focus()
      // 바로 새 검색어를 칠 수 있게 이전 검색어를 선택해 둡니다.
      searchInputRef.current?.select()
    }
    if (nextFocus.current === 'selected') selectedRef.current?.focus()
    if (nextFocus.current === 'name') nameInputRef.current?.focus()
    nextFocus.current = null
  })

  function pick(place: Place) {
    setPickedPlace(place)
    setReselecting(false)
    // 같은 장소를 다시 골랐으면 고쳐 둔 이름을 지키고 그대로 둡니다.
    if (isSamePosition(place, value)) {
      nextFocus.current = 'selected'
      return
    }
    const placeName = place.name.trim()
    // 검색 결과 이름이 저장할 수 없는 길이면 바로 고칠 수 있게 이름 칸으로 보냅니다.
    nextFocus.current = isPlaceNameValid(placeName) ? 'selected' : 'name'
    onChange({ placeName, latitude: place.latitude, longitude: place.longitude })
  }

  // 부모가 다른 장소를 넣었으면 이전에 고른 결과를 보여주지 않습니다.
  const sourcePlace = isSamePosition(pickedPlace, value) ? pickedPlace : null

  return (
    <fieldset className="min-w-0">
      <legend className="text-base font-bold">약속 장소</legend>
      {value !== null && !reselecting ? (
        <SelectedPlaceEditor
          value={value}
          sourcePlace={sourcePlace}
          containerRef={selectedRef}
          nameInputRef={nameInputRef}
          onChange={onChange}
          onReselect={() => {
            nextFocus.current = 'search'
            setReselecting(true)
          }}
        />
      ) : (
        <PlaceSearch
          input={input}
          onInputChange={setInput}
          submittedQuery={submittedQuery}
          onSubmitQuery={setSubmittedQuery}
          inputRef={searchInputRef}
          onPick={pick}
          current={value}
          requiredError={error}
          currentAddress={sourcePlace?.address ?? null}
          onCancel={() => {
            nextFocus.current = 'selected'
            setReselecting(false)
          }}
        />
      )}
    </fieldset>
  )
}

interface PlaceSearchProps {
  input: string
  onInputChange: (input: string) => void
  submittedQuery: string | null
  onSubmitQuery: (query: string) => void
  inputRef: RefObject<HTMLInputElement | null>
  onPick: (place: Place) => void
  /** 다시 고르는 중이면 지금 장소, 처음 고르면 null */
  current: SelectedPlace | null
  currentAddress: string | null
  requiredError?: string
  onCancel: () => void
}

function PlaceSearch({
  input,
  onInputChange,
  submittedQuery,
  onSubmitQuery,
  inputRef,
  onPick,
  current,
  currentAddress,
  requiredError,
  onCancel,
}: PlaceSearchProps) {
  const [emptySubmitted, setEmptySubmitted] = useState(false)
  const search = usePlaceSearch(submittedQuery)
  const inputId = useId()
  const hintId = useId()
  const errorId = useId()

  const places = search.data?.items ?? []
  const errorMessage = emptySubmitted
    ? '검색할 주소나 건물 이름을 입력해 주세요.'
    : search.isError && !search.isFetching
      ? search.error.message
      : null
  // 검색 실패 안내가 있으면 그쪽을 먼저 보여줍니다.
  const shownError = errorMessage ?? requiredError ?? null
  const inputInvalid = emptySubmitted || shownError === requiredError || (errorMessage !== null && search.error?.code === 'VALIDATION_FAILED')

  function submit() {
    // 서버와 같이 이어진 공백을 한 칸으로 줄여, 같은 검색어를 다시 요청하지 않습니다.
    const query = input.replace(/\s+/g, ' ').trim()
    setEmptySubmitted(query === '')
    if (query === '') {
      inputRef.current?.focus()
      return
    }
    // 모바일 키보드를 닫아 결과를 가리지 않게 합니다.
    inputRef.current?.blur()
    if (query !== submittedQuery) {
      onSubmitQuery(query)
    } else if (search.isError && !search.isFetching) {
      void search.refetch()
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!isPlainEnter(event)) return
    // 바깥 그룹 생성 폼이 제출되지 않게 합니다.
    event.preventDefault()
    submit()
  }

  let statusMessage = ''
  let statusClass = 'sr-only'
  if (search.isFetching) {
    statusMessage = '장소를 찾고 있어요.'
    statusClass = 'py-6 text-center text-ink-soft'
  } else if (search.isSuccess && places.length > 0) {
    statusMessage = `‘${submittedQuery}’ 검색 결과 ${places.length}곳`
    statusClass = 'mt-5 text-sm font-medium'
  } else if (search.isSuccess) {
    // 눈에 보이는 안내는 아래에 따로 있습니다.
    statusMessage = '검색 결과가 없어요.'
  }

  return (
    <div className="mt-3 flex flex-col">
      {current !== null && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="min-w-0 text-[15px] text-ink-soft">
            <p className="truncate">
              지금 장소 <span className="font-semibold text-ink">{current.placeName || '이름 없음'}</span>
            </p>
            {currentAddress && <p className="truncate text-sm">{currentAddress}</p>}
          </div>
          <button
            type="button"
            onClick={onCancel}
            className={textAction}
          >
            그대로 쓰기
          </button>
        </div>
      )}

      <div role="search" className="flex flex-col gap-2">
        {/* 바로 위 "약속 장소" 와 겹쳐 보이지 않게 라벨은 스크린 리더에만 둡니다. */}
        <label htmlFor={inputId} className="sr-only">
          장소 검색
        </label>
        <div className="flex gap-2">
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            autoComplete="off"
            enterKeyHint="search"
            placeholder="예: 판교역로 166, 코엑스"
            value={input}
            onChange={(event) => {
              onInputChange(event.target.value)
              setEmptySubmitted(false)
            }}
            onKeyDown={handleKeyDown}
            aria-invalid={inputInvalid || undefined}
            aria-describedby={shownError ? `${hintId} ${errorId}` : hintId}
            className={textField}
          />
          <button type="button" onClick={submit} className={`shrink-0 ${secondaryAction}`}>
            검색
          </button>
        </div>
        <p id={hintId} className="text-sm text-ink-soft">
          도로명 주소나 건물 이름으로 검색해 주세요. 가게는 이름 대신 주소로 찾아 주세요.
        </p>
        {shownError && (
          <p id={errorId} role={errorMessage ? 'alert' : undefined} className="text-sm font-semibold">
            {shownError}
          </p>
        )}
      </div>

      <p role="status" className={statusClass}>
        {statusMessage}
      </p>

      {search.isSuccess && places.length === 0 && (
        <div className="mt-6 flex flex-col gap-1">
          <p className="font-semibold">‘{submittedQuery}’ 검색 결과가 없어요</p>
          <p className="text-pretty text-[15px] text-ink-soft">
            가게 이름은 찾기 어려워요. 가게의 도로명 주소로 검색한 뒤 장소 이름을 바꿔 주세요.
          </p>
        </div>
      )}

      {places.length > 0 && (
        <div className="mt-2 flex flex-col gap-2">
          <ul aria-label="장소 검색 결과" className="divide-y divide-rule border-y border-rule">
            {places.map((place, index) => (
              <li key={`${index}-${place.latitude}-${place.longitude}`}>
                <button
                  type="button"
                  onClick={() => onPick(place)}
                  className="flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-wash active:bg-wash"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-semibold">{place.name}</span>{' '}
                    <span className="text-[15px] text-ink-soft">{place.address ?? NO_ADDRESS}</span>
                  </span>{' '}
                  {isSamePosition(place, current) ? (
                    <span className="shrink-0 text-sm font-semibold">지금 장소</span>
                  ) : (
                    <Chevron />
                  )}
                </button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-ink-soft">{search.data?.attribution}</p>
        </div>
      )}
    </div>
  )
}

function Chevron() {
  return (
    <svg viewBox="0 0 20 20" className="size-5 shrink-0 text-ink-soft" fill="none" aria-hidden="true">
      <path d="m7.5 4.5 5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

interface SelectedPlaceEditorProps {
  value: SelectedPlace
  /** 검색에서 고른 원래 결과. 부모가 처음부터 넣은 값이면 null */
  sourcePlace: Place | null
  containerRef: RefObject<HTMLDivElement | null>
  nameInputRef: RefObject<HTMLInputElement | null>
  onChange: (place: SelectedPlace) => void
  onReselect: () => void
}

function SelectedPlaceEditor({
  value,
  sourcePlace,
  containerRef,
  nameInputRef,
  onChange,
  onReselect,
}: SelectedPlaceEditorProps) {
  const [draft, setDraft] = useState(value.placeName)
  const inputId = useId()
  const hintId = useId()
  const placeId = useId()

  // 부모에는 공백을 뺀 이름을 알리고, 입력칸에는 치고 있는 공백을 그대로 둡니다.
  const name = draft.trim() === value.placeName ? draft : value.placeName
  const length = placeNameLength(name)
  const tooLong = length > PLACE_NAME_MAX_LENGTH
  const invalid = length === 0 || tooLong

  let hint = '가게 이름이나 ‘11번 출구’처럼 바꿔도 돼요. 도착을 확인하는 위치는 바뀌지 않아요.'
  if (length === 0) hint = '장소 이름을 입력해 주세요.'
  if (tooLong) hint = `장소 이름이 ${length}자예요. ${PLACE_NAME_MAX_LENGTH}자까지 줄여 주세요.`

  return (
    <div className="mt-3 flex flex-col gap-5">
      <div className="relative flex items-center gap-3 border-y border-rule py-4">
        {/* 노선이 끝나는 종착역 = 약속 장소. 홈 목록의 일회성 표식과 같은 문법입니다. */}
        <span className="absolute top-0 left-[13px] h-1/2 w-1.5 bg-line" aria-hidden="true" />
        <span className="relative size-8 shrink-0 rounded-full border-[6px] border-ink bg-paper" aria-hidden="true" />
        {/* 이름을 고쳐도 위치는 그대로이므로, 여기에는 검색에서 고른 원래 장소를 보여줍니다. */}
        <div ref={containerRef} tabIndex={-1} role="group" aria-labelledby={placeId} className="min-w-0 flex-1 rounded-lg">
          <div id={placeId}>
            <span className="sr-only">고른 장소 </span>
            <p className="line-clamp-2 font-bold">{sourcePlace?.name ?? (value.placeName || '이름 없음')}</p>{' '}
            {sourcePlace && <p className="text-[15px] text-ink-soft">{sourcePlace.address ?? NO_ADDRESS}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={onReselect}
          className={textAction}
        >
          다시 고르기
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={inputId} className="text-sm font-medium">
            모임에 보일 장소 이름
          </label>
          <span
            className={`font-sign text-sm font-semibold tabular-nums ${tooLong ? 'text-ink' : 'text-ink-soft'}`}
            aria-hidden="true"
          >
            {length}/{PLACE_NAME_MAX_LENGTH}
          </span>
        </div>
        <input
          ref={nameInputRef}
          id={inputId}
          type="text"
          autoComplete="off"
          enterKeyHint="done"
          onKeyDown={(event) => {
            if (!isPlainEnter(event)) return
            // '완료'는 키보드만 닫고 바깥 폼을 제출하지 않습니다.
            event.preventDefault()
            event.currentTarget.blur()
          }}
          value={name}
          onChange={(event) => {
            setDraft(event.target.value)
            onChange({ ...value, placeName: event.target.value.trim() })
          }}
          aria-invalid={invalid || undefined}
          aria-describedby={hintId}
          className={textField}
        />
        <p id={hintId} className={`text-pretty text-sm ${invalid ? 'font-semibold text-ink' : 'text-ink-soft'}`}>
          {hint}
        </p>
        {/* 글자 수가 바뀔 때마다 읽지 않도록, 길이를 넘었을 때만 한 번 알립니다. */}
        <p role="status" className="sr-only">
          {tooLong ? `${PLACE_NAME_MAX_LENGTH}자를 넘었어요.` : ''}
        </p>
      </div>
    </div>
  )
}
