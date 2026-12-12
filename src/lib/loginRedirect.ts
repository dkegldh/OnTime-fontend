export interface LoginRedirectState {
  from: { pathname: string; search: string; hash: string }
}

/** 로그인 뒤 돌아가면 안 되는 화면(로그인 흐름 자신과 첫 로그인 닉네임 설정) */
const LOGIN_FLOW_PATHS = ['/login', '/oauth/callback', '/onboarding/nickname']

/** 앱 안의 경로인지. `//host`, `/\host` 는 브라우저가 다른 사이트로 해석하므로 막습니다. */
function isInternalPath(pathname: string): boolean {
  return pathname.startsWith('/') && !pathname.startsWith('//') && !pathname.startsWith('/\\')
}

/** 로그인 뒤 돌아갈 주소. 보호된 화면이 넘긴 값이 없거나 이상하면 홈입니다. 앱 안의 경로만 허용합니다. */
export function loginRedirectTarget(state: unknown): string {
  const from = (state as Partial<LoginRedirectState> | null)?.from
  if (!from || typeof from.pathname !== 'string' || !isInternalPath(from.pathname)) {
    return '/'
  }
  if (LOGIN_FLOW_PATHS.includes(from.pathname)) return '/'
  return `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`
}

/** 로그인 뒤 돌아갈 주소를 다시 화면 state 로. 콜백에서 실패해 로그인 화면으로 돌아갈 때 씁니다. */
export function loginRedirectState(target: string): LoginRedirectState {
  const url = new URL(target, 'http://ontime.invalid')
  return { from: { pathname: url.pathname, search: url.search, hash: url.hash } }
}

/*
 * 소셜 로그인은 다른 사이트를 거쳐 돌아오므로 화면 state 가 사라집니다.
 * 돌아갈 주소(앱 안 경로일 뿐, 비밀값 아님)만 이 탭의 sessionStorage 에 잠깐 둡니다.
 */
const STORAGE_KEY = 'ontime.loginRedirect'

export function saveLoginRedirect(state: unknown): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, loginRedirectTarget(state))
  } catch {
    // 저장소를 못 쓰면(사생활 보호 모드 등) 로그인 뒤 홈으로 갑니다.
  }
}

/** 저장해 둔 주소. 없거나 앱 밖 주소면 홈입니다. 여러 번 불러도 같은 값을 돌려줍니다. */
export function readLoginRedirect(): string {
  let saved: string | null
  try {
    saved = sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return '/'
  }
  // URL 로 풀기 전에 원래 문자열부터 봅니다. `//host/path` 를 풀면 `/path` 만 남아 통과해 버립니다.
  if (!saved || !isInternalPath(saved)) return '/'
  return loginRedirectTarget(loginRedirectState(saved))
}

/** 로그인을 마치면 지웁니다. */
export function clearLoginRedirect(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // 저장소를 못 쓰면 지울 것도 없습니다.
  }
}
