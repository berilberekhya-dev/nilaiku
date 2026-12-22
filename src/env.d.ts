/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_APP_VERSION: string;
  readonly VITE_NEON_DATA_API_URL?: string;
  readonly VITE_GOOGLE_SIGN_IN?: string;
}
