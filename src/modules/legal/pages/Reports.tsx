import { useMemo, useState } from 'react'
import { differenceInCalendarDays, isValid, parseISO } from 'date-fns'
import { Board, Button, Card, EmptyState, Field, Input } from '@/components/ui'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { daysFromToday, formatMoney, todayStr } from '@/core/utils'
import { useContracts, useContractRequests, type Contract } from '@/modules/legal/data'
import { daysToExpiry, noticeDeadline } from '@/modules/legal/lib/dates'
import { autoStatus } from '@/modules/legal/lib/lifecycle'
import { visibleLegalContracts } from '@/modules/legal/lib/access'

interface ExpiryRow {
  id: string
  contractId: string
  title: string
  counterparty: string
  endDate: string
  noticeDate?: string
  daysLeft?: number
  ownerId: string
}

interface CountRow {
  id: string
  name: string
  count: number
  share: number
}

interface CycleRow {
  id: string
  contractType: string
  signedCount: number
  averageDays: number
}

interface ValueRow {
  id: string
  counterparty: string
  currency: string
  value: number
  contracts: number
}

function isClosed(contract: Contract) {
  return ['terminated', 'archived', 'expired', 'renewed', 'rejected'].includes(contract.status)
}

function csvCell(value: string | number | undefined) {
  let text = value === undefined ? '' : String(value)
  if (/^[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

function downloadCsv(filename: string, rows: (string | number | undefined)[][]) {
  const content = rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const link = window.document.createElement('a')
  link.href = url
  link.download = filename
  window.document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function Reports() {
  const contracts = useContracts((state) => state.items)
  const requests = useContractRequests((state) => state.items)
  const currentUser = useCurrentUser()
  const canManage = useCan('legal.edit')
  const [fromDate, setFromDate] = useState(todayStr())
  const [toDate, setToDate] = useState(daysFromToday(365))

  const visibleContracts = visibleLegalContracts(
    contracts,
    requests,
    currentUser.id,
    canManage,
  )

  const expiryRows = useMemo<ExpiryRow[]>(
    () =>
      visibleContracts
        .filter((contract) => !isClosed(contract) && !!contract.endDate)
        .filter((contract) => contract.endDate! >= fromDate && contract.endDate! <= toDate)
        .map((contract) => ({
          id: contract.id,
          contractId: contract.id,
          title: contract.title,
          counterparty: contract.party,
          endDate: contract.endDate!,
          noticeDate: noticeDeadline(contract),
          daysLeft: daysToExpiry(contract),
          ownerId: contract.ownerId,
        }))
        .sort((a, b) => a.endDate.localeCompare(b.endDate)),
    [visibleContracts, fromDate, toDate],
  )

  const statusCounts = useMemo(
    () => countBy(visibleContracts.map((contract) => autoStatus(contract).status)),
    [visibleContracts],
  )
  const typeCounts = useMemo(
    () => countBy(visibleContracts.map((contract) => contract.contractType)),
    [visibleContracts],
  )
  const entityCounts = useMemo(
    () => countBy(visibleContracts.map((contract) => contract.entity ?? 'Not specified')),
    [visibleContracts],
  )

  const cycleRows = useMemo<CycleRow[]>(() => {
    const groups = new Map<string, number[]>()
    visibleContracts.forEach((contract) => {
      if (!contract.signedDate) return
      const created = parseISO(contract.createdAt)
      const signed = parseISO(contract.signedDate)
      if (!isValid(created) || !isValid(signed)) return
      const days = differenceInCalendarDays(signed, created)
      if (days < 0) return
      groups.set(contract.contractType, [...(groups.get(contract.contractType) ?? []), days])
    })
    return [...groups.entries()]
      .map(([contractType, durations]) => ({
        id: contractType,
        contractType,
        signedCount: durations.length,
        averageDays: Math.round(durations.reduce((sum, days) => sum + days, 0) / durations.length),
      }))
      .sort((a, b) => a.contractType.localeCompare(b.contractType))
  }, [visibleContracts])

  const valueRows = useMemo<ValueRow[]>(() => {
    const grouped = new Map<string, ValueRow>()
    visibleContracts
      .filter((contract) => !isClosed(contract) && contract.value !== undefined)
      .forEach((contract) => {
        const currency = contract.currency ?? 'GBP'
        const key = `${contract.party}\u0000${currency}`
        const row = grouped.get(key) ?? {
          id: key,
          counterparty: contract.party,
          currency,
          value: 0,
          contracts: 0,
        }
        row.value += contract.value ?? 0
        row.contracts += 1
        grouped.set(key, row)
      })
    return [...grouped.values()].sort(
      (a, b) => a.counterparty.localeCompare(b.counterparty) || a.currency.localeCompare(b.currency),
    )
  }, [visibleContracts])

  const exportExpiries = () =>
    downloadCsv(`legal-expiries-${fromDate}-to-${toDate}.csv`, [
      ['Title', 'Counterparty', 'End date', 'Notice deadline', 'Days left', 'Owner ID'],
      ...expiryRows.map((row) => [
        row.title,
        row.counterparty,
        row.endDate,
        row.noticeDate,
        row.daysLeft,
        row.ownerId,
      ]),
    ])
  const exportCounts = (name: string, rows: CountRow[]) =>
    downloadCsv(`legal-${name}.csv`, [
      ['Name', 'Count', 'Share (%)'],
      ...rows.map((row) => [row.name, row.count, row.share]),
    ])
  const exportCycles = () =>
    downloadCsv('legal-signing-cycle.csv', [
      ['Contract type', 'Signed contracts', 'Average days to sign'],
      ...cycleRows.map((row) => [row.contractType, row.signedCount, row.averageDays]),
    ])
  const exportValues = () =>
    downloadCsv('legal-active-value.csv', [
      ['Counterparty', 'Currency', 'Contract count', 'Active value'],
      ...valueRows.map((row) => [row.counterparty, row.currency, row.contracts, row.value]),
    ])

  return (
    <div className="space-y-6">
      <Card
        title="Expiries by date range"
        action={
          <Button size="sm" variant="secondary" disabled={expiryRows.length === 0} onClick={exportExpiries}>
            Export CSV
          </Button>
        }
      >
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="From">
            <Input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
          </Field>
          <Field label="To">
            <Input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} />
          </Field>
          {fromDate > toDate && (
            <p role="alert" className="self-end pb-2 text-sm text-tone-red">
              The start date must be on or before the end date.
            </p>
          )}
        </div>
        {fromDate > toDate ? (
          <EmptyState title="Invalid date range" description="Choose a start date on or before the end date." />
        ) : expiryRows.length === 0 ? (
          <EmptyState title="No expiries in this range" description="Active contract expiries within the selected dates will appear here." />
        ) : <Board
          rows={fromDate <= toDate ? expiryRows : []}
          titleHeader="Expiring contract"
          title={(row) => (
            <span>
              {row.title}
              <span className="mt-1 block text-xs font-normal text-ink-500">{row.counterparty}</span>
            </span>
          )}
          columns={[
            { key: 'end', header: 'End date', type: 'date', value: (row) => row.endDate },
            { key: 'notice', header: 'Notice deadline', type: 'date', value: (row) => row.noticeDate },
            { key: 'days', header: 'Days left', type: 'number', value: (row) => row.daysLeft },
            { key: 'owner', header: 'Owner', type: 'person', value: (row) => row.ownerId },
          ]}
        />}
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <CountReport
          title="Contracts by status"
          rows={statusCounts}
          onExport={() => exportCounts('contracts-by-status', statusCounts)}
        />
        <CountReport
          title="Contracts by type"
          rows={typeCounts}
          onExport={() => exportCounts('contracts-by-type', typeCounts)}
        />
        <CountReport
          title="Contracts by entity"
          rows={entityCounts}
          onExport={() => exportCounts('contracts-by-entity', entityCounts)}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card
          title="Average time to sign by contract type"
          action={
            <Button size="sm" variant="secondary" disabled={cycleRows.length === 0} onClick={exportCycles}>
              Export CSV
            </Button>
          }
        >
          {cycleRows.length === 0 ? (
            <EmptyState title="No signing-cycle data" description="Contracts with both created and signed dates will appear here." />
          ) : <Board
            rows={cycleRows}
            titleHeader="Contract type"
            title={(row) => row.contractType}
            columns={[
              { key: 'signed', header: 'Signed contracts', type: 'number', value: (row) => row.signedCount },
              { key: 'days', header: 'Average days to sign', type: 'number', value: (row) => row.averageDays },
            ]}
          />}
        </Card>
        <Card
          title="Active value by counterparty and currency"
          action={
            <Button size="sm" variant="secondary" disabled={valueRows.length === 0} onClick={exportValues}>
              Export CSV
            </Button>
          }
        >
          {valueRows.length === 0 ? (
            <EmptyState title="No active values recorded" description="Active contract values by counterparty and currency will appear here." />
          ) : <Board
            rows={valueRows}
            titleHeader="Counterparty"
            title={(row) => row.counterparty}
            columns={[
              { key: 'currency', header: 'Currency', type: 'text', value: (row) => row.currency },
              { key: 'contracts', header: 'Contracts', type: 'number', value: (row) => row.contracts },
              {
                key: 'value',
                header: 'Active value',
                type: 'custom',
                render: (row) => formatMoney(row.value, row.currency),
              },
            ]}
          />}
        </Card>
      </div>
    </div>
  )
}

function countBy(values: string[]): CountRow[] {
  const counts = new Map<string, number>()
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1))
  const total = values.length
  return [...counts.entries()]
    .map(([name, count]) => ({
      id: name,
      name: name.replaceAll('_', ' '),
      count,
      share: total ? Math.round((count / total) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

function CountReport({
  title,
  rows,
  onExport,
}: {
  title: string
  rows: CountRow[]
  onExport: () => void
}) {
  return (
    <Card
      title={title}
      action={
        <Button size="sm" variant="secondary" disabled={rows.length === 0} onClick={onExport}>
          Export CSV
        </Button>
      }
    >
      {rows.length === 0 ? (
        <EmptyState title="No report data" description="Contract counts will appear here when accessible contracts are available." />
      ) : <Board
        rows={rows}
        titleHeader="Group"
        title={(row) => row.name}
        columns={[
          { key: 'count', header: 'Contracts', type: 'number', value: (row) => row.count },
          {
            key: 'share',
            header: 'Share',
            type: 'custom',
            render: (row) => (
              <div className="flex items-center justify-center gap-2">
                <span>{row.share}%</span>
                <span className="h-1.5 w-16 overflow-hidden rounded-full bg-line">
                  <span className="block h-full bg-brand-500" style={{ width: `${row.share}%` }} />
                </span>
              </div>
            ),
          },
        ]}
      />}
    </Card>
  )
}
