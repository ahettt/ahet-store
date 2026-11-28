import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'

// Every src/i18n/locales/<lang>/<namespace>.json is picked up at build time.
const files = import.meta.glob<Record<string, unknown>>('./locales/*/*.json', {
  eager: true,
  import: 'default',
})

const resources: Record<string, Record<string, Record<string, unknown>>> = {}
for (const [path, data] of Object.entries(files)) {
  const m = path.match(/\.\/locales\/([a-z]+)\/([A-Za-z]+)\.json$/)
  if (!m) continue
  const [, lang, ns] = m
  ;(resources[lang] ??= {})[ns] = data
}

export const LANGUAGES = ['uk', 'en'] as const
export type Language = (typeof LANGUAGES)[number]

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    supportedLngs: LANGUAGES,
    nonExplicitSupportedLngs: true,
    fallbackLng: 'en',
    defaultNS: 'common',
    ns: Object.keys(resources.en ?? {}),
    interpolation: { escapeValue: false },
    detection: {
      // ?lang=en in a shared link wins, then a saved choice, then the browser.
      order: ['querystring', 'localStorage', 'navigator'],
      lookupQuerystring: 'lang',
      lookupLocalStorage: 'lang',
      caches: ['localStorage'],
    },
  })

function syncHtmlLang(lng: string) {
  document.documentElement.lang = lng.startsWith('uk') ? 'uk' : 'en'
}
syncHtmlLang(i18n.language || 'en')
i18n.on('languageChanged', syncHtmlLang)

/** The active UI language, normalized to one of LANGUAGES. */
export function currentLanguage(): Language {
  return (i18n.resolvedLanguage ?? i18n.language ?? 'en').startsWith('uk') ? 'uk' : 'en'
}

/** BCP 47 locale for Intl number and date formatting. */
export function currentLocale(): string {
  return currentLanguage() === 'uk' ? 'uk-UA' : 'en-US'
}

export default i18n
