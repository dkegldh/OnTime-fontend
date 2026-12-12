/** 화면별 문서 제목. React 19 가 <head> 로 옮겨 줍니다. */
export function PageTitle({ title }: { title: string }) {
  return <title>{`${title} · OnTime`}</title>
}
