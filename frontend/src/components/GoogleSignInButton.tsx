import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { GOOGLE_CLIENT_ID } from '../lib/config'
import { loadGoogleIdentity } from '../lib/google'
import { currentLanguage } from '../i18n'

// Renders the official Google Identity Services button. On credential callback,
// posts the ID token to /api/auth/google via loginWithGoogle. Renders nothing
// if VITE_GOOGLE_CLIENT_ID is not configured.
export function GoogleSignInButton() {
  const navigate = useNavigate()
  const { t, i18n } = useTranslation('auth')
  const { loginWithGoogle } = useAuth()
  const ref = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !ref.current) return
    let cancelled = false

    loadGoogleIdentity()
      .then(() => {
        if (cancelled || !ref.current || !window.google) return
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => {
            loginWithGoogle(response.credential)
              .then(() => navigate('/'))
              .catch(() => setError(t('google.signInFailed')))
          },
        })
        ref.current.innerHTML = '' // a language switch renders a fresh button
        window.google.accounts.id.renderButton(ref.current, {
          theme: 'outline',
          size: 'large',
          width: 320,
          text: 'continue_with',
          locale: currentLanguage(),
        })
      })
      .catch(() => setError(t('google.loadFailed')))

    return () => {
      cancelled = true
    }
    // Re-render the button when the UI language changes so its label follows.
  }, [loginWithGoogle, navigate, t, i18n.language])

  if (!GOOGLE_CLIENT_ID) return null

  return (
    <div className="flex flex-col items-center gap-2">
      <div ref={ref} />
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
