export type RouteStopTone = 'ready' | 'moving' | 'arrived' | 'late' | 'destination'

export interface RouteStop {
  id: string
  /** 멤버 이름이나 약속 장소 */
  name: string
  /** 상태를 글자로. 색만으로 구분하지 않으려고 항상 함께 보여줍니다. */
  status: string
  /** 시각(HH:mm). 고정폭 숫자로 줄을 맞춥니다. */
  time?: string
  tone: RouteStopTone
}

const markerClass: Record<RouteStopTone, string> = {
  ready: 'size-6 border-[5px] border-ready bg-paper',
  // 흰 테 + 옅은 파랑 번짐은 늘 보이고, 퍼지는 움직임은 위에 겹친 층에만 줍니다(동작 줄이기면 멈춤).
  moving:
    'size-4 bg-moving shadow-[0_0_0_4px_var(--color-paper),0_0_0_9px_color-mix(in_srgb,var(--color-moving)_20%,transparent)]',
  arrived: 'size-6 border-[5px] border-arrived bg-paper',
  late: 'size-6 border-[5px] border-late bg-paper',
  destination: 'size-8 border-[6px] border-ink bg-paper',
}

const statusClass: Record<RouteStopTone, string> = {
  ready: 'text-ink-soft',
  moving: 'text-moving',
  arrived: 'text-line-ink',
  late: 'text-late',
  destination: 'text-ink-soft',
}

/**
 * 약속까지의 이동을 지하철 노선처럼 그립니다. 위에서 아래로 진행하고, 맨 아래가 약속 장소(종착역)입니다.
 * 멤버는 노선 위의 역(출발 전·도착)이나 점(이동 중)으로 보입니다.
 */
export function RouteLine({ stops, label }: { stops: RouteStop[]; label: string }) {
  return (
    <ol
      aria-label={label}
      className="relative flex flex-col gap-8 before:absolute before:top-3 before:bottom-4 before:left-[15px] before:w-2.5 before:rounded-full before:bg-line"
    >
      {stops.map((stop) => (
        // 이동 중인 사람은 역이 아니라 두 역 사이 선 위에 있습니다. 위아래 간격을 줄여 선분 가운데에 놓습니다.
        <li key={stop.id} className={`relative flex min-h-8 items-center gap-4 ${stop.tone === 'moving' ? '-my-4' : ''}`}>
          <span className="flex w-10 shrink-0 justify-center" aria-hidden="true">
            <span className={`relative block rounded-full ${markerClass[stop.tone]}`}>
              {stop.tone === 'moving' && (
                <span className="absolute inset-0 rounded-full motion-safe:animate-moving" />
              )}
            </span>
          </span>
          <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
            <span className={`truncate ${stop.tone === 'destination' ? 'text-base font-bold' : 'text-[15px] font-semibold'}`}>
              {stop.name}
            </span>
            <span className={`shrink-0 text-sm font-medium ${statusClass[stop.tone]}`}>
              {stop.status}
              {stop.time && <span className="ml-1.5 font-sign font-semibold tabular-nums">{stop.time}</span>}
            </span>
          </span>
        </li>
      ))}
    </ol>
  )
}
