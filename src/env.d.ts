interface ImportMetaEnv {
  /** Base URL of the bikes API (e.g. http://localhost:3001) */
  readonly PUBLIC_API_URL: string;
  /** WhatsApp phone number in international digits-only format (e.g. 5491112345678) */
  readonly PUBLIC_WHATSAPP_NUMBER?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
