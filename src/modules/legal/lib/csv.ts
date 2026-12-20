import type { Contract } from '@/modules/legal/data'
import { daysToExpiry, noticeDeadline } from '@/modules/legal/lib/dates'
import { autoStatus } from '@/modules/legal/lib/lifecycle'

const HEADERS = [
  'Contract number',
  'Title',
  'Counterparty',
  'Type',
  'Status',
  'Owner ID',
  'Entity',
  'Value',
  'Currency',
  'Start date',
  'End date',
  'Notice deadline',
  'Days left',
  'Auto-renew',
  'Document URL',
]

function csvCell(value: string | number | boolean | undefined) {
  let text = value === undefined ? '' : String(value)
  if (/^[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

export function contractsToCsv(contracts: Contract[], today?: string) {
  const rows = contracts.map((contract) => [
    contract.contractNumber,
    contract.title,
    contract.party,
    contract.contractType,
    autoStatus(contract, today).status,
    contract.ownerId,
    contract.entity,
    contract.value,
    contract.currency,
    contract.startDate,
    contract.endDate,
    noticeDeadline(contract),
    daysToExpiry(contract, today),
    contract.autoRenew ?? false,
    contract.documentUrl,
  ])
  return [HEADERS, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
}
