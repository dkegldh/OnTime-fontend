import type { components } from './generated/schema'

export type ErrorResponse = components['schemas']['ErrorResponse']

/** 백엔드가 보낸 에러 코드. 화면 분기는 이 값으로 합니다. */
export type ServerErrorCode = ErrorResponse['code']

/**
 * 백엔드가 `{ code, message }` 를 줄 수 없는 경우에만 쓰는 클라이언트 전용 코드입니다.
 * - NETWORK_ERROR: 서버에 닿지 못함(오프라인, CORS, 서버 꺼짐)
 * - UNEXPECTED_RESPONSE: 본문이 없거나 형식이 다른 에러 응답(406, 필터 예외 등)
 */
export type ClientErrorCode = 'NETWORK_ERROR' | 'UNEXPECTED_RESPONSE'

const CLIENT_ERROR_MESSAGES: Record<ClientErrorCode, string> = {
  NETWORK_ERROR: '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.',
  UNEXPECTED_RESPONSE: '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.',
}

export class ApiError extends Error {
  /** HTTP 상태. 서버에 닿지 못했으면 0 입니다. */
  readonly status: number
  readonly code: ServerErrorCode | ClientErrorCode
  /** true 면 `code` 가 백엔드 에러 코드, false 면 클라이언트 전용 코드입니다. */
  readonly fromServer: boolean

  private constructor(
    status: number,
    code: ServerErrorCode | ClientErrorCode,
    message: string,
    fromServer: boolean,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fromServer = fromServer
  }

  static fromServer(status: number, body: ErrorResponse): ApiError {
    return new ApiError(status, body.code, body.message, true)
  }

  static fromClient(status: number, code: ClientErrorCode): ApiError {
    return new ApiError(status, code, CLIENT_ERROR_MESSAGES[code], false)
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

export function isErrorResponse(value: unknown): value is ErrorResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Record<string, unknown>).code === 'string' &&
    typeof (value as Record<string, unknown>).message === 'string'
  )
}
