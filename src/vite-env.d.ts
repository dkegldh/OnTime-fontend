/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 백엔드 API 주소. 비어 있으면 현재 출처로 요청하고 MSW 목업이 받습니다. */
  readonly VITE_API_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
