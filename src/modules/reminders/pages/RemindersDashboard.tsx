import { useState } from 'react'
import { AlarmClock, CalendarClock, CircleAlert, CircleCheck } from 'lucide-react'
import { Board, BoardToolbar, Select, StatCard, searchRows, type BoardGroup } from '@/components/ui'
import {
  nextInterval,
  reminderState,
  REMINDER_STATE_META,
  useReminders,
  type Reminder,
  type ReminderState,
} from '@/core/reminders/reminderStore'
import { categoryById, intervalLabel, REMINDER_CATEGORIES } from '@/core/reminders/categories'
import { daysUntil } from '@/core/utils'
import { ReminderForm } from '@/modules/reminders/ReminderForm'

const GROUP_ORDER: ReminderState[] = ['overdue', 'due_today', 'alerting', 'upcoming', 'done']
const GROUPS: BoardGroup[] = GROUP_ORDER.map((id) => ({ id, ...REMINDER_STATE_META[id] }))

export function RemindersDashboard() {
  const items = useReminders((s) => s.items)
  const update = useReminders((s) => s.update)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [form, setForm] = useState<{ open: boolean; editing?: Reminder }>({ open: false })

  const rows = searchRows(items, q, (r) => r.title + ' ' + categoryById(r.category).label)
    .filter((r) => !cat || r.category === cat)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const count = (s: ReminderState) => items.filter((r) => reminderState(r) === s).length
  const dueIn30 = items.filter(
    (r) => r.status === 'open' && daysUntil(r.dueDate) >= 0 && daysUntil(r.dueDate) <= 30,
  ).length

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Overdue" value={count('overdue')} icon={CircleAlert} tone="red" />
        <StatCard
          label="Alerts active"
          value={count('alerting') + count('due_today')}
          icon={AlarmClock}
          tone="purple"
        />
        <StatCard label="Due in 30 days" value={dueIn30} icon={CalendarClock} tone="blue" />
        <StatCard label="Completed" value={count('done')} icon={CircleCheck} tone="green" />
      </div>

      <div>
        <BoardToolbar
          search={q}
          onSearch={setQ}
          onNew={() => setForm({ open: true })}
          newLabel="New reminder"
        >
          <Select
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            placeholder="All categories"
            options={REMINDER_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))}
            className="h-9 w-56 py-0"
          />
        </BoardToolbar>

        <Board
          rows={rows}
          groups={GROUPS}
          groupOf={reminderState}
          titleHeader="Reminder"
          title={(r) => r.title}
          onRowClick={(r) => setForm({ open: true, editing: r })}
          columns={[
            {
              key: 'cat',
              header: 'Category',
              width: 190,
              value: (r) => categoryById(r.category).label,
            },
            { key: 'owner', header: 'Owner', type: 'person', value: (r) => r.ownerId },
            { key: 'due', header: 'Due date', type: 'date', value: (r) => r.dueDate },
            {
              key: 'left',
              header: 'Days left',
              type: 'custom',
              width: 100,
              render: (r) => (r.status === 'done' ? '—' : `${daysUntil(r.dueDate)}`),
            },
            {
              key: 'next',
              header: 'Next alert',
              type: 'custom',
              width: 110,
              render: (r) => {
                const n = nextInterval(r)
                return n === undefined ? '—' : `${intervalLabel(n)} before`
              },
            },
            { key: 'prio', header: 'Priority', type: 'priority', value: (r) => r.priority },
            {
              key: 'status',
              header: 'Status',
              type: 'status',
              options: [
                { value: 'open', label: 'Open', tone: 'orange' },
                { value: 'done', label: 'Done', tone: 'green' },
              ],
              value: (r) => r.status,
              onChange: (r, v) => update(r.id, { status: v as Reminder['status'] }),
            },
            { key: 'src', header: 'From', width: 100, value: (r) => r.module },
          ]}
        />
      </div>

      {form.open && (
        <ReminderForm open onClose={() => setForm({ open: false })} editing={form.editing} />
      )}
    </div>
  )
}
