export const SUPPORTED_LANGUAGES = [
  { code: 'ar', label: 'العربية', short: 'AR', dir: 'rtl' },
  { code: 'en', label: 'English', short: 'EN', dir: 'ltr' },
  { code: 'fr', label: 'Français', short: 'FR', dir: 'ltr' },
  { code: 'es', label: 'Español', short: 'ES', dir: 'ltr' },
  { code: 'de', label: 'Deutsch', short: 'DE', dir: 'ltr' },
  { code: 'tr', label: 'Türkçe', short: 'TR', dir: 'ltr' }
];

const SUPPORTED_CODES = new Set(SUPPORTED_LANGUAGES.map((item) => item.code));

export function normalizeLanguage(value) {
  const code = String(value || '').trim().toLowerCase();
  return SUPPORTED_CODES.has(code) ? code : 'en';
}

export function getLanguageMeta(code) {
  const normalized = normalizeLanguage(code);
  return SUPPORTED_LANGUAGES.find((item) => item.code === normalized) || SUPPORTED_LANGUAGES[1];
}

export function getLanguageDir(code) {
  return getLanguageMeta(code).dir;
}
