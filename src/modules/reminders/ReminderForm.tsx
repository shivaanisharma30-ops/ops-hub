import { useState } from 'react'
import { X } from 'lucide-react'
import { Button, Field, Input, Modal, Select, Textarea } from '@/components/ui'
import { categoryById, intervalLabel, REMINDER_CATEGORIES } from '@/core/reminders/categories'
import { useReminders, type Reminder } from '@/core/reminders/reminderStore'
import { USERS } from '@/core/auth/users'
import { useCurrentUser } from '@/core/auth/authStore'
import { daysFromToday } from '@/core/utils'
import type { Priority } from '@/core/types'

type Draft = Omit<Reminder, 'id' | 'createdAt' | 'updatedAt'>

const PRESETS = [360, 180, 90, 60, 30, 15, 14, 7, 3, 2, 1]
const userOptions = USERS.map((u) => ({ value: u.id, label: u.name }))

export function ReminderForm({
  open,
  onClose,
  editing,
}: {
  open: boolean
  onClose: () => void
  editing?: Reminder
}) {
  const user = useCurrentUser()
  const { add, update, remove } = useReminders.getState()
  const [d, setD] = useState<Draft>(
    () =>
      editing ?? {
        title: '',
        category: 'contracts',
        dueDate: daysFromToday(30),
        intervals: categoryById('contracts').intervals,
        ownerId: user.id,
        module: 'reminders',
        status: 'open',
        priority: 'medium',
      },
  )
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }))

  const toggleInterval = (n: number) =>
    set(
      'intervals',
      (d.intervals.includes(n) ? d.intervals.filter((i) => i !== n) : [...d.intervals, n]).sort(
        (a, b) => b - a,
      ),
    )

  const save = () => {
    if (!d.title.trim()) return
    if (editing) update(editing.id, d)
    else add(d)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit reminder' : 'New reminder'}
      footer={
        <>
          {editing && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={() => (remove(editing.id), onClose())}
            >
              Delete
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>{editing ? 'Save' : 'Create reminder'}</Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="What needs to happen?" className="col-span-2">
          <Input
            autoFocus
            value={d.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="e.g. Renew Acme Bank MSA"
          />
        </Field>
        <Field label="Category" hint="Picking a category fills in its default alert intervals.">
          <Select
            value={d.category}
            options={REMINDER_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))}
            onChange={(e) =>
              setD((p) => ({
                ...p,
                category: e.target.value,
                intervals: categoryById(e.target.value).intervals,
              }))
            }
          />
        </Field>
        <Field label="Due date">
          <Input type="date" value={d.dueDate} onChange={(e) => set('dueDate', e.target.value)} />
        </Field>
        <Field label="Alert me before due" className="col-span-2">
          <div className="flex flex-wrap gap-1.5">
            {[...new Set([...PRESETS, ...d.intervals])]
              .sort((a, b) => b - a)
              .map((n) => {
                const on = d.intervals.includes(n)
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => toggleInterval(n)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-line text-ink-500 hover:border-ink-400'}`}
                  >
                    {intervalLabel(n)} {on && <X size={11} />}
                  </button>
                )
              })}
          </div>
        </Field>
        <Field label="Responsible person">
          <Select
            value={d.ownerId}
            options={userOptions}
            onChange={(e) => set('ownerId', e.target.value)}
          />
        </Field>
        <Field label="Escalate to (if overdue)">
          <Select
            value={d.escalateToId ?? ''}
            placeholder="No escalation"
            options={userOptions}
            onChange={(e) => set('escalateToId', e.target.value || undefined)}
          />
        </Field>
        <Field label="Priority">
          <Select
            value={d.priority}
            options={['critical', 'high', 'medium', 'low'].map((p) => ({
              value: p,
              label: p[0].toUpperCase() + p.slice(1),
            }))}
            onChange={(e) => set('priority', e.target.value as Priority)}
          />
        </Field>
        <Field label="Status">
          <Select
            value={d.status}
            options={[
              { value: 'open', label: 'Open' },
              { value: 'done', label: 'Done' },
            ]}
            onChange={(e) => set('status', e.target.value as Draft['status'])}
          />
        </Field>
        <Field label="Notes" className="col-span-2">
          <Textarea value={d.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
