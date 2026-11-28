import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { confirmPasswordReset } from '../api/generated/auth/auth'
import { PasswordInput } from '../components/PasswordInput'
import { useAuth } from '../hooks/useAuth'
import { apiErrorMessage } from '../lib/apiError'
import { setTokens } from '../lib/authToken'

export function ResetPasswordPage() {
  const { t } = useTranslation('auth')
  const [params] = useSearchParams()
  const uid = params.get('uid') ?? ''
  const token = params.get('token') ?? ''
  const navigate = useNavigate()
  const { refreshUser } = useAuth()

  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const invalidLink = !uid || !token

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (next !== confirm) {
      setError(t('reset.mismatch'))
      return
    }
    if (next.length < 8) {
      setError(t('reset.tooShort'))
      return
    }
    setBusy(true)
    try {
      const res = await confirmPasswordReset({ uid, token, new_password: next })
      // The endpoint logs the user in — apply the tokens and load the user.
      setTokens(res.data.access, res.data.refresh)
      await refreshUser()
      navigate('/')
    } catch (err) {
      setError(
        apiErrorMessage(err) ??
          t('reset.failed'),
      )
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md p-6">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">{t('reset.title')}</h1>
      {invalidLink ? (
        <div className="rounded-lg border border-gray-200 p-5 text-sm text-gray-700">
          <p>
            {t('reset.invalidLink')}{' '}
            <Link
              to="/forgot-password"
              className="font-medium text-brand hover:underline"
            >
              {t('reset.requestNew')}
            </Link>
            .
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <p className="text-sm text-gray-500">{t('reset.intro')}</p>
          <PasswordInput
            autoComplete="new-password"
            required
            value={next}
            onChange={(e) => setNext(e.target.value)}
            placeholder={t('reset.newPassword')}
          />
          <PasswordInput
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder={t('reset.repeatPassword')}
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60"
          >
            {busy ? t('reset.saving') : t('reset.submit')}
          </button>
        </form>
      )}
    </div>
  )
}
