import { createI18n } from 'vue-i18n'
import en from './en.js'
import zhTW from './zh-TW.js'
import ru from './ru.js'
import vi from './vi.js'
import ja from './ja.js'
import ko from './ko.js'

export const SUPPORT_LOCALES = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'zh-TW', label: '繁體中文', short: '繁' },
  { code: 'ja', label: '日本語', short: '日' },
  { code: 'ko', label: '한국어', short: '한' },
  { code: 'ru', label: 'Русский', short: 'RU' },
  { code: 'vi', label: 'Tiếng Việt', short: 'VI' },
]

const STORAGE_KEY = 'nexswap_locale'
const DEFAULT_LOCALE = 'zh-TW'
const FALLBACK_LOCALE = 'en'

const messages = {
  en,
  'zh-TW': zhTW,
  ja,
  ko,
  ru,
  vi,
}

function detectBrowserLocale() {
  if (typeof navigator === 'undefined') return DEFAULT_LOCALE
  const candidates = [navigator.language, ...(navigator.languages || [])]
  for (const raw of candidates) {
    if (!raw) continue
    const lower = String(raw).toLowerCase()
    if (
      lower.startsWith('zh-tw') ||
      lower.startsWith('zh-hk') ||
      lower.startsWith('zh-mo')
    ) {
      return 'zh-TW'
    }
    if (lower.includes('hant')) return 'zh-TW'
    if (lower.startsWith('zh-cn')) return 'zh-TW'
    if (lower.startsWith('zh')) return 'zh-TW'
    if (lower.startsWith('ja')) return 'ja'
    if (lower.startsWith('ko')) return 'ko'
    if (lower.startsWith('ru')) return 'ru'
    if (lower.startsWith('vi')) return 'vi'
    if (lower.startsWith('en')) return 'en'
  }
  return DEFAULT_LOCALE
}

export function getStoredLocale() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'zh-CN') {
      localStorage.setItem(STORAGE_KEY, 'zh-TW')
      return 'zh-TW'
    }
    if (saved && messages[saved]) return saved
  } catch {
    /* ignore */
  }
  return detectBrowserLocale()
}

export function persistLocale(locale) {
  try {
    localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    /* ignore */
  }
}

export const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: getStoredLocale(),
  fallbackLocale: FALLBACK_LOCALE,
  messages,
  missingWarn: false,
  fallbackWarn: false,
})

export function setLocale(locale) {
  if (!messages[locale]) return
  i18n.global.locale.value = locale
  persistLocale(locale)
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('lang', locale)
  }
}

if (typeof document !== 'undefined') {
  document.documentElement.setAttribute('lang', i18n.global.locale.value)
}

export default i18n
