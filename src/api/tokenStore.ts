/**
 * 액세스 토큰은 메모리에만 둡니다. localStorage, sessionStorage, 쿠키에 저장하지 않습니다.
 * 새로고침하면 사라지므로 앱 시작 때 재발급(restoreSession)으로 다시 받습니다.
 */
let accessToken: string | null = null

export function getAccessToken(): string | null {
  return accessToken
}

export function setAccessToken(token: string): void {
  accessToken = token
}

export function clearAccessToken(): void {
  accessToken = null
}

type AuthRequiredListener = () => void

const authRequiredListeners = new Set<AuthRequiredListener>()

/** 재발급에 실패해 다시 로그인해야 할 때 불립니다. 라우터가 로그인 화면으로 보낼 때 씁니다. */
export function onAuthRequired(listener: AuthRequiredListener): () => void {
  authRequiredListeners.add(listener)
  return () => {
    authRequiredListeners.delete(listener)
  }
}

export function notifyAuthRequired(): void {
  authRequiredListeners.forEach((listener) => listener())
}
