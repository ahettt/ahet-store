import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { getProfile } from '../api/generated/accounts/accounts'
import { getGetCartQueryKey } from '../api/generated/cart/cart'
import { useCheckout } from '../api/generated/orders/orders'
import { productImageUrl } from '../api/http'
import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'
import { useIsStaff } from '../hooks/useIsStaff'
import { effectivePrice, formatPrice } from '../lib/format'

type Form = {
  first_name: string
  last_name: string
  phone: string
  email: string
  city: string
  address: string
}

const EMPTY: Form = {
  first_name: '',
  last_name: '',
  phone: '',
  email: '',
  city: '',
  address: '',
}

export function CheckoutPage() {
  const { t } = useTranslation('cart')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { items, totalQuantity, totalPrice, isLoading: cartLoading } = useCart()
  const { user, refreshUser } = useAuth()
  const isStaff = useIsStaff()
  const checkout = useCheckout()

  const [form, setForm] = useState<Form>(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const [applyBonuses, setApplyBonuses] = useState(false)

  // Pre-fill from the saved profile for logged-in buyers — without clobbering
  // anything they've already typed.
  useEffect(() => {
    if (!user) return
    let active = true
    getProfile()
      .then((res) => {
        if (!active) return
        const p = res.data
        setForm((prev) => ({
          first_name: prev.first_name || p.first_name,
          last_name: prev.last_name || p.last_name,
          phone: prev.phone || p.phone_number,
          email: prev.email || p.email,
          city: prev.city || p.city,
          address: prev.address || p.delivery_address,
        }))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [user])

  const activeItems = items.filter((item) => item.quantity > 0)

  // Bonus spending — mirrors the backend cap (which re-clamps authoritatively):
  // 75% of the subtotal at ≥500 UAH, else 50%, and never more than the balance.
  const subtotal = Number(totalPrice)
  const balance = user?.bonus_balance ?? 0
  const maxApplicable = Math.min(
    Math.floor(subtotal * (subtotal >= 500 ? 0.75 : 0.5)),
    balance,
  )
  const canUseBonuses = !!user && maxApplicable > 0
  const appliedBonuses = canUseBonuses && applyBonuses ? maxApplicable : 0
  const dueTotal = subtotal - appliedBonuses
  const earnPreview = activeItems.reduce(
    (sum, item) => sum + item.product.bonus_amount * item.quantity,
    0,
  )

  const set = (key: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }))

  // Staff can't place orders — the checkout page is off-limits.
  if (isStaff) return <Navigate to="/" replace />

  // Don't flash "cart is empty" while the cart is still being fetched.
  if (cartLoading) {
    return (
      <div className="mx-auto max-w-2xl p-6">
        <h1 className="mb-4 text-2xl font-bold text-gray-900">{t('checkout.title')}</h1>
        <div className="rounded-lg border border-gray-200 p-8 text-center">
          <p className="text-gray-500">{t('page.loading')}</p>
        </div>
      </div>
    )
  }

  if (totalQuantity === 0) {
    return (
      <div className="mx-auto max-w-2xl p-6">
        <h1 className="mb-4 text-2xl font-bold text-gray-900">{t('checkout.title')}</h1>
        <div className="rounded-lg border border-gray-200 p-8 text-center">
          <p className="text-gray-500">{t('drawer.empty')}</p>
          <Link to="/" className="mt-4 inline-block text-sm font-medium text-gray-700 hover:text-gray-900">
            {t('page.backToShop')}
          </Link>
        </div>
      </div>
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    checkout
      .mutateAsync({ data: { ...form, applied_bonuses: appliedBonuses } })
      .then((response) => {
        queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() })
        refreshUser() // bonus balance just changed
        navigate(`/order-success/${response.data.id}`)
      })
      .catch(() => {
        setError(t('checkout.error'))
      })
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-6xl p-6">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">{t('checkout.title')}</h1>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Left — form */}
        <div className="flex flex-col gap-8 lg:col-span-2">
          <fieldset className="rounded-lg border border-gray-200 p-5">
            <legend className="px-2 text-sm font-semibold text-gray-900">
              {t('checkout.contact')}
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('checkout.firstName')} required value={form.first_name} onChange={set('first_name')} />
              <Field label={t('checkout.lastName')} required value={form.last_name} onChange={set('last_name')} />
              <Field
                label={t('checkout.phone')}
                type="tel"
                required
                pattern="^\+?[0-9\s\-()]{10,}$"
                placeholder="+380 XX XXX XX XX"
                value={form.phone}
                onChange={set('phone')}
              />
              <Field
                label="Email"
                type="email"
                required
                placeholder="you@example.com"
                value={form.email}
                onChange={set('email')}
              />
            </div>
          </fieldset>

          <fieldset className="rounded-lg border border-gray-200 p-5">
            <legend className="px-2 text-sm font-semibold text-gray-900">{t('checkout.delivery')}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('checkout.city')} required value={form.city} onChange={set('city')} />
              <Field
                label={t('checkout.address')}
                required
                value={form.address}
                onChange={set('address')}
              />
            </div>
          </fieldset>
        </div>

        {/* Right — order summary */}
        <aside className="lg:col-span-1">
          <div className="sticky top-24 rounded-lg border border-gray-200 p-5">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">{t('checkout.yourOrder')}</h2>
            <ul className="mb-4 flex flex-col gap-3">
              {activeItems.map((item) => {
                const imageUrl = productImageUrl(item.product.image)
                return (
                  <li key={item.id} className="flex items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded border border-gray-200 bg-gray-50">
                      {imageUrl ? (
                        <img src={imageUrl} alt={item.product.title} className="h-full w-full object-cover" />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-sm text-gray-900">{item.product.title}</p>
                      <p className="text-xs text-gray-500">
                        {item.quantity} × {formatPrice(String(effectivePrice(item.product)))}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-medium text-gray-900">
                      {formatPrice(String(effectivePrice(item.product) * item.quantity))}
                    </span>
                  </li>
                )
              })}
            </ul>

            {/* Use bonuses */}
            {canUseBonuses && (
              <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 p-3">
                <p className="text-sm font-semibold text-amber-800">
                  {t('checkout.useBonuses')}
                </p>
                <p className="mt-0.5 text-xs text-amber-700">
                  {t('checkout.bonusBalance', { balance, max: maxApplicable })}
                </p>
                <button
                  type="button"
                  onClick={() => setApplyBonuses((v) => !v)}
                  className={`mt-2 w-full rounded-md px-3 py-1.5 text-sm font-semibold transition ${
                    applyBonuses
                      ? 'bg-white text-amber-800 ring-1 ring-amber-300 hover:bg-amber-100'
                      : 'bg-amber-500 text-white hover:bg-amber-600'
                  }`}
                >
                  {applyBonuses
                    ? t('common:cancel')
                    : t('checkout.applyBonuses', { count: maxApplicable })}
                </button>
              </div>
            )}

            {/* Upsell hint */}
            {subtotal < 500 && (
              <p className="mb-4 rounded-md bg-gray-50 px-3 py-2 text-xs text-gray-500">
                {t('checkout.upsell', { amount: formatPrice(String(500 - subtotal)) })}
              </p>
            )}

            {/* Price breakdown */}
            <div className="mb-4 border-t border-gray-100 pt-4 text-sm">
              <div className="flex items-baseline justify-between py-0.5">
                <span className="text-gray-500">{t('subtotal')}</span>
                <span className="text-gray-900">{formatPrice(String(subtotal))}</span>
              </div>
              {appliedBonuses > 0 && (
                <div className="flex items-baseline justify-between py-0.5 text-amber-700">
                  <span>{t('paidWithBonuses')}</span>
                  <span>−{formatPrice(String(appliedBonuses))}</span>
                </div>
              )}
              <div className="mt-1 flex items-baseline justify-between border-t border-gray-100 pt-2">
                <span className="font-medium text-gray-700">{t('due')}</span>
                <span className="text-xl font-bold text-gray-900">
                  {formatPrice(String(dueTotal))}
                </span>
              </div>
            </div>

            {/* Earned preview — bonuses aren't earned on an order that spends them */}
            {appliedBonuses > 0 ? (
              <p className="mb-4 text-xs text-gray-500">
                {t('checkout.noEarnWithBonuses')}
              </p>
            ) : (
              earnPreview > 0 && (
                <p className="mb-4 text-xs text-gray-500">
                  {t('checkout.earnPreview')}{' '}
                  <span className="font-semibold text-amber-600">
                    {t('common:bonusPlus', { count: earnPreview })}
                  </span>
                </p>
              )
            )}

            {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={checkout.isPending}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {checkout.isPending && (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              )}
              {checkout.isPending ? t('checkout.processing') : t('checkout.submit')}
            </button>
          </div>
        </aside>
      </div>
    </form>
  )
}

function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-gray-500">{label}</span>
      <input
        {...props}
        className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-500 focus:outline-none"
      />
    </label>
  )
}
