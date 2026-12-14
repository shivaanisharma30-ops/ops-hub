import { useState } from 'react'
import { Board, BoardToolbar, searchRows } from '@/components/ui'
import {
  reminderState,
  REMINDER_STATE_META,
  useReminders,
  type Reminder,
} from '@/core/reminders/reminderStore'
import { categoryById } from '@/core/reminders/categories'
import { ReminderForm } from '@/modules/reminders/ReminderForm'

const CATS = ['personal', 'contracts', 'legal']

/** Important Dates Tracker: a filtered view of the central reminders. */
export function ImportantDates() {
  const items = useReminders((s) => s.items)
  const [q, setQ] = useState('')
  const [form, setForm] = useState<{ open: boolean; editing?: Reminder }>({ open: false })
  const rows = searchRows(
    items.filter((r) => CATS.includes(r.category)),
    q,
    (r) => r.title,
  ).sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  return (
    <>
      <BoardToolbar
        search={q}
        onSearch={setQ}
        onNew={() => setForm({ open: true })}
        newLabel="Add date"
      />
      <Board
        rows={rows}
        titleHeader="Date"
        title={(r) => r.title}
        onRowClick={(r) => setForm({ open: true, editing: r })}
        columns={[
          { key: 'cat', header: 'Type', width: 200, value: (r) => categoryById(r.category).label },
          { key: 'due', header: 'Date', type: 'date', value: (r) => r.dueDate },
          { key: 'owner', header: 'Owner', type: 'person', value: (r) => r.ownerId },
          {
            key: 'state',
            header: 'State',
            type: 'status',
            options: Object.entries(REMINDER_STATE_META).map(([value, m]) => ({ value, ...m })),
            value: reminderState,
          },
        ]}
      />
      {form.open && (
        <ReminderForm open editing={form.editing} onClose={() => setForm({ open: false })} />
      )}
    </>
  )
}
