import type { AttendanceTone } from '../lib/attendance'

export type RouteStopTone = AttendanceTone | 'destination'

/** 노선 위 표지의 모양 */
export const stopMarkerClass: Record<RouteStopTone, string> = {
  ready: 'size-6 border-[5px] border-ready bg-paper',
  // 흰 테 + 옅은 파랑 번짐은 늘 보이고, 퍼지는 움직임은 위에 겹친 층에만 줍니다(동작 줄이기면 멈춤).
  moving:
    'size-4 bg-moving shadow-[0_0_0_4px_var(--color-paper),0_0_0_9px_color-mix(in_srgb,var(--color-moving)_20%,transparent)]',
  arrived: 'size-6 border-[5px] border-arrived bg-paper',
  late: 'size-6 border-[5px] border-late bg-paper',
  // 지각했지만 오는 중: 이동 중과 같은 점을 지각 색으로. 움직임은 주지 않습니다.
  lateMoving:
    'size-4 bg-late shadow-[0_0_0_4px_var(--color-paper),0_0_0_9px_color-mix(in_srgb,var(--color-late)_20%,transparent)]',
  excused: 'size-6 border-[3px] border-dashed border-ready bg-paper',
  destination: 'size-8 border-[6px] border-ink bg-paper',
}

/** 상태 글자의 색 */
export const stopStatusClass: Record<RouteStopTone, string> = {
  ready: 'text-ink-soft',
  moving: 'text-moving',
  arrived: 'text-line-ink',
  late: 'text-late',
  lateMoving: 'text-late',
  excused: 'text-ink-soft',
  destination: 'text-ink-soft',
}
