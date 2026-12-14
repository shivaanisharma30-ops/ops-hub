import { PoundSterling } from 'lucide-react'
import { defineModule } from '@/core/registry'
import { ComingSoon } from '@/components/ui'
import { formatMoney } from '@/core/utils'
import { useInvoices } from '@/modules/finance/data'
import { FinanceOverview } from '@/modules/finance/pages/FinanceOverview'
import { Invoices } from '@/modules/finance/pages/Invoices'

/**
 * Section 4: Finance. Owner: Kritika
 * Replace each <ComingSoon> with your real page as you build it.
 */
const todo = (feature: string, purpose: string) => (
  <ComingSoon feature={feature} purpose={purpose} owner="Kritika" />
)

export default defineModule({
  id: 'finance',
  name: 'Finance',
  description: 'Cash flow, daily updates, invoices and payment follow-ups',
  icon: PoundSterling,
  tone: 'green',
  owner: 'Kritika',
  section: 'Departments',
  pages: [
    { path: '', label: 'Overview', element: FinanceOverview },
    { path: 'invoices', label: 'Invoices', element: Invoices },
    {
      path: 'cashflow',
      label: 'Cash flow',
      element: todo(
        'Cash Flow Update Model',
        'Track inflows and outflows and project the cash position.',
      ),
    },
    {
      path: 'daily',
      label: 'Daily update',
      element: todo('Daily Finance Update', 'A daily snapshot of balances, receipts and payments.'),
    },
    {
      path: 'collections',
      label: 'Payment follow-ups',
      element: todo('Customer Payment Follow-ups', 'Timely follow-ups with customers for payment.'),
    },
    {
      path: 'generate',
      label: 'Generate invoice',
      element: todo(
        'Automatic Invoice Generation',
        'Create invoices from templates and client data.',
      ),
    },
  ],
  permissions: {
    finance: ['finance.*'],
    management: ['finance.view'],
  },
  HomeWidget: () => {
    const unpaid = useInvoices((s) => s.items).filter((i) => i.status !== 'paid')
    return (
      <p className="text-sm text-ink-500">
        <span className="text-2xl font-semibold text-ink-900">
          {formatMoney(unpaid.reduce((s, i) => s + i.amount, 0))}
        </span>{' '}
        outstanding
      </p>
    )
  },
})
