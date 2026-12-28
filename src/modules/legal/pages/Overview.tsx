import { useEffect, useMemo } from 'react'
import { addDays, format, parseISO } from 'date-fns'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  PenLine,
  RefreshCw,
  Send,
} from 'lucide-react'

import { Badge, Board, Button, Card, EmptyState, StatCard } from '@/components/ui'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { daysUntil, formatDate, formatMoney } from '@/core/utils'
import { useContractApprovals } from '@/modules/legal/approvals'
import {
  useContracts,
  useContractComments,
  useContractSignatories,
  useLegalApprovals,
  useContractRequests,
  type Contract,
} from '@/modules/legal/data'
import { daysToExpiry, daysToNotice, noticeDeadline } from '@/modules/legal/lib/dates'
import { migrateContracts } from '@/modules/legal/lib/migration'
import { visibleLegalContracts } from '@/modules/legal/lib/access'

interface AttentionItem {
  id: string
  contractId: string
  title: string
  kind: string
  dueDate?: string
  ownerId: string
  urgency: number
  tone: 'red' | 'orange' | 'blue' | 'purple'
}

const TERMINAL_STATUSES = new Set(['terminated', 'archived', 'expired', 'renewed', 'rejected'])

function isActiveContract(contract: Contract) {
  return ['active', 'expiring_soon'].includes(contract.status)
}

export default function Overview() {
  const contracts = useContracts((state) => state.items)
  const requests = useContractRequests((state) => state.items)
  const approvals = useContractApprovals((state) => state.items)
  const approvalSteps = useLegalApprovals((state) => state.items)
  const comments = useContractComments((state) => state.items)
  const signatories = useContractSignatories((state) => state.items)
  const currentUser = useCurrentUser()
  const canEdit = useCan('legal.edit')
  const navigate = useNavigate()
  const visibleContracts = useMemo(
    () => visibleLegalContracts(contracts, requests, currentUser.id, canEdit),
    [canEdit, contracts, currentUser.id, requests],
  )
  const visibleContractIds = useMemo(
    () => new Set(visibleContracts.map((contract) => contract.id)),
    [visibleContracts],
  )

  useEffect(() => {
    migrateContracts()
  }, [])

  const activeContracts = visibleContracts.filter(isActiveContract)
  const pendingMyApprovals = [
    ...approvals.filter((approval) => approval.approverId === currentUser.id && approval.status === 'pending'),
    ...approvalSteps.filter((approval) => approval.approverId === currentUser.id && approval.status === 'pending'),
  ].filter((approval) => visibleContractIds.has(approval.contractId))
  const visibleMentionComments = comments.filter(
    (comment) =>
      !comment.resolved &&
      comment.mentions.includes(currentUser.id) &&
      visibleContractIds.has(comment.contractId),
  )
  const outForSignature = visibleContracts.filter(
    (contract) =>
      contract.status === 'out_for_signature' ||
      contract.status === 'partially_signed' ||
      signatories.some(
        (signatory) =>
          signatory.contractId === contract.id &&
          (signatory.status === 'sent' || signatory.status === 'viewed'),
      ),
  )
  const expiring30 = activeContracts.filter((contract) => {
    const days = daysToExpiry(contract)
    return days !== undefined && days >= 0 && days <= 30
  })
  const expiring90 = activeContracts.filter((contract) => {
    const days = daysToExpiry(contract)
    return days !== undefined && days >= 0 && days <= 90
  })
  const notice30 = activeContracts.filter((contract) => {
    const days = daysToNotice(contract)
    return days !== undefined && days >= 0 && days <= 30
  })
  const activeValueByCurrency = activeContracts.reduce<Record<string, number>>((totals, contract) => {
    if (contract.value !== undefined) {
      const currency = contract.currency ?? 'GBP'
      totals[currency] = (totals[currency] ?? 0) + contract.value
    }
    return totals
  }, {})

  const attentionItems = useMemo(() => {
    const items: AttentionItem[] = []
    visibleContracts.forEach((contract) => {
      if (TERMINAL_STATUSES.has(contract.status) || contract.ownerId !== currentUser.id) return
      const expiryDays = daysToExpiry(contract)
      const noticeDays = daysToNotice(contract)
      if (noticeDays !== undefined && noticeDays < 0) {
        items.push({
          id: `notice-${contract.id}`,
          contractId: contract.id,
          title: contract.title,
          kind: 'Notice deadline passed',
          dueDate: noticeDeadline(contract),
          ownerId: contract.ownerId,
          urgency: noticeDays,
          tone: 'red',
        })
      } else if (expiryDays !== undefined && expiryDays >= 0 && expiryDays <= 90) {
        items.push({
          id: `expiry-${contract.id}`,
          contractId: contract.id,
          title: contract.title,
          kind: 'Contract expiring',
          dueDate: contract.endDate,
          ownerId: contract.ownerId,
          urgency: expiryDays,
          tone: expiryDays <= 30 ? 'orange' : 'blue',
        })
      }
    })

    pendingMyApprovals.forEach((approval) => {
      const contract = visibleContracts.find((item) => item.id === approval.contractId)
      if (!contract) return
      const dueDate = format(addDays(parseISO(approval.createdAt), 2), 'yyyy-MM-dd')
      items.push({
        id: `approval-${approval.id}`,
        contractId: contract.id,
        title: contract.title,
        kind: 'Approval assigned to you',
        dueDate,
        ownerId: approval.approverId,
        urgency: daysUntil(dueDate),
        tone: 'purple',
      })
    })

    comments
      .filter((comment) => !comment.resolved && comment.mentions.includes(currentUser.id))
      .forEach((comment) => {
        const contract = visibleContracts.find((item) => item.id === comment.contractId)
        if (!contract) return
        items.push({
          id: `comment-${comment.id}`,
          contractId: contract.id,
          title: comment.body.length > 72 ? `${comment.body.slice(0, 69)}…` : comment.body,
          kind: `Mentioned on ${contract.title}`,
          dueDate: comment.createdAt.slice(0, 10),
          ownerId: currentUser.id,
          urgency: -1,
          tone: 'orange',
        })
      })

    return items.sort((a, b) => a.urgency - b.urgency)
  }, [comments, currentUser.id, pendingMyApprovals, visibleContracts])

  const monthBuckets = useMemo(() => {
    const today = new Date()
    return Array.from({ length: 12 }, (_, index) => {
      const month = new Date(today.getFullYear(), today.getMonth() + index, 1)
      const key = format(month, 'yyyy-MM')
      return {
        key,
        label: format(month, 'MMM'),
        expiry: 0,
        notice: 0,
      }
    }).map((bucket) => {
      const dates = visibleContracts
        .filter((contract) => !TERMINAL_STATUSES.has(contract.status))
        .flatMap((contract) => [
          { date: contract.endDate, kind: 'expiry' as const },
          { date: noticeDeadline(contract), kind: 'notice' as const },
        ])
      dates.forEach(({ date, kind }) => {
        if (!date) return
        const days = daysUntil(date)
        if (days < 0 || days > 365 || date.slice(0, 7) !== bucket.key) return
        bucket[kind] += 1
      })
      return bucket
    })
  }, [visibleContracts])
  const maxMonthlyDeadlines = Math.max(1, ...monthBuckets.map((month) => month.expiry + month.notice))

  const recentContracts = [...visibleContracts]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5)

  const statusGroups = [
    { label: 'Active', count: activeContracts.length, color: 'bg-green-500' },
    { label: 'Legal review', count: visibleContracts.filter((c) => c.status === 'legal_review').length, color: 'bg-purple-500' },
    { label: 'Awaiting signature', count: outForSignature.length, color: 'bg-blue-500' },
    { label: 'Draft', count: visibleContracts.filter((c) => c.status === 'draft').length, color: 'bg-gray-400' },
  ]

  const stats = [
    { label: 'Active contracts', value: activeContracts.length, hint: 'Currently in effect', icon: CheckCircle2, tone: 'green' as const },
    { label: 'Awaiting my action', value: pendingMyApprovals.length + visibleMentionComments.length, hint: 'Approvals and mentions', icon: Clock3, tone: 'purple' as const },
    { label: 'Out for signature', value: outForSignature.length, hint: 'Awaiting signatures', icon: Send, tone: 'blue' as const },
    { label: 'Expiring ≤ 30 days', value: expiring30.length, hint: 'Active contracts', icon: AlertTriangle, tone: 'orange' as const },
    { label: 'Expiring ≤ 90 days', value: expiring90.length, hint: 'Active contracts', icon: CalendarDays, tone: 'orange' as const },
    { label: 'Notice due ≤ 30 days', value: notice30.length, hint: 'Active contracts', icon: AlertTriangle, tone: 'red' as const },
    ...Object.entries(activeValueByCurrency).sort(([a], [b]) => a.localeCompare(b)).map(([currency, value]) => ({
      label: `Active value · ${currency}`,
      value: formatMoney(value, currency),
      hint: 'Active contract value',
      icon: FileText,
      tone: 'teal' as const,
    })),
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          disabled={!canEdit}
          onClick={() => navigate('/legal/templates?new=1')}
        >
          New from template
        </Button>
        <Button variant="secondary" disabled={!canEdit} onClick={() => navigate('/legal/contracts?new=1')}>
          Add existing contract
        </Button>
        <Button variant="secondary" onClick={() => navigate('/legal/requests')}>Request a contract</Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <StatCard
            key={stat.label}
            label={stat.label}
            value={stat.value}
            hint={stat.hint}
            icon={stat.icon}
            tone={stat.tone}
          />
        ))}
      </div>

      <Card title="Needs attention">
        {attentionItems.length === 0 ? (
          <EmptyState title="Nothing needs your attention" description="Approvals, mentions and upcoming deadlines will appear here." />
        ) : (
        <Board
          rows={attentionItems}
          titleHeader="Action"
          title={(item) => (
            <div className="min-w-0">
              <p className="truncate">{item.title}</p>
              <p className="mt-1 truncate text-xs font-normal text-ink-500">{item.kind}</p>
            </div>
          )}
          onRowClick={(item) => navigate(`/legal/contracts/${encodeURIComponent(item.contractId)}`)}
          columns={[
            { key: 'due', header: 'Due', type: 'date', value: (item) => item.dueDate },
            { key: 'owner', header: 'Owner', type: 'person', value: (item) => item.ownerId },
            {
              key: 'urgency',
              header: 'Priority',
              type: 'custom',
              render: (item) => <Badge tone={item.tone}>{item.kind}</Badge>,
            },
          ]}
        />
        )}
      </Card>

      <Card title="Next 12 months">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-12">
          {monthBuckets.map((month) => {
            const total = month.expiry + month.notice
            return (
              <div key={month.key} className="rounded-lg bg-canvas p-3">
                <p className="text-xs font-medium text-ink-600">{month.label}</p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
                  <div
                    className="flex h-full"
                    style={{ width: `${(total / maxMonthlyDeadlines) * 100}%` }}
                  >
                    <span className="h-full bg-tone-orange" style={{ width: `${total ? (month.expiry / total) * 100 : 0}%` }} />
                    <span className="h-full bg-tone-blue" style={{ width: `${total ? (month.notice / total) * 100 : 0}%` }} />
                  </div>
                </div>
                <p className="mt-2 text-xs text-ink-500">
                  {month.expiry} expiry · {month.notice} notice
                </p>
              </div>
            )
          })}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Contract status">
          <div className="space-y-5">
            {statusGroups.map((group) => (
              <div key={group.label}>
                <div className="mb-2 flex justify-between text-sm">
                  <span className="text-ink-600">{group.label}</span>
                  <span className="font-medium text-ink-900">{group.count}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-line">
                  <div
                    className={`h-full rounded-full ${group.color}`}
                    style={{ width: `${visibleContracts.length ? (group.count / visibleContracts.length) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Upcoming renewals and expirations">
          <div className="space-y-4">
            {visibleContracts
              .filter((contract) => !TERMINAL_STATUSES.has(contract.status))
              .flatMap((contract) => [
                { contract, date: contract.renewalDate, label: 'Renewal' },
                { contract, date: contract.endDate, label: 'Expiry' },
              ])
              .filter((item) => item.date && daysUntil(item.date) >= 0)
              .sort((a, b) => a.date!.localeCompare(b.date!))
              .slice(0, 5)
              .map(({ contract, date, label }) => {
                const days = daysUntil(date!)
                return (
                  <div key={`${contract.id}-${label}`} className="flex items-center justify-between gap-3 border-b border-line pb-3 last:border-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-900">{contract.title}</p>
                      <p className="mt-1 text-xs text-ink-500">{label} · {formatDate(date)}</p>
                    </div>
                    <Badge tone={days <= 30 ? 'orange' : 'gray'}>
                      {days === 0 ? 'Today' : `${days} days`}
                    </Badge>
                  </div>
                )
              })}
            {visibleContracts.filter((contract) => !TERMINAL_STATUSES.has(contract.status) && contract.endDate && daysUntil(contract.endDate) >= 0).length === 0 && (
              <EmptyState title="No upcoming deadlines" description="Renewal and expiry dates will appear here." />
            )}
          </div>
        </Card>
      </div>

      <Card title="Recent contracts" action={<PenLine size={18} className="text-ink-400" />}>
        {recentContracts.length > 0 ? (
          <div className="divide-y divide-line">
            {recentContracts.map((contract) => (
              <button
                key={contract.id}
                type="button"
                className="flex w-full flex-col justify-between gap-3 py-4 text-left sm:flex-row sm:items-center"
                onClick={() => navigate(`/legal/contracts/${encodeURIComponent(contract.id)}`)}
              >
                <div>
                  <p className="text-sm font-medium text-ink-900">{contract.title}</p>
                  <p className="mt-1 text-xs text-ink-500">{contract.party} · {contract.contractType}</p>
                </div>
                <span className="text-xs text-ink-400">Updated {formatDate(contract.updatedAt)}</span>
              </button>
            ))}
          </div>
        ) : (
          <EmptyState title="No contracts to show" description="Contracts you own or requested will appear here." />
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <button type="button" onClick={() => navigate('/legal/contracts')} className="flex items-center justify-between rounded-xl border border-line bg-surface p-5 text-left transition hover:bg-canvas">
          <span className="flex items-center gap-3">
            <FileText size={20} className="text-brand-600" />
            <span>
              <span className="block text-sm font-semibold text-ink-900">Contract tracker</span>
              <span className="mt-1 block text-xs text-ink-500">View and manage all contracts</span>
            </span>
          </span>
          <ArrowUpRight size={18} className="text-ink-400" />
        </button>
        <button type="button" onClick={() => navigate('/legal/policies')} className="flex items-center justify-between rounded-xl border border-line bg-surface p-5 text-left transition hover:bg-canvas">
          <span className="flex items-center gap-3">
            <RefreshCw size={20} className="text-tone-purple" />
            <span>
              <span className="block text-sm font-semibold text-ink-900">Policies</span>
              <span className="mt-1 block text-xs text-ink-500">Review company policies</span>
            </span>
          </span>
          <ArrowUpRight size={18} className="text-ink-400" />
        </button>
      </div>
    </div>
  )
}
