export interface LoginRedirectState {
  from: { pathname: string; search: string; hash: string }
}

/** 로그인 뒤 돌아갈 주소. 보호된 화면이 넘긴 값이 없거나 이상하면 홈입니다. 앱 안의 경로만 허용합니다. */
export function loginRedirectTarget(state: unknown): string {
  const from = (state as Partial<LoginRedirectState> | null)?.from
  if (!from || typeof from.pathname !== 'string' || !from.pathname.startsWith('/') || from.pathname.startsWith('//')) {
    return '/'
  }
  if (from.pathname === '/login') return '/'
  return `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`
}
