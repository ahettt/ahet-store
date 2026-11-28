import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { useListAuditLog } from '../../api/generated/support/support'
import type { AuditLogOut } from '../../api/generated/onlineStoreAPI.schemas'
import { currentLocale } from '../../i18n'

// Owner-only (superuser) history of powerful staff actions. Action labels live
// in the 'support' dictionary under audit.actions.<action_type>.
const KNOWN_ACTIONS = new Set([
  'impersonate_start',
  'impersonate_end',
  'tag_add',
  'tag_remove',
  'grant_bonuses',
  'cancel_bonuses',
  'generate_coupon',
  'close_ticket',
  'block_user',
  'unblock_user',
  'block_staff',
  'unblock_staff',
])

function summarize(a: AuditLogOut, t: TFunction<'support'>): string {
  const m = a.meta || {}
  if (a.action_type === 'grant_bonuses') return t('audit.bonuses', { count: Number(m.amount) || 0 })
  if (a.action_type === 'generate_coupon') return `${m.code} (${m.percent}%)`
  if (a.action_type === 'tag_add' || a.action_type === 'tag_remove') return String(m.tag ?? '')
  return ''
}

export function AuditLogTab() {
  const { t } = useTranslation('support')
  const { data, isLoading } = useListAuditLog({ query: { refetchInterval: 10000 } })
  const rows = data?.data ?? []

  if (isLoading) return <p className="text-sm text-gray-400">{t('loading')}</p>
  if (rows.length === 0) {
    return <p className="text-sm text-gray-400">{t('audit.empty')}</p>
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-gray-100 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
          <tr>
            <th className="px-4 py-2">{t('audit.columns.time')}</th>
            <th className="px-4 py-2">{t('audit.columns.admin')}</th>
            <th className="px-4 py-2">{t('audit.columns.action')}</th>
            <th className="px-4 py-2">{t('audit.columns.customer')}</th>
            <th className="px-4 py-2">{t('audit.columns.details')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((a) => (
            <tr key={a.id}>
              <td className="whitespace-nowrap px-4 py-2 text-xs text-gray-500">
                {new Date(a.created_at).toLocaleString(currentLocale())}
              </td>
              <td className="px-4 py-2 font-medium text-gray-900">{a.admin_username}</td>
              <td className="px-4 py-2 text-gray-700">
                {KNOWN_ACTIONS.has(a.action_type) ? t(`audit.actions.${a.action_type}`) : a.action_type}
              </td>
              <td className="px-4 py-2 text-gray-500">{a.target_username ?? '—'}</td>
              <td className="px-4 py-2 text-gray-500">{summarize(a, t)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
