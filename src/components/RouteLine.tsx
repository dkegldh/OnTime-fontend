import { stopMarkerClass, stopStatusClass, type RouteStopTone } from './routeStopStyles'

export interface RouteStop {
  id: string
  /** 멤버 이름이나 약속 장소 */
  name: string
  /** 상태를 글자로. 색만으로 구분하지 않으려고 항상 함께 보여줍니다. */
  status: string
  /** 시각(HH:mm). 고정폭 숫자로 줄을 맞춥니다. */
  time?: string
  /** 출발 시각(HH:mm). 이름 아래에 작게 보여줍니다. */
  departedTime?: string
  /** 내 줄이면 이름 옆에 "나"를 붙입니다. */
  isMe?: boolean
  tone: RouteStopTone
}

/** 참석 상태 표지. 뜻은 옆의 글자로 전하므로 스크린 리더에는 숨깁니다. */
export function StopMarker({ tone }: { tone: RouteStopTone }) {
  return (
    <span className={`relative block shrink-0 rounded-full ${stopMarkerClass[tone]}`} aria-hidden="true">
      {tone === 'moving' && <span className="absolute inset-0 rounded-full motion-safe:animate-moving" />}
    </span>
  )
}

interface RouteLineProps {
  stops: RouteStop[]
  label: string
  /** 멤버가 많은 회차 화면에서 역 사이를 좁힙니다. */
  dense?: boolean
  /** 오지 않는 멤버처럼 노선 밖에 두는 목록은 선을 그리지 않습니다. */
  connected?: boolean
}

/**
 * 약속까지의 이동을 지하철 노선처럼 그립니다. 위에서 아래로 진행하고, 맨 아래가 약속 장소(종착역)입니다.
 * 멤버는 노선 위의 역(출발 전·도착)이나 점(이동 중)으로 보입니다.
 */
export function RouteLine({ stops, label, dense = false, connected = true }: RouteLineProps) {
  return (
    <ol
      aria-label={label}
      className={`relative flex flex-col ${dense ? 'gap-5' : 'gap-8'} ${
        connected
          ? 'before:absolute before:top-3 before:bottom-4 before:left-[15px] before:w-2.5 before:rounded-full before:bg-line'
          : ''
      }`}
    >
      {stops.map((stop) => (
        // 이동 중인 사람은 역이 아니라 두 역 사이 선 위에 있습니다. 위아래 간격을 줄여 선분 가운데에 놓습니다.
        <li key={stop.id} className={`relative flex min-h-8 items-center gap-4 ${stop.tone === 'moving' && !dense ? '-my-4' : ''}`}>
          <span className="flex w-10 shrink-0 justify-center">
            <StopMarker tone={stop.tone} />
          </span>
          <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
            <span className="min-w-0">
              <span className="flex items-baseline gap-1.5">
                <span
                  className={`truncate ${stop.tone === 'destination' ? 'text-base font-bold' : 'text-[15px] font-semibold'}`}
                >
                  {stop.name}
                </span>
                {stop.isMe && <span className="shrink-0 text-sm font-medium text-ink-soft">나</span>}
              </span>
              {stop.departedTime && (
                <span className="block text-sm text-ink-soft">
                  <span className="font-sign font-semibold tabular-nums">{stop.departedTime}</span> 출발
                </span>
              )}
            </span>
            <span className={`shrink-0 text-sm font-medium ${stopStatusClass[stop.tone]}`}>
              {stop.status}
              {stop.time && <span className="ml-1.5 font-sign font-semibold tabular-nums">{stop.time}</span>}
            </span>
          </span>
        </li>
      ))}
    </ol>
  )
}
