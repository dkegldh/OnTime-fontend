import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import type { ApiError } from '../api/errors'
import { recordPayment, waiveFine, type FineLedgerItem, type RecordPaymentRequest } from '../api/fines'
import { createIdempotencyKey } from '../lib/idempotencyKey'
import { fineLedgersQueryKey } from './useFineLedger'
import { fineSummaryQueryKey } from './useFineSummary'
import { groupQueryKey } from './useGroup'

/** 결과와 상관없이 요약과 내역을 다시 받습니다. 거절됐거나 응답을 못 받았으면 화면이 서버와 다를 수 있습니다. */
function useRefreshFines(groupId: number) {
  const queryClient = useQueryClient()
  return (error: ApiError | null) => {
    void queryClient.invalidateQueries({ queryKey: fineSummaryQueryKey(groupId) })
    void queryClient.invalidateQueries({ queryKey: fineLedgersQueryKey(groupId) })
    if (error?.code === 'OWNER_ONLY') void queryClient.invalidateQueries({ queryKey: groupQueryKey(groupId) })
  }
}

/** 부과 하나의 면제. 서버가 중복 방지 키를 받지 않으므로 보내는 동안의 두 번째 누름은 여기서 버립니다. */
export function useWaiveFine(groupId: number, ledgerId: number) {
  const refresh = useRefreshFines(groupId)
  const sending = useRef(false)
  const mutation = useMutation<FineLedgerItem, ApiError>({
    mutationFn: () => waiveFine(groupId, ledgerId),
    onSettled: (_item, error) => {
      sending.current = false
      refresh(error)
    },
  })

  function waive(options?: Parameters<typeof mutation.mutate>[1]) {
    if (sending.current) return
    sending.current = true
    mutation.mutate(undefined, options)
  }

  return { ...mutation, waive }
}

/**
 * 납부 기록. 응답을 못 받아 같은 내용을 다시 보내면 같은 키를 써서 두 번 적히지 않습니다.
 * 성공한 뒤에는 같은 금액이어도 새로 받은 돈이므로 새 키를 씁니다.
 */
export function useRecordPayment(groupId: number) {
  const refresh = useRefreshFines(groupId)
  const sending = useRef(false)
  const lastAttempt = useRef<{ body: string; key: string } | null>(null)
  const mutation = useMutation<FineLedgerItem, ApiError, RecordPaymentRequest>({
    mutationFn: (request) => {
      const body = JSON.stringify(request)
      if (lastAttempt.current?.body !== body) lastAttempt.current = { body, key: createIdempotencyKey() }
      return recordPayment(groupId, request, lastAttempt.current.key)
    },
    onSettled: (_item, error) => {
      sending.current = false
      // 서버가 키 자체를 거절했으면 다시 보낼 때 새 키를 씁니다.
      if (!error || error.code === 'IDEMPOTENCY_KEY_REUSED' || error.code === 'IDEMPOTENCY_KEY_INVALID') {
        lastAttempt.current = null
      }
      refresh(error)
    },
  })

  function record(request: RecordPaymentRequest, options?: Parameters<typeof mutation.mutate>[1]) {
    if (sending.current) return
    sending.current = true
    mutation.mutate(request, options)
  }

  return { ...mutation, record }
}
