import { Landmark, ReceiptText, TriangleAlert, Wallet } from 'lucide-react'
import { Card, StatCard } from '@/components/ui'
import { daysUntil, formatMoney } from '@/core/utils'
import { useInvoices } from '@/modules/finance/data'

// Placeholder figures. Kritika: replace with the real bank-balance model.
const BANK_BALANCE = 61000
const LOW_BALANCE_THRESHOLD = 75000

export function FinanceOverview() {
  const invoices = useInvoices((s) => s.items)
  const unpaid = invoices.filter((i) => i.status !== 'paid')
  const overdue = unpaid.filter((i) => daysUntil(i.dueDate) < 0)
  const receivable = unpaid.reduce((sum, i) => sum + i.amount, 0)

  return (
    <div className="space-y-6">
      {BANK_BALANCE < LOW_BALANCE_THRESHOLD && (
        <div className="flex items-center gap-2 rounded-lg border border-tone-red/30 bg-tone-red/5 px-4 py-3 text-sm text-tone-red">
          <TriangleAlert size={16} /> Bank balance is below the {formatMoney(LOW_BALANCE_THRESHOLD)}{' '}
          alert level.
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Bank balance"
          value={formatMoney(BANK_BALANCE)}
          icon={Landmark}
          tone="blue"
          hint="Sample figure"
        />
        <StatCard label="Receivables" value={formatMoney(receivable)} icon={Wallet} tone="teal" />
        <StatCard label="Unpaid invoices" value={unpaid.length} icon={ReceiptText} tone="orange" />
        <StatCard label="Overdue invoices" value={overdue.length} icon={TriangleAlert} tone="red" />
      </div>
      <Card title="Finance requirements (from Ops doc)">
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink-700">
          <li>Cash flow update model</li>
          <li>Daily finance update model</li>
          <li>Low bank-balance alerts and reminders for large upcoming payments</li>
          <li>Monitor invoice due dates (example built: Invoices tab)</li>
          <li>Customer payment follow-ups</li>
          <li>Automatic invoice generation</li>
          <li>Pending email actions from inbox and sent items</li>
        </ul>
      </Card>
    </div>
  )
}
