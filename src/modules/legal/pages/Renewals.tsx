import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { Board, BoardToolbar, Button, EmptyState, searchRows } from '@/components/ui'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { formatMoney } from '@/core/utils'
import { useContracts, useContractObligations, useContractRequests, type Contract } from '@/modules/legal/data'
import { daysToExpiry, daysToNotice, noticeDeadline } from '@/modules/legal/lib/dates'
import { createRenewalContract } from '@/modules/legal/lib/renewal'
import { visibleLegalContracts } from '@/modules/legal/lib/access'

type DeadlineGroup = 'notice_passed' | 'notice_soon' | 'expiring' | 'auto_renew' | 'obligations'

interface DeadlineRow {
  id: string
  contractId: string
  title: string
  counterparty: string
  dueDate?: string
  ownerId: string
  group: DeadlineGroup
  kind: string
  contract?: Contract
  obligationId?: string
  value?: number
  currency?: string
}

const GROUPS = [
  { id: 'notice_passed', label: 'Notice deadline passed', tone: 'red' },
  { id: 'notice_soon', label: 'Notice due within 30 days', tone: 'orange' },
  { id: 'expiring', label: 'Expiring within 90 days', tone: 'orange' },
  { id: 'auto_renew', label: 'Auto-renewing contracts', tone: 'purple' },
  { id: 'obligations', label: 'Obligations due', tone: 'blue' },
] as const

const CLOSED_STATUSES = new Set(['terminated', 'archived', 'expired', 'renewed', 'rejected'])

export default function Renewals() {
  const contracts = useContracts((state) => state.items)
  const requests = useContractRequests((state) => state.items)
  const obligations = useContractObligations(useShallow((state) => state.items))
  const canEdit = useCan('legal.edit')
  const currentUser = useCurrentUser()
  const visibleContracts = useMemo(
    () => visibleLegalContracts(contracts, requests, currentUser.id, canEdit),
    [canEdit, contracts, currentUser.id, requests],
  )
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  const rows = useMemo(() => {
    const contractRows: DeadlineRow[] = []
    visibleContracts.forEach((contract) => {
      if (CLOSED_STATUSES.has(contract.status)) return

      const noticeDays = daysToNotice(contract)
      const expiryDays = daysToExpiry(contract)
      const noticeDate = noticeDeadline(contract)
      if (noticeDate && noticeDays !== undefined && noticeDays < 0) {
        contractRows.push({
          id: `notice-passed-${contract.id}`,
          contractId: contract.id,
          title: contract.title,
          counterparty: contract.party,
          dueDate: noticeDate,
          ownerId: contract.ownerId,
          group: 'notice_passed',
          kind: 'Notice deadline',
          contract,
          value: contract.value,
          currency: contract.currency,
        })
      }
      if (noticeDate && noticeDays !== undefined && noticeDays >= 0 && noticeDays <= 30) {
        contractRows.push({
          id: `notice-soon-${contract.id}`,
          contractId: contract.id,
          title: contract.title,
          counterparty: contract.party,
          dueDate: noticeDate,
          ownerId: contract.ownerId,
          group: 'notice_soon',
          kind: 'Notice deadline',
          contract,
          value: contract.value,
          currency: contract.currency,
        })
      }
      if (contract.endDate && expiryDays !== undefined && expiryDays >= 0 && expiryDays <= 90) {
        contractRows.push({
          id: `expiry-${contract.id}`,
          contractId: contract.id,
          title: contract.title,
          counterparty: contract.party,
          dueDate: contract.endDate,
          ownerId: contract.ownerId,
          group: 'expiring',
          kind: 'Contract expiry',
          contract,
          value: contract.value,
          currency: contract.currency,
        })
      }
      if (contract.autoRenew) {
        contractRows.push({
          id: `auto-renew-${contract.id}`,
          contractId: contract.id,
          title: contract.title,
          counterparty: contract.party,
          dueDate: contract.renewalDate ?? contract.endDate,
          ownerId: contract.ownerId,
          group: 'auto_renew',
          kind: 'Auto-renewal',
          contract,
          value: contract.value,
          currency: contract.currency,
        })
      }
    })

    const obligationRows: DeadlineRow[] = obligations
      .filter((obligation) => obligation.status === 'open')
      .flatMap((obligation) => {
        const contract = visibleContracts.find((item) => item.id === obligation.contractId)
        if (!contract || CLOSED_STATUSES.has(contract.status)) return []
        return [{
          id: `obligation-${obligation.id}`,
          contractId: contract.id,
          title: obligation.description,
          counterparty: contract.party,
          dueDate: obligation.dueDate,
          ownerId: obligation.ownerId,
          group: 'obligations' as const,
          kind: 'Obligation',
          contract,
          obligationId: obligation.id,
        }]
      })

    return [...contractRows, ...obligationRows].sort((a, b) =>
      (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31'),
    )
  }, [obligations, visibleContracts])

  const visibleRows = searchRows(rows, query, (row) =>
    `${row.title} ${row.counterparty} ${row.kind}`.toLowerCase(),
  )

  const createRenewal = (contract: Contract) => {
    if (!canEdit || !contract.endDate) return
    const newContract = createRenewalContract(contract)
    navigate(`/legal/contracts/${encodeURIComponent(newContract.id)}`)
  }

  return (
    <div className="space-y-4">
      <BoardToolbar search={query} onSearch={setQuery}>
        <span className="text-xs text-ink-500">
          Notice, expiry, renewal and open obligation dates
        </span>
      </BoardToolbar>
      {visibleRows.length === 0 ? (
        <EmptyState
          title={rows.length === 0 ? 'No deadlines to track' : 'No matching deadlines'}
          description="Notice dates, expiries and open obligations for contracts you can access will appear here."
        />
      ) : <Board
        rows={visibleRows}
        groups={[...GROUPS]}
        groupOf={(row) => row.group}
        titleHeader="Deadline"
        title={(row) => (
          <div className="min-w-0">
            <p className="truncate">{row.title}</p>
            <p className="mt-1 truncate text-xs font-normal text-ink-500">
              {row.counterparty} · {row.kind}
            </p>
          </div>
        )}
        onRowClick={(row) => navigate(`/legal/contracts/${encodeURIComponent(row.contractId)}#${row.group === 'notice_passed' || row.group === 'notice_soon' ? 'notice' : row.group === 'expiring' ? 'expiry' : row.obligationId ? `obligation-${row.obligationId}` : 'renewal'}`)}
        columns={[
          { key: 'due', header: 'Due date', type: 'date', value: (row) => row.dueDate },
          { key: 'owner', header: 'Owner', type: 'person', value: (row) => row.ownerId },
          {
            key: 'value',
            header: 'Value',
            type: 'custom',
            render: (row) =>
              row.value !== undefined ? (
                <span className="whitespace-nowrap text-xs">
                  {formatMoney(row.value, row.currency)}
                </span>
              ) : null,
          },
          {
            key: 'renew',
            header: 'Action',
            type: 'custom',
            render: (row) =>
              row.contract && row.group !== 'obligations' ? (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!canEdit || !row.contract.endDate}
                  onClick={(event) => {
                    event.stopPropagation()
                    if (row.contract) createRenewal(row.contract)
                  }}
                >
                  Renew
                </Button>
              ) : null,
          },
        ]}
        emptyText="No contract deadlines or open obligations match this view."
      />}
    </div>
  )
}
