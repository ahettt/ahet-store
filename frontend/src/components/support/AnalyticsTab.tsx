import { useTranslation } from 'react-i18next'
import {
  useLeadAnalytics,
  useOperatorAnalytics,
} from '../../api/generated/analytics/analytics'
import { formatPrice } from '../../lib/format'
import { IconCart, IconCheck, IconEye, IconFlame, IconWarning } from './icons'

// The Team Lead sees full financials + low-stock; Operators see only their own
// KPIs and a trending-products cheat sheet (no revenue — least privilege).
export function AnalyticsTab({ isOwner }: { isOwner: boolean }) {
  return isOwner ? <LeadDashboard /> : <OperatorDashboard />
}

function Stat({ label, value, hint, danger }: { label: React.ReactNode; value: string | number; hint?: string; danger?: boolean }) {
  return (
    <div className={`rounded-lg border px-4 py-3 ${danger ? 'border-red-200 bg-red-50' : 'border-gray-200 bg-white'}`}>
      <p className={`text-2xl font-bold ${danger ? 'text-red-700' : 'text-gray-900'}`}>{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
      {hint && <p className="text-[11px] text-gray-400">{hint}</p>}
    </div>
  )
}

function LeadDashboard() {
  const { t } = useTranslation('support')
  const { data, isLoading } = useLeadAnalytics({ query: { refetchInterval: 30000 } })
  const d = data?.data
  if (isLoading || !d) return <p className="text-sm text-gray-400">{t('loading')}</p>

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={t('analytics.revenueTotal')} value={formatPrice(d.total_revenue)} />
        <Stat label={t('analytics.revenueMonth')} value={formatPrice(d.month_revenue)} />
        <Stat label={t('analytics.averageOrder')} value={formatPrice(d.average_order_value)} />
        <Stat label={t('analytics.orders')} value={d.orders_count} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top products */}
        <div className="rounded-lg border border-gray-200 p-4">
          <h3 className="mb-3 text-sm font-semibold text-gray-900">{t('analytics.topSales')}</h3>
          {d.top_products.length === 0 ? (
            <p className="text-sm text-gray-400">{t('analytics.noSales')}</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {d.top_products.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="truncate text-gray-900">{p.title}</span>
                  <span className="shrink-0 text-gray-500">
                    {t('analytics.unitsSold', { count: p.quantity_sold })} · {formatPrice(p.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* SLA */}
        <div className="rounded-lg border border-gray-200 p-4">
          <h3 className="mb-3 text-sm font-semibold text-gray-900">{t('analytics.slaTitle')}</h3>
          <div className="grid grid-cols-2 gap-3">
            <Stat label={t('analytics.open')} value={d.sla.open_tickets} />
            <Stat label={t('analytics.closed')} value={d.sla.closed_tickets} />
            <Stat label={t('analytics.overdue')} value={d.sla.overdue_tickets} danger={d.sla.overdue_tickets > 0} />
            <Stat label={t('analytics.satisfaction')} value={d.sla.satisfaction_rate == null ? '—' : `${d.sla.satisfaction_rate}%`} />
          </div>
        </div>
      </div>

      {/* Low stock */}
      <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-4">
        <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-amber-800">
          <IconWarning /> {t('analytics.lowStock')}
        </h3>
        {d.low_stock.length === 0 ? (
          <p className="text-sm text-gray-500">{t('analytics.allStocked')}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {d.low_stock.map((p) => (
              <li key={p.id} className="rounded-md bg-white px-3 py-1.5 text-sm ring-1 ring-amber-200">
                {p.title} · <span className="font-semibold text-red-600">{t('analytics.unitsLeft', { count: p.stock })}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function OperatorDashboard() {
  const { t } = useTranslation('support')
  const { data, isLoading } = useOperatorAnalytics({ query: { refetchInterval: 30000 } })
  const d = data?.data
  if (isLoading || !d) return <p className="text-sm text-gray-400">{t('loading')}</p>

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-3 text-sm font-semibold text-gray-900">{t('analytics.myStats')}</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label={t('analytics.closedTickets')} value={d.closed_tickets} />
          <Stat label={t('analytics.commentsResolved')} value={d.comments_resolved} />
          <Stat
            label={t('analytics.avgResolution')}
            value={d.avg_resolution_hours == null ? '—' : t('analytics.hours', { count: d.avg_resolution_hours })}
          />
          <Stat label={t('analytics.satisfaction')} value={d.satisfaction_rate == null ? '—' : `${d.satisfaction_rate}%`} />
        </div>
      </div>

      <div className="rounded-lg border border-gray-200 p-4">
        <h3 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-gray-900">
          <IconFlame className="h-4 w-4 text-orange-500" /> {t('analytics.trending')}
        </h3>
        <p className="mb-3 text-xs text-gray-500">{t('analytics.trendingHint')}</p>
        <ol className="space-y-2">
          {d.trending_products.map((p, i) => (
            <li key={p.id} className="flex items-center justify-between rounded-md bg-gray-50 px-3 py-2 text-sm">
              <span className="min-w-0 truncate text-gray-900">
                <span className="mr-1">{i + 1}.</span>
                {p.title}
              </span>
              <span className="flex shrink-0 items-center gap-2 text-xs text-gray-400">
                <span className="inline-flex items-center gap-0.5" title={t('analytics.views')}>
                  <IconEye className="h-3.5 w-3.5" /> {p.views_count}
                </span>
                <span className="inline-flex items-center gap-0.5" title={t('analytics.cartAdds')}>
                  <IconCart className="h-3.5 w-3.5" /> {p.cart_adds_count}
                </span>
                <span className="inline-flex items-center gap-0.5" title={t('analytics.purchases')}>
                  <IconCheck className="h-3.5 w-3.5" /> {p.purchases_count}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
