/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DEFAULT_CHAIN_PRESET?: string;
  readonly VITE_DEFAULT_TORII_URL?: string;
  readonly VITE_DEFAULT_CHAIN_ID?: string;
  readonly VITE_DEFAULT_NETWORK_ID?: string;
  readonly VITE_DEFAULT_ASSET_DEFINITION_ID?: string;
  readonly VITE_DEFAULT_NETWORK_PREFIX?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module "*.svg" {
  const src: string;
  export default src;
}
