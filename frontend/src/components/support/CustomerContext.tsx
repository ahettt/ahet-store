import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import {
  getGetTicketQueryKey,
  useAssignTag,
  useBlockUser,
  useListTags,
  useRemoveTag,
  useTicketCustomerOrders,
  useUnblockUser,
} from '../../api/generated/support/support'
import type { CustomerTagOut } from '../../api/generated/onlineStoreAPI.schemas'
import { formatPrice } from '../../lib/format'
import { IconBan } from './icons'

function relativeTime(iso: string, t: TFunction<'support'>): string {
  const diffMin = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (diffMin < 1) return t('customer.justNow')
  if (diffMin < 60) return t('customer.minutesAgo', { count: diffMin })
  const h = Math.round(diffMin / 60)
  if (h < 24) return t('customer.hoursAgo', { count: h })
  return t('customer.daysAgo', { count: Math.round(h / 24) })
}

// Labels live in the 'support' dictionary under customer.orderStatus.<status>.
const ORDER_STATUSES = new Set(['new', 'processing', 'shipped', 'delivered', 'cancelled'])

// Staff-only context beside the conversation: customer karma tags (add/remove
// from the shared vocabulary) + recent orders, so the agent has full context.
export function CustomerContext({
  ticketId,
  userId,
  tags,
  supportId,
  lastSeen,
  device,
  online = false,
  isOwner = false,
  blocked = false,
}: {
  ticketId: number
  userId: number
  tags: CustomerTagOut[]
  supportId?: string | null
  lastSeen?: string | null
  device?: string
  online?: boolean
  isOwner?: boolean
  blocked?: boolean
}) {
  const { t } = useTranslation('support')
  const queryClient = useQueryClient()
  const { data, isLoading } = useTicketCustomerOrders(ticketId)
  const orders = data?.data ?? []

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getGetTicketQueryKey(ticketId) })
  const vocab = useListTags()
  const assign = useAssignTag({ mutation: { onSuccess: invalidate } })
  const remove = useRemoveTag({ mutation: { onSuccess: invalidate } })
  const blockUser = useBlockUser({ mutation: { onSuccess: invalidate } })
  const unblockUser = useUnblockUser({ mutation: { onSuccess: invalidate } })

  const [picking, setPicking] = useState(false)
  const assignedIds = new Set(tags.map((tag) => tag.id))
  const available = (vocab.data?.data ?? []).filter((tag) => !assignedIds.has(tag.id))

  return (
    <aside className="space-y-4">
      {supportId && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
          <p className="text-xs text-gray-500">{t('customer.customerId')}</p>
          <p className="font-mono text-sm font-semibold text-gray-900">{supportId}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
            <span className={`h-2 w-2 rounded-full ${online ? 'bg-emerald-500' : 'bg-gray-300'}`} />
            {online
              ? t('customer.online')
              : lastSeen
                ? t('customer.lastSeen', { time: relativeTime(lastSeen, t) })
                : t('customer.noData')}
            {device && <span>· {device}</span>}
          </p>
        </div>
      )}
      {blocked && (
        <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          <IconBan className="h-3.5 w-3.5" /> {t('customer.blocked')}
        </div>
      )}
      {/* Karma tags */}
      <div className="rounded-lg border border-gray-200 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">{t('customer.tags')}</p>
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag.id}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold text-white"
              style={{ backgroundColor: tag.color }}
            >
              {tag.label}
              <button
                type="button"
                onClick={() => remove.mutate({ userId, tagId: tag.id })}
                aria-label={t('customer.removeTag', { label: tag.label })}
                className="opacity-80 hover:opacity-100"
              >
                ×
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() => setPicking((v) => !v)}
            className="rounded-full border border-dashed border-gray-300 px-2 py-0.5 text-xs text-gray-500 hover:bg-gray-50"
          >
            {t('customer.addTag')}
          </button>
        </div>
        {picking && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {available.length === 0 ? (
              <span className="text-xs text-gray-400">{t('customer.noTags')}</span>
            ) : (
              available.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => {
                    assign.mutate({ userId, data: { tag_id: tag.id } })
                    setPicking(false)
                  }}
                  className="rounded-full px-2 py-0.5 text-xs font-medium text-white"
                  style={{ backgroundColor: tag.color }}
                >
                  {tag.label}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Recent orders */}
      <div className="rounded-lg border border-gray-200 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">{t('customer.recentOrders')}</p>
        {isLoading ? (
          <p className="text-sm text-gray-400">{t('loading')}</p>
        ) : orders.length === 0 ? (
          <p className="text-sm text-gray-400">{t('customer.noOrders')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {orders.map((o) => (
              <li key={o.id} className="rounded-md bg-gray-50 px-3 py-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-gray-900">{t('customer.orderNumber', { id: o.id })}</span>
                  <span className="text-xs text-gray-500">
                    {ORDER_STATUSES.has(o.status) ? t(`customer.orderStatus.${o.status}`) : o.status}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>{t('customer.items', { count: o.item_count })}</span>
                  <span>{formatPrice(o.total_price)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Moderation (Owner only) */}
      {isOwner && (
        <div className="rounded-lg border border-gray-200 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">{t('customer.moderation')}</p>
          {blocked ? (
            <button
              type="button"
              onClick={() => unblockUser.mutate({ userId })}
              className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
            >
              {t('customer.unblock')}
            </button>
          ) : (
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => blockUser.mutate({ userId, data: { permanent: false, days: 7 } })}
                className="w-full rounded-md border border-amber-300 px-3 py-1.5 text-xs font-medium text-amber-700 transition hover:bg-amber-50"
              >
                {t('customer.block7Days')}
              </button>
              <button
                type="button"
                onClick={() => blockUser.mutate({ userId, data: { permanent: true, days: 0 } })}
                className="w-full rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50"
              >
                {t('customer.blockForever')}
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  )
}
