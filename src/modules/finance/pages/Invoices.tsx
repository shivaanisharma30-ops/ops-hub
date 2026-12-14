import { useState } from 'react'
import { BellPlus } from 'lucide-react'
import { Board, BoardToolbar, Button, searchRows } from '@/components/ui'
import { useReminders } from '@/core/reminders/reminderStore'
import { categoryById } from '@/core/reminders/categories'
import { INVOICE_STATUS, useInvoices, type Invoice } from '@/modules/finance/data'

/**
 * EXAMPLE PAGE: Invoice due-date monitor.
 * Kritika: shows the pattern for a board AND how to push a deadline into the
 * central Reminders system (so it appears on the bell + Home + Reminders page).
 */
export function Invoices() {
  const items = useInvoices((s) => s.items)
  const update = useInvoices((s) => s.update)
  const reminders = useReminders((s) => s.items)
  const [q, setQ] = useState('')

  const hasReminder = (inv: Invoice) =>
    reminders.some((r) => r.link === `/finance/invoices#${inv.id}`)
  const addReminder = (inv: Invoice) =>
    useReminders.getState().add({
      title: `Payment due: ${inv.number} (${inv.client})`,
      category: 'payments',
      dueDate: inv.dueDate,
      intervals: categoryById('payments').intervals,
      ownerId: inv.ownerId,
      escalateToId: 'u-coo',
      module: 'finance',
      status: 'open',
      priority: 'high',
      link: `/finance/invoices#${inv.id}`,
    })

  return (
    <>
      <BoardToolbar search={q} onSearch={setQ} />
      <Board
        rows={searchRows(items, q, (i) => i.number + i.client)}
        titleHeader="Invoice"
        title={(i) => `${i.number} · ${i.client}`}
        columns={[
          { key: 'amount', header: 'Amount', type: 'currency', value: (i) => i.amount },
          {
            key: 'issued',
            header: 'Issued',
            type: 'date',
            noOverdue: true,
            value: (i) => i.issueDate,
          },
          {
            key: 'due',
            header: 'Due',
            type: 'date',
            value: (i) => (i.status === 'paid' ? undefined : i.dueDate),
          },
          { key: 'owner', header: 'Owner', type: 'person', value: (i) => i.ownerId },
          {
            key: 'status',
            header: 'Status',
            type: 'status',
            options: INVOICE_STATUS,
            value: (i) => i.status,
            onChange: (i, v) => update(i.id, { status: v as Invoice['status'] }),
          },
          {
            key: 'remind',
            header: 'Reminder',
            type: 'custom',
            width: 130,
            render: (i) =>
              i.status === 'paid' ? null : hasReminder(i) ? (
                <span className="text-xs text-tone-green">Reminder set</span>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<BellPlus size={14} />}
                  onClick={() => addReminder(i)}
                >
                  Remind
                </Button>
              ),
          },
        ]}
      />
    </>
  )
}
