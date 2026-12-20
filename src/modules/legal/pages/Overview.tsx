
import { useEffect } from 'react'
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  PenLine,
  RefreshCw,
} from 'lucide-react'

import { useContracts } from '@/modules/legal/data'
import { migrateContracts } from '@/modules/legal/lib/migration'

function formatDate(value?: string) {
  if (!value) return 'Date not set'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'Date not set'

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function getDaysRemaining(value?: string) {
  if (!value) return null

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  date.setHours(0, 0, 0, 0)

  return Math.ceil((date.getTime() - today.getTime()) / 86400000)
}

const statusStyles: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700',
  legal_review: 'bg-purple-100 text-purple-700',
  pending_approval: 'bg-purple-100 text-purple-700',
  approved: 'bg-blue-100 text-blue-700',
  out_for_signature: 'bg-blue-100 text-blue-700',
  partially_signed: 'bg-orange-100 text-orange-700',
  active: 'bg-green-100 text-green-700',
  expiring_soon: 'bg-orange-100 text-orange-700',
  renewed: 'bg-green-100 text-green-700',
  expired: 'bg-red-100 text-red-700',
  terminated: 'bg-gray-100 text-gray-500',
  rejected: 'bg-red-100 text-red-700',
  archived: 'bg-gray-100 text-gray-500',
}

const statusLabels: Record<string, string> = {
  draft: 'Draft',
  legal_review: 'Legal review',
  pending_approval: 'Pending approval',
  approved: 'Approved',
  out_for_signature: 'Awaiting signature',
  partially_signed: 'Partially signed',
  active: 'Active',
  expiring_soon: 'Expiring soon',
  renewed: 'Renewed',
  expired: 'Expired',
  terminated: 'Terminated',
  rejected: 'Rejected',
  archived: 'Archived',
}

export default function Overview() {
  const contracts = useContracts((state) => state.items)
  useEffect(() => {
    migrateContracts()
  }, [])

  const total = contracts.length
  const active = contracts.filter((c) => c.status === 'active').length
  const drafts = contracts.filter((c) => c.status === 'draft').length
  const reviews = contracts.filter((c) => c.status === 'legal_review').length
  const approvals = contracts.filter((c) => c.status === 'pending_approval').length
  const signatures = contracts.filter(
    (c) => c.status === 'out_for_signature' || c.status === 'partially_signed',
  ).length

  const upcomingContracts = contracts
    .map((contract) => {
      const milestones = [
        {
          date: contract.renewalDate,
          label: 'Renewal',
        },
        {
          date: contract.endDate,
          label: 'Expiry',
        },
      ]
        .filter((item) => {
          const days = getDaysRemaining(item.date)
          return days !== null && days >= 0
        })
        .sort(
          (a, b) =>
            new Date(a.date!).getTime() - new Date(b.date!).getTime(),
        )

      return {
        ...contract,
        nextMilestone: milestones[0],
      }
    })
    .filter((contract) => contract.nextMilestone)
    .sort(
      (a, b) =>
        new Date(a.nextMilestone!.date!).getTime() -
        new Date(b.nextMilestone!.date!).getTime(),
    )

  const expiringSoon = upcomingContracts.filter((contract) => {
    const days = getDaysRemaining(contract.nextMilestone?.date)
    return days !== null && days <= 30
  }).length

  const statusGroups = [
    { label: 'Active', count: active, color: 'bg-green-500' },
    { label: 'Legal review', count: reviews, color: 'bg-purple-500' },
    { label: 'Awaiting signature', count: signatures, color: 'bg-blue-500' },
    { label: 'Draft', count: drafts, color: 'bg-gray-400' },
  ]

  const recentContracts = [...contracts]
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() -
        new Date(a.updatedAt).getTime(),
    )
    .slice(0, 5)

  const stats = [
    {
      label: 'Total contracts',
      value: total,
      description: 'All registered contracts',
      icon: FileText,
      iconStyle: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Active contracts',
      value: active,
      description: 'Currently in effect',
      icon: CheckCircle2,
      iconStyle: 'bg-green-50 text-green-600',
    },
    {
      label: 'Pending approval',
      value: approvals,
      description: 'Awaiting authorised approval',
      icon: Clock3,
      iconStyle: 'bg-purple-50 text-purple-600',
    },
    {
      label: 'Expiring soon',
      value: expiringSoon,
      description: 'Within the next 30 days',
      icon: AlertTriangle,
      iconStyle: 'bg-orange-50 text-orange-600',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Legal Overview
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Monitor contracts, approvals and important legal deadlines.
          </p>
        </div>

        <div className="text-sm text-gray-500">
          {new Date().toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
          })}
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon

          return (
            <div
              key={stat.label}
              className="rounded-xl border border-gray-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-500">
                  {stat.label}
                </p>
                <div className={`rounded-lg p-2 ${stat.iconStyle}`}>
                  <Icon size={20} />
                </div>
              </div>

              <p className="mt-4 text-3xl font-semibold text-gray-900">
                {stat.value}
              </p>

              <p className="mt-1 text-xs text-gray-500">
                {stat.description}
              </p>
            </div>
          )
        })}
      </div>

      {/* Status and deadlines */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-gray-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-gray-900">
                Contract status
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Current distribution of contracts
              </p>
            </div>
            <FileText size={20} className="text-gray-400" />
          </div>

          <div className="mt-6 space-y-5">
            {statusGroups.map((group) => (
              <div key={group.label}>
                <div className="mb-2 flex justify-between text-sm">
                  <span className="text-gray-600">{group.label}</span>
                  <span className="font-medium text-gray-900">
                    {group.count}
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className={`h-full rounded-full ${group.color}`}
                    style={{
                      width: `${total ? (group.count / total) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-gray-900">
                Upcoming renewals and expirations
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Your next contract deadlines
              </p>
            </div>
            <CalendarDays size={20} className="text-gray-400" />
          </div>

          <div className="mt-5 space-y-4">
            {upcomingContracts.slice(0, 5).map((contract) => {
              const days = getDaysRemaining(contract.nextMilestone?.date)

              return (
                <div
                  key={contract.id}
                  className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3 last:border-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900">
                      {contract.title}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {contract.nextMilestone?.label} ·{' '}
                      {formatDate(contract.nextMilestone?.date)}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                      days !== null && days <= 30
                        ? 'bg-orange-50 text-orange-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {days === 0
                      ? 'Today'
                      : days === 1
                        ? '1 day'
                        : `${days} days`}
                  </span>
                </div>
              )
            })}

            {upcomingContracts.length === 0 && (
              <p className="py-8 text-center text-sm text-gray-500">
                No upcoming contract deadlines.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Recent contracts */}
      <section className="rounded-xl border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-100 p-6">
          <div>
            <h2 className="font-semibold text-gray-900">
              Recent contracts
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Recently created or updated contracts
            </p>
          </div>
          <PenLine size={20} className="text-gray-400" />
        </div>

        {recentContracts.length > 0 ? (
          <div className="divide-y divide-gray-100">
            {recentContracts.map((contract) => (
              <div
                key={contract.id}
                className="flex flex-col justify-between gap-3 px-6 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {contract.title}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    {contract.party} · {contract.contractType}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      statusStyles[contract.status] ??
                      'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {statusLabels[contract.status] ?? contract.status}
                  </span>
                  <span className="text-xs text-gray-400">
                    {formatDate(contract.updatedAt)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="p-6 text-sm text-gray-500">
            No contracts have been added yet.
          </p>
        )}
      </section>

      {/* Quick links */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <a
          href="/legal/contracts"
          className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-5 transition hover:border-blue-300 hover:bg-blue-50/30"
        >
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
              <FileText size={20} />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900">
                Contract tracker
              </p>
              <p className="mt-1 text-xs text-gray-500">
                View and manage all contracts
              </p>
            </div>
          </div>
          <ArrowUpRight size={18} className="text-gray-400" />
        </a>

        <a
          href="/legal/policies"
          className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-5 transition hover:border-blue-300 hover:bg-blue-50/30"
        >
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-purple-50 p-2 text-purple-600">
              <RefreshCw size={20} />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900">
                Policies
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Review company policies
              </p>
            </div>
          </div>
          <ArrowUpRight size={18} className="text-gray-400" />
        </a>
      </div>
    </div>
  )
}
