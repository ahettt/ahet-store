import { useTranslation } from 'react-i18next'
import { currentLanguage, LANGUAGES } from '../i18n'

/** UA | EN toggle. The choice is remembered in localStorage by the detector. */
export function LanguageSwitch() {
  const { i18n } = useTranslation()
  const active = currentLanguage()
  return (
    <div className="inline-flex shrink-0 rounded-md border border-gray-200 p-0.5 text-xs font-semibold">
      {LANGUAGES.map((lng) => (
        <button
          key={lng}
          type="button"
          onClick={() => void i18n.changeLanguage(lng)}
          aria-pressed={active === lng}
          className={`rounded px-2 py-1 transition ${
            active === lng ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          {lng === 'uk' ? 'UA' : 'EN'}
        </button>
      ))}
    </div>
  )
}
