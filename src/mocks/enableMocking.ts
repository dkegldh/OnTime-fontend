/** API 주소가 없으면 MSW 목업을 켭니다. MSW 코드는 이때만 불러와 실제 API 모드 번들에 넣지 않습니다. */
export async function enableMocking(): Promise<void> {
  if (import.meta.env.VITE_API_BASE_URL) {
    return
  }
  const { worker } = await import('./browser')
  await worker.start({
    // 목업이 없는 요청(이미지, Vite 모듈 등)은 그대로 네트워크로 보냅니다.
    onUnhandledFrame: 'bypass',
  })
}
