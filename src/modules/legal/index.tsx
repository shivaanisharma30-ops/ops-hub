
import { useEffect } from 'react'
import { Scale } from 'lucide-react'
import { defineModule } from '@/core/registry'
import { ComingSoon } from '@/components/ui'
import { Contracts } from '@/modules/legal/pages/Contracts'
import { Counterparties } from '@/modules/legal/pages/Counterparties'
import { ContractWorkspaceRoute } from '@/modules/legal/pages/ContractWorkspace'
import Approvals from '@/modules/legal/pages/Approvals'
import Renewals from '@/modules/legal/pages/Renewals'
import Overview from '@/modules/legal/pages/Overview'
import Requests from '@/modules/legal/pages/Requests'
import Templates from '@/modules/legal/pages/Templates'
import Reports from '@/modules/legal/pages/Reports'
import MySignatures from '@/modules/legal/pages/MySignatures'
import { daysToExpiry, daysToNotice } from '@/modules/legal/lib/dates'
import { useContracts, useContractRequests } from '@/modules/legal/data'
import { StatCard } from '@/components/ui'
import { migrateContracts } from '@/modules/legal/lib/migration'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { visibleLegalContracts } from '@/modules/legal/lib/access'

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
      element: Requests,
      permission: 'legal.request',
    },
    {
      path: 'approvals',
      label: 'My approvals',
      element: Approvals,
      permission: 'legal.approve',
    },
    {
      path: 'signatures',
      label: 'My signatures',
      element: MySignatures,
      permission: 'legal.request',
    },
    {
      path: 'renewals',
      label: 'Renewals & deadlines',
      element: Renewals,
      permission: 'legal.view',
    },
    {
      path: 'templates',
      label: 'Templates & clauses',
      element: Templates,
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
      element: Reports,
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
    const requests = useContractRequests((state) => state.items)
    const currentUser = useCurrentUser()
    const canManage = useCan('legal.edit')
    useEffect(() => {
      migrateContracts()
    }, [])
    const eligibleContracts = contracts.filter(
      (contract) => !['archived', 'terminated', 'rejected'].includes(contract.status),
    )
    const visibleContracts = visibleLegalContracts(
      eligibleContracts,
      requests,
      currentUser.id,
      canManage,
    )
    const expiring = visibleContracts.filter((contract) => {
      const days = daysToExpiry(contract)
      return days !== undefined && days >= 0 && days <= 30
    }).length
    const notices = visibleContracts.filter((contract) => {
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
