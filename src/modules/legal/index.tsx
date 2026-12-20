
import { useEffect } from 'react'
import { Scale } from 'lucide-react'
import { defineModule } from '@/core/registry'
import { ComingSoon } from '@/components/ui'
import { Contracts } from '@/modules/legal/pages/Contracts'
import { Counterparties } from '@/modules/legal/pages/Counterparties'
import { ContractWorkspaceRoute } from '@/modules/legal/pages/ContractWorkspace'
import Overview from '@/modules/legal/pages/Overview'
import { daysToExpiry, daysToNotice } from '@/modules/legal/lib/dates'
import { useContracts } from '@/modules/legal/data'
import { StatCard } from '@/components/ui'
import { migrateContracts } from '@/modules/legal/lib/migration'

function ContractComingSoon({ feature, purpose }: { feature: string; purpose: string }) {
  return <ComingSoon feature={feature} purpose={purpose} owner="Muskan" />
}

export default defineModule({
  id: 'legal',
  name: 'Legal',
  description: 'Contracts, policies, matters and legal compliance',
  icon: Scale,
  tone: 'blue',
  owner: 'Muskan',
  section: 'Departments',
  pages: [
    { path: '', label: 'Overview', element: Overview, permission: 'legal.view' },
    { path: 'contracts', label: 'Contracts', element: Contracts, permission: 'legal.view' },
    {
      path: 'contracts/:id',
      element: ContractWorkspaceRoute,
      permission: 'legal.view',
    },
    {
      path: 'requests',
      label: 'Requests',
      element: <ContractComingSoon feature="Contract requests" purpose="Request and track new contract work." />,
      permission: 'legal.request',
    },
    {
      path: 'approvals',
      label: 'My approvals',
      element: <ContractComingSoon feature="My approvals" purpose="Review contract approval steps assigned to you." />,
      permission: 'legal.view',
    },
    {
      path: 'renewals',
      label: 'Renewals & deadlines',
      element: <ContractComingSoon feature="Renewals & deadlines" purpose="Track expiry, notice and renewal dates." />,
      permission: 'legal.view',
    },
    {
      path: 'templates',
      label: 'Templates & clauses',
      element: <ContractComingSoon feature="Templates & clauses" purpose="Manage approved contract templates and clauses." />,
      permission: 'legal.admin',
    },
    {
      path: 'counterparties',
      label: 'Counterparties',
      element: Counterparties,
      permission: 'legal.view',
    },
    {
      path: 'reports',
      label: 'Reports',
      element: <ContractComingSoon feature="Legal reports" purpose="Review contract metrics and export reports." />,
      permission: 'legal.view',
    },
    {
      path: 'policies',
      label: 'Policies',
      element: <ComingSoon feature="Legal Policies" purpose="Manage internal policies, reviews and policy acknowledgements." owner="Muskan" />,
      permission: 'legal.view',
    },
  ],
  permissions: {
    legal: ['legal.*'],
    management: ['legal.view', 'legal.request', 'legal.approve'],
    ops: ['legal.view', 'legal.request'],
    finance: ['legal.request', 'legal.approve'],
    recruitment_manager: ['legal.request'],
    hr_admin: ['legal.request'],
  },
  HomeWidget: function LegalHomeWidget() {
    const contracts = useContracts((state) => state.items)
    useEffect(() => {
      migrateContracts()
    }, [])
    const eligibleContracts = contracts.filter(
      (contract) => !['archived', 'terminated', 'rejected'].includes(contract.status),
    )
    const expiring = eligibleContracts.filter((contract) => {
      const days = daysToExpiry(contract)
      return days !== undefined && days >= 0 && days <= 30
    }).length
    const notices = eligibleContracts.filter((contract) => {
      const days = daysToNotice(contract)
      return days !== undefined && days >= 0 && days <= 30
    }).length

    return (
      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Expiring in 30 days" value={expiring} tone="orange" />
        <StatCard label="Notice due in 30 days" value={notices} tone="red" />
      </div>
    )
  },
})
