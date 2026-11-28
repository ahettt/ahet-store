import { useTranslation } from 'react-i18next'
import { useMySupportMetrics } from '../../api/generated/support/support'

// The logged-in staff member's own (private) performance snapshot. Scores are
// never shown to customers — only here and to superusers in the Django admin.
export function MetricsCard() {
  const { t } = useTranslation('support')
  const { data } = useMySupportMetrics()
  const m = data?.data
  if (!m) return null

  const rate = m.positive_rate == null ? '—' : `${m.positive_rate}%`

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Stat label={t('metrics.closedTickets')} value={m.resolved_tickets} />
      <Stat label={t('metrics.commentsResolved')} value={m.comments_resolved} />
      <Stat
        label={t('metrics.positiveRatings')}
        value={rate}
        hint={m.ratings_total ? `${m.ratings_positive}/${m.ratings_total}` : t('metrics.noRatings')}
      />
      <Stat label={t('metrics.totalRatings')} value={m.ratings_total} />
    </div>
  )
}

function Stat({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-4 py-3">
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
      {hint && <p className="text-[11px] text-gray-400">{hint}</p>}
    </div>
  )
}
