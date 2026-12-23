import type { components } from '../api/generated/schema'

export const groupTypeLabel: Record<components['schemas']['MeetingGroupResponse']['type'], string> = {
  ONE_TIME: '일회성',
  RECURRING: '정기',
}
