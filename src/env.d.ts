interface ImportMetaEnv {
  /** Base URL of the bikes API (e.g. http://localhost:3001) */
  readonly PUBLIC_API_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
