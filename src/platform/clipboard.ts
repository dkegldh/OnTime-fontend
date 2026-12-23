/**
 * 글자를 클립보드에 복사하고 성공했는지 돌려줍니다.
 * https 나 localhost 가 아니거나 권한이 막히면 false 이므로, 화면에서 직접 복사하도록 안내합니다.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
