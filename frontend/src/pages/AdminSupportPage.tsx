import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import {
  getGetTicketQueryKey,
  getListTicketsQueryKey,
  renderMacroForTicket,
  useAssignTicket,
  useCancelBonus,
  useCloseTicket,
  useGetTicket,
  useImpersonateUser,
  useListApprovals,
  useListMacros,
  useListStaff,
  useListTickets,
  useReplyTicket,
  useSetOperatorStatus,
  useSetPriority,
  useTicketAction,
  useTicketPresence,
} from '../api/generated/support/support'
import { AnalyticsTab } from '../components/support/AnalyticsTab'
import { ProductsTab } from '../components/support/ProductsTab'
import { ApprovalsTab } from '../components/support/ApprovalsTab'
import { AuditLogTab } from '../components/support/AuditLogTab'
import { CustomerContext } from '../components/support/CustomerContext'
import { MacrosTab } from '../components/support/MacrosTab'
import { MetricsCard } from '../components/support/MetricsCard'
import { StaffTable } from '../components/support/StaffTable'
import { TaggedCommentsTab } from '../components/support/TaggedCommentsTab'
import {
  IconAlert,
  IconBolt,
  IconBox,
  IconChart,
  IconGift,
  IconLock,
  IconUser,
} from '../components/support/icons'
import { useAuth } from '../hooks/useAuth'
import { startImpersonation } from '../lib/impersonation'
import { roleLabel } from '../lib/roles'

// Labels come from the 'support' dictionary (priority.<key>); only styling lives here.
const PRIORITY_META: Record<string, { cls: string; dot: string }> = {
  low: { cls: 'border-gray-300 bg-gray-100 text-gray-600', dot: 'bg-gray-400' },
  normal: { cls: 'border-gray-300 bg-white text-gray-600', dot: 'bg-gray-300' },
  high: { cls: 'border-orange-300 bg-orange-100 text-orange-700', dot: 'bg-orange-500' },
  urgent: { cls: 'border-red-300 bg-red-100 text-red-700', dot: 'bg-red-500' },
}

// Keys into support:quickReplies; translated at render time.
const QUICK_REPLY_KEYS = ['askOrder', 'forwarded', 'resolved'] as const

type Tab = 'chats' | 'comments' | 'macros' | 'audit' | 'staff' | 'approvals' | 'analytics' | 'products'

export function AdminSupportPage() {
  const { t } = useTranslation('support')
  const navigate = useNavigate()
  const { user, isLoading } = useAuth()
  const [tab, setTab] = useState<Tab>('chats')

  useEffect(() => {
    if (isLoading) return
    if (!user) navigate('/login')
    else if (!user.is_staff) navigate('/')
  }, [isLoading, user, navigate])

  if (isLoading || !user?.is_staff) {
    return <p className="p-6 text-gray-500">{t('loading')}</p>
  }

  const isOwner = !!user.is_superuser

  return <Workspace isOwner={isOwner} user={user} tab={tab} setTab={setTab} />
}

function Workspace({
  isOwner,
  user,
  tab,
  setTab,
}: {
  isOwner: boolean
  user: { is_superuser?: boolean; is_staff?: boolean }
  tab: Tab
  setTab: (t: Tab) => void
}) {
  const { t } = useTranslation('support')
  // Owner-only: count of pending approvals for the tab badge.
  const approvalsQuery = useListApprovals({
    query: { enabled: isOwner, refetchInterval: isOwner ? 8000 : false },
  })
  const pendingCount = approvalsQuery.data?.data.length ?? 0

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="mb-4 flex items-center gap-2">
        <h1 className="text-2xl font-bold text-gray-900">{t('page.title')}</h1>
        <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-white">
          {roleLabel(user)}
        </span>
        <StatusToggle />
        <Link to="/account" className="text-sm text-gray-500 hover:text-gray-900">
          {t('page.backToAccount')}
        </Link>
      </div>

      <div className="mb-5">
        <MetricsCard />
      </div>

      <div className="mb-4 flex gap-1 border-b border-gray-200">
        <TabButton active={tab === 'analytics'} onClick={() => setTab('analytics')}>
          <IconChart /> {t('page.tabs.analytics')}
        </TabButton>
        <TabButton active={tab === 'products'} onClick={() => setTab('products')}>
          <IconBox /> {t('page.tabs.products')}
        </TabButton>
        <TabButton active={tab === 'chats'} onClick={() => setTab('chats')}>{t('page.tabs.chats')}</TabButton>
        <TabButton active={tab === 'comments'} onClick={() => setTab('comments')}>{t('page.tabs.comments')}</TabButton>
        <TabButton active={tab === 'macros'} onClick={() => setTab('macros')}>{t('page.tabs.macros')}</TabButton>
        {isOwner && (
          <TabButton active={tab === 'approvals'} onClick={() => setTab('approvals')}>
            {t('page.tabs.approvals')}{pendingCount > 0 ? ` (${pendingCount})` : ''}{' '}
            <IconLock className="h-3.5 w-3.5 text-gray-400" title={t('page.tabs.ownerOnly')} />
          </TabButton>
        )}
        {isOwner && (
          <TabButton active={tab === 'staff'} onClick={() => setTab('staff')}>
            {t('page.tabs.staff')}{' '}
            <IconLock className="h-3.5 w-3.5 text-gray-400" title={t('page.tabs.ownerOnly')} />
          </TabButton>
        )}
        {isOwner && (
          <TabButton active={tab === 'audit'} onClick={() => setTab('audit')}>
            {t('page.tabs.audit')}{' '}
            <IconLock className="h-3.5 w-3.5 text-gray-400" title={t('page.tabs.ownerOnly')} />
          </TabButton>
        )}
      </div>

      {tab === 'analytics' && <AnalyticsTab isOwner={isOwner} />}
      {tab === 'products' && <ProductsTab canEditPrice={isOwner} />}
      {tab === 'chats' && <ChatsTab isOwner={isOwner} />}
      {tab === 'comments' && <TaggedCommentsTab />}
      {tab === 'macros' && <MacrosTab />}
      {tab === 'approvals' && isOwner && <ApprovalsTab />}
      {tab === 'staff' && isOwner && <StaffTable />}
      {tab === 'audit' && isOwner && <AuditLogTab />}
    </div>
  )
}

function AssignControl({
  ticketId,
  assignedName,
  isOwner,
  onDone,
}: {
  ticketId: number
  assignedName: string | null
  isOwner: boolean
  onDone: () => void
}) {
  const { t } = useTranslation('support')
  const assign = useAssignTicket({ mutation: { onSuccess: onDone } })
  const staffQuery = useListStaff({ query: { enabled: isOwner } })
  const operators = (staffQuery.data?.data ?? []).filter((s) => s.role === 'operator' && s.is_active)

  return (
    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
      <span className="text-gray-500">
        {assignedName ? (
          <>
            {t('assign.assigned')} <strong className="text-gray-800">{assignedName}</strong>
          </>
        ) : (
          t('assign.unassigned')
        )}
      </span>
      <button
        type="button"
        onClick={() => assign.mutate({ ticketId, data: {} })}
        className="rounded border border-gray-300 px-2 py-0.5 text-gray-600 hover:bg-gray-50"
      >
        {t('assign.takeIt')}
      </button>
      {isOwner && operators.length > 0 && (
        <select
          value=""
          onChange={(e) => {
            const id = Number(e.target.value)
            if (id) assign.mutate({ ticketId, data: { operator_id: id } })
            e.currentTarget.value = ''
          }}
          className="rounded border border-gray-300 px-1 py-0.5 text-gray-600"
        >
          <option value="">{t('assign.assignTo')}</option>
          {operators.map((o) => (
            <option key={o.id} value={o.id}>{o.name}</option>
          ))}
        </select>
      )}
    </div>
  )
}

function StatusToggle() {
  const { t } = useTranslation('support')
  const { user, refreshUser } = useAuth()
  const setStatus = useSetOperatorStatus()
  const away = user?.operator_status === 'away'
  const toggle = async () => {
    await setStatus.mutateAsync({ data: { status: away ? 'online' : 'away' } }).catch(() => {})
    refreshUser()
  }
  return (
    <button
      type="button"
      onClick={toggle}
      className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-3 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
      title={t('status.toggleTitle')}
    >
      <span className={`h-2 w-2 rounded-full ${away ? 'bg-gray-300' : 'bg-emerald-500'}`} />
      {away ? t('status.away') : t('status.online')}
    </button>
  )
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-4 py-2 text-sm font-medium transition ${
        active ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-800'
      }`}
    >
      {children}
    </button>
  )
}

function ChatsTab({ isOwner }: { isOwner: boolean }) {
  const { t } = useTranslation('support')
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { refreshUser } = useAuth()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [search, setSearch] = useState('')
  const [text, setText] = useState('')
  const [internalMode, setInternalMode] = useState(false)
  const [actionMsg, setActionMsg] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const lastTypingRef = useRef(0)

  const ticketsQuery = useListTickets(
    { archived: showArchived },
    { query: { refetchInterval: 5000 } },
  )
  const ticketQuery = useGetTicket(selectedId ?? 0, {
    query: { enabled: selectedId != null, refetchInterval: selectedId != null ? 4000 : false },
  })
  const macrosQuery = useListMacros({ query: { enabled: selectedId != null } })

  const invalidate = () => {
    if (selectedId != null) queryClient.invalidateQueries({ queryKey: getGetTicketQueryKey(selectedId) })
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() })
  }
  const replyMutation = useReplyTicket({ mutation: { onSuccess: invalidate } })
  const closeMutation = useCloseTicket({ mutation: { onSuccess: invalidate } })
  const actionMutation = useTicketAction({
    mutation: {
      onSuccess: (res) => {
        invalidate()
        const pending = res.data.pending
        setActionMsg(pending ? t('chats.actionPending') : t('chats.actionDone'))
        setTimeout(() => setActionMsg(null), 4000)
      },
    },
  })
  const cancelBonusMutation = useCancelBonus({ mutation: { onSuccess: invalidate } })
  const priorityMutation = useSetPriority({ mutation: { onSuccess: invalidate } })
  const presenceMutation = useTicketPresence()
  const impersonateMutation = useImpersonateUser()

  const allTickets = ticketsQuery.data?.data ?? []
  const q = search.trim().toLowerCase()
  const tickets = q
    ? allTickets.filter(
        (tk) =>
          tk.user_username.toLowerCase().includes(q) ||
          (tk.support_id ?? '').toLowerCase().includes(q) ||
          (tk.assigned_to ?? '').toLowerCase().includes(q),
      )
    : allTickets
  const ticket = ticketQuery.data?.data
  const messages = ticket?.messages ?? []
  const isClosed = ticket?.status === 'closed'
  const viewers = ticket?.viewers ?? []
  const macros = macrosQuery.data?.data ?? []

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages.length, selectedId])

  // Opening a ticket marks its messages read on the server; refresh the queue so
  // the unread badge clears right away instead of after the next poll.
  useEffect(() => {
    if (selectedId == null) return
    const timer = setTimeout(
      () => queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() }),
      600,
    )
    return () => clearTimeout(timer)
  }, [selectedId, queryClient])

  const onType = (value: string) => {
    setText(value)
    // Throttle "typing" heartbeats so collision detection isn't spammed.
    const now = Date.now()
    if (selectedId != null && value && now - lastTypingRef.current > 2500) {
      lastTypingRef.current = now
      presenceMutation.mutate({ ticketId: selectedId, data: { state: 'typing' } })
    }
  }

  const reply = async () => {
    const trimmed = text.trim()
    if (!trimmed || selectedId == null || replyMutation.isPending) return
    setText('')
    try {
      await replyMutation.mutateAsync({
        ticketId: selectedId,
        data: { text: trimmed, is_internal: internalMode },
      })
    } catch {
      setText(trimmed)
    }
  }

  const insertMacro = async (macroId: number) => {
    if (selectedId == null) return
    try {
      const res = await renderMacroForTicket(macroId, { ticket_id: selectedId })
      setText(res.data.content)
    } catch {
      /* ignore */
    }
  }

  const impersonate = async () => {
    if (!ticket) return
    try {
      const res = await impersonateMutation.mutateAsync({ userId: ticket.user_id })
      startImpersonation(res.data.access, res.data.target_name)
      await refreshUser()
      navigate('/')
    } catch {
      /* ignore */
    }
  }

  const typingViewer = viewers.find((v) => v.state === 'typing')
  const anyViewer = viewers[0]

  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_1fr_16rem]">
      {/* Ticket list */}
      <aside className="rounded-lg border border-gray-200">
        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            {showArchived ? t('chats.archive') : t('chats.tickets')}
          </span>
          <button
            type="button"
            onClick={() => { setShowArchived((v) => !v); setSelectedId(null) }}
            className="text-xs font-medium text-gray-500 hover:text-gray-900"
          >
            {showArchived ? t('chats.backToActive') : t('chats.archive')}
          </button>
        </div>
        <div className="border-b border-gray-100 p-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('chats.searchPlaceholder')}
            className="w-full rounded-md border border-gray-200 px-2.5 py-1.5 text-xs focus:border-gray-400 focus:outline-none"
          />
        </div>
        <ul className="max-h-[32rem] divide-y divide-gray-100 overflow-y-auto">
          {tickets.length === 0 && <li className="px-4 py-6 text-center text-sm text-gray-400">{t('chats.empty')}</li>}
          {tickets.map((tk) => (
            <li key={tk.id}>
              <button
                type="button"
                onClick={() => setSelectedId(tk.id)}
                className={`flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition ${
                  selectedId === tk.id ? 'bg-gray-100' : 'hover:bg-gray-50'
                }`}
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate text-sm font-medium text-gray-900">
                    {tk.priority && tk.priority !== 'normal' && (
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${PRIORITY_META[tk.priority]?.dot ?? 'bg-gray-300'}`}
                        title={t('priority.tooltip', {
                          label: PRIORITY_META[tk.priority] ? t(`priority.${tk.priority}`) : tk.priority,
                        })}
                      />
                    )}
                    {tk.is_overdue && (
                      <IconAlert className="h-4 w-4 text-red-600" title={t('chats.overdueSla')} />
                    )}
                    <span className="truncate">{tk.user_username}</span>
                  </p>
                  <p className="flex items-center gap-1 truncate text-xs text-gray-400">
                    {tk.support_id && <span className="font-mono">{tk.support_id}</span>}
                    {tk.assigned_to && (
                      <span
                        className="inline-flex items-center gap-1"
                        title={t('chats.assignedTo', { name: tk.assigned_to })}
                      >
                        · <IconUser className="h-3 w-3" /> {tk.assigned_to}
                      </span>
                    )}
                  </p>
                </div>
                {(tk.unread_count ?? 0) > 0 && (
                  <span className="shrink-0 rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
                    {tk.unread_count}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Conversation */}
      <section className="flex h-[34rem] min-w-0 flex-col rounded-lg border border-gray-200">
        {selectedId == null ? (
          <div className="flex flex-1 items-center justify-center text-sm text-gray-400">
            {t('chats.selectTicket')}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-gray-900">
                  {ticket?.customer_name ?? '…'}
                  {ticket?.is_overdue && (
                    <IconAlert className="ml-1 h-4 w-4 align-[-2px] text-red-600" title={t('chats.overdue')} />
                  )}
                  {isClosed && (
                    <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">{t('chats.closed')}</span>
                  )}
                </p>
                {ticket?.customer_support_id && (
                  <p className="font-mono text-xs text-gray-400">{ticket.customer_support_id}</p>
                )}
                {anyViewer && (
                  <p className="text-xs text-amber-600">
                    {typingViewer
                      ? t('chats.typing', { name: typingViewer.staff_name })
                      : t('chats.viewing', { name: anyViewer.staff_name })}
                  </p>
                )}
                <AssignControl
                  ticketId={selectedId}
                  assignedName={ticket?.assigned_to_name ?? null}
                  isOwner={isOwner}
                  onDone={invalidate}
                />
              </div>
              <div className="flex shrink-0 items-start gap-2">
                <select
                  value={ticket?.priority ?? 'normal'}
                  onChange={(e) => priorityMutation.mutate({ ticketId: selectedId, data: { priority: e.target.value } })}
                  className={`rounded-md border px-2 py-1 text-xs font-semibold focus:outline-none ${PRIORITY_META[ticket?.priority ?? 'normal']?.cls ?? ''}`}
                  title={t('priority.label')}
                >
                  {Object.keys(PRIORITY_META).map((key) => (
                    <option key={key} value={key}>{t(`priority.${key}`)}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={impersonate}
                  disabled={impersonateMutation.isPending}
                  className="rounded-md border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-600 transition hover:bg-gray-50 disabled:opacity-60"
                  title={t('chats.impersonateTitle')}
                >
                  {t('chats.impersonate')}
                </button>
                {!isClosed && (
                  <button
                    type="button"
                    onClick={() => closeMutation.mutateAsync({ ticketId: selectedId }).catch(() => {})}
                    disabled={closeMutation.isPending}
                    className="rounded-md border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-600 transition hover:bg-gray-50 disabled:opacity-60"
                  >
                    {t('chats.close')}
                  </button>
                )}
              </div>
            </div>

            <div ref={listRef} className="flex-1 space-y-2 overflow-y-auto bg-gray-50 px-4 py-3">
              {messages.map((m) => {
                if (m.is_system) {
                  const canCancel =
                    m.meta?.action === 'grant_bonuses' && !m.meta?.reversed
                  return (
                    <div key={m.id} className="flex flex-col items-center gap-0.5">
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-center text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                        {m.text}
                      </span>
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => cancelBonusMutation.mutate({ ticketId: selectedId, data: { message_id: m.id } })}
                          className="text-[11px] text-red-500 underline hover:text-red-700"
                        >
                          {t('chats.cancelBonus')}
                        </button>
                      )}
                    </div>
                  )
                }
                if (m.is_internal) {
                  return (
                    <div key={m.id} className="flex justify-end">
                      <div className="max-w-[75%] rounded-2xl rounded-br-sm bg-amber-100 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-300">
                        <p className="mb-0.5 flex items-center gap-1 text-xs font-semibold text-amber-700">
                          <IconLock className="h-3 w-3" /> {t('chats.internalNote')} · {m.sender_name}
                        </p>
                        <p className="whitespace-pre-wrap break-words">{m.text}</p>
                      </div>
                    </div>
                  )
                }
                const staff = m.from_staff
                return (
                  <div key={m.id} className={`flex ${staff ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${staff ? 'rounded-br-sm bg-gray-900 text-white' : 'rounded-bl-sm bg-white text-gray-900 ring-1 ring-gray-200'}`}>
                      <p className={`mb-0.5 text-xs font-semibold ${staff ? 'text-white/70' : 'text-gray-500'}`}>
                        {m.sender_name} · @{m.sender_username}
                      </p>
                      <p className="whitespace-pre-wrap break-words">{m.text}</p>
                    </div>
                  </div>
                )
              })}
              {messages.length === 0 && <p className="mt-6 text-center text-sm text-gray-400">{t('chats.noMessages')}</p>}
            </div>

            {/* Actionable chat (bonus gifts) */}
            <ActionBar
              onGrant={(amount) => actionMutation.mutate({ ticketId: selectedId, data: { type: 'grant_bonuses', amount } })}
              note={actionMsg}
            />

            {/* Unified quick-replies + macros: one horizontally-scrollable row */}
            <div className="flex min-w-0 gap-1.5 overflow-x-auto whitespace-nowrap px-2 py-1 scrollbar-hide">
              {QUICK_REPLY_KEYS.map((key) => {
                const q = t(`quickReplies.${key}`)
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setText(q)}
                    title={q}
                    className="shrink-0 rounded-full border border-gray-200 px-2.5 py-1 text-xs text-gray-600 transition hover:bg-gray-100"
                  >
                    {q.length > 30 ? `${q.slice(0, 30)}…` : q}
                  </button>
                )
              })}
              {macros.map((m) => (
                <button
                  key={`macro-${m.id}`}
                  type="button"
                  onClick={() => insertMacro(m.id)}
                  title={t('chats.macroTitle', { title: m.title })}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
                >
                  <IconBolt className="h-3 w-3" /> {m.title}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-1.5 px-3 pt-1 text-xs text-gray-600">
              <input
                type="checkbox"
                checked={internalMode}
                onChange={(e) => setInternalMode(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-gray-300 text-amber-600 focus:ring-amber-500"
              />
              {t('chats.internalToggle')}
            </label>
            <div className="flex items-center gap-2 p-2">
              <input
                value={text}
                onChange={(e) => onType(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    reply()
                  }
                }}
                placeholder={internalMode ? t('chats.internalPlaceholder') : t('chats.replyPlaceholder')}
                className={`min-w-0 flex-1 rounded-full border px-4 py-2 text-sm focus:outline-none ${
                  internalMode
                    ? 'border-amber-300 bg-amber-50 text-amber-900 focus:border-amber-400'
                    : 'border-gray-300 text-gray-900 focus:border-gray-500'
                }`}
              />
              <button
                type="button"
                onClick={reply}
                disabled={!text.trim() || replyMutation.isPending}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  internalMode ? 'bg-amber-600 hover:bg-amber-700' : 'bg-gray-900 hover:bg-gray-700'
                }`}
              >
                {internalMode ? t('chats.addNote') : t('chats.send')}
              </button>
            </div>
          </>
        )}
      </section>

      {/* Customer context */}
      <div>
        {selectedId != null && ticket && (
          <CustomerContext
            ticketId={selectedId}
            userId={ticket.user_id}
            tags={ticket.tags}
            supportId={ticket.customer_support_id}
            lastSeen={ticket.customer_last_seen}
            device={ticket.customer_device}
            online={ticket.customer_online}
            isOwner={isOwner}
            blocked={ticket.customer_blocked}
          />
        )}
      </div>
    </div>
  )
}

const MAX_BONUS = 5000

function ActionBar({
  onGrant,
  note,
}: {
  onGrant: (amount: number) => void
  note: string | null
}) {
  const { t } = useTranslation('support')
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')

  const submit = () => {
    const n = Math.min(parseInt(value, 10) || 0, MAX_BONUS)
    if (n <= 0) return
    onGrant(n)
    setValue('')
    setOpen(false)
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-t border-gray-100 px-2 pt-2">
      {note && <span className="w-full text-xs text-amber-600">{note}</span>}
      <button type="button" onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-200">
        <IconGift className="h-3.5 w-3.5" /> {t('actionBar.bonuses')}
      </button>
      {open && (
        <div className="flex items-center gap-1">
          <input
            autoFocus
            type="number"
            min={1}
            max={MAX_BONUS}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder={t('actionBar.amountPlaceholder', { max: MAX_BONUS })}
            className="w-28 rounded-md border border-gray-300 px-2 py-1 text-xs focus:outline-none"
          />
          <button type="button" onClick={submit} className="rounded-md bg-gray-900 px-2 py-1 text-xs font-semibold text-white hover:bg-gray-700">
            {t('actionBar.ok')}
          </button>
        </div>
      )}
    </div>
  )
}
