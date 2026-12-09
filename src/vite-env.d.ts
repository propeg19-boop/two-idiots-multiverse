/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PERSONAL_VIDEO_URL?: string;
  readonly VITE_PERSONAL_VIDEOS_JSON?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
