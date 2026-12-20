import { useState } from 'react'
import { BellPlus } from 'lucide-react'
import {
  Board,
  BoardToolbar,
  Button,
  Field,
  Input,
  Modal,
  Select,
  Textarea,
  searchRows,
} from '@/components/ui'
import { USERS } from '@/core/auth/users'
import { useCurrentUser } from '@/core/auth/authStore'
import { useReminders } from '@/core/reminders/reminderStore'
import { categoryById } from '@/core/reminders/categories'
import { daysFromToday } from '@/core/utils'
import { POLICY_STATUS, usePolicies, type Policy } from '@/modules/legal/data'

const POLICY_CATEGORIES: { value: Policy['category']; label: string }[] = [
  { value: 'employment', label: 'Employment' },
  { value: 'data_protection', label: 'Data protection' },
  { value: 'security', label: 'Security' },
  { value: 'conduct', label: 'Code of conduct' },
  { value: 'finance', label: 'Finance' },
  { value: 'health_safety', label: 'Health & safety' },
  { value: 'other', label: 'Other' },
]

export function Policies() {
  const items = usePolicies((s) => s.items)
  const update = usePolicies((s) => s.update)
  const reminders = useReminders((s) => s.items)
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Policy | 'new' | null>(null)

  const hasReminder = (policy: Policy) =>
    reminders.some((r) => r.link === `/legal/policies#${policy.id}`)

  const addReminder = (policy: Policy) => {
    if (!policy.reviewDate) return
    useReminders.getState().add({
      title: `Policy review: ${policy.title}`,
      category: 'compliance',
      dueDate: policy.reviewDate,
      intervals: categoryById('compliance').intervals,
      ownerId: policy.ownerId,
      escalateToId: 'u-ceo',
      module: 'legal',
      status: 'open',
      priority: 'high',
      link: `/legal/policies#${policy.id}`,
    })
  }

  const rows = searchRows(items, q, (policy) =>
    `${policy.title} ${POLICY_CATEGORIES.find((category) => category.value === policy.category)?.label ?? ''}`,
  )

  return (
    <>
      <BoardToolbar
        search={q}
        onSearch={setQ}
        onNew={() => setEditing('new')}
        newLabel="New policy"
      />
      <Board
        rows={rows}
        titleHeader="Policy"
        title={(policy) => policy.title}
        onRowClick={setEditing}
        columns={[
          {
            key: 'category',
            header: 'Category',
            type: 'text',
            width: 150,
            value: (policy) =>
              POLICY_CATEGORIES.find((category) => category.value === policy.category)?.label ??
              policy.category,
          },
          {
            key: 'status',
            header: 'Status',
            type: 'status',
            options: POLICY_STATUS,
            value: (policy) => policy.status,
            onChange: (policy, value) => update(policy.id, { status: value as Policy['status'] }),
          },
          { key: 'owner', header: 'Owner', type: 'person', value: (policy) => policy.ownerId },
          {
            key: 'effective',
            header: 'Effective',
            type: 'date',
            noOverdue: true,
            value: (policy) => policy.effectiveDate,
          },
          { key: 'review', header: 'Review', type: 'date', value: (policy) => policy.reviewDate },
          {
            key: 'reminder',
            header: 'Reminder',
            type: 'custom',
            width: 130,
            render: (policy) =>
              !policy.reviewDate || policy.status === 'archived' ? null : hasReminder(policy) ? (
                <span className="text-xs text-tone-green">Reminder set</span>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<BellPlus size={14} />}
                  onClick={() => addReminder(policy)}
                >
                  Remind
                </Button>
              ),
          },
        ]}
      />
      {editing && (
        <PolicyForm
          editing={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

type Draft = Omit<Policy, 'id' | 'createdAt' | 'updatedAt'>
const users = USERS.map((user) => ({ value: user.id, label: user.name }))

function PolicyForm({ editing, onClose }: { editing?: Policy; onClose: () => void }) {
  const me = useCurrentUser()
  const { add, update, remove } = usePolicies.getState()
  const [draft, setDraft] = useState<Draft>(
    editing ?? {
      title: '',
      category: 'other',
      ownerId: me.id,
      status: 'draft',
      effectiveDate: daysFromToday(0),
      reviewDate: daysFromToday(365),
    },
  )

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((previous) => ({ ...previous, [key]: value }))

  const save = () => {
    if (!draft.title.trim()) return
    if (editing) update(editing.id, draft)
    else add(draft)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Edit policy' : 'New policy'}
      width="max-w-2xl"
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
          <Button onClick={save} disabled={!draft.title.trim()}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Policy title" className="col-span-2">
          <Input
            autoFocus
            value={draft.title}
            onChange={(event) => set('title', event.target.value)}
            placeholder="e.g. Information Security Policy"
          />
        </Field>
        <Field label="Category">
          <Select
            value={draft.category}
            options={POLICY_CATEGORIES}
            onChange={(event) => set('category', event.target.value as Policy['category'])}
          />
        </Field>
        <Field label="Status">
          <Select
            value={draft.status}
            options={POLICY_STATUS}
            onChange={(event) => set('status', event.target.value as Policy['status'])}
          />
        </Field>
        <Field label="Owner">
          <Select
            value={draft.ownerId}
            options={users}
            onChange={(event) => set('ownerId', event.target.value)}
          />
        </Field>
        <Field label="Effective date">
          <Input
            type="date"
            value={draft.effectiveDate ?? ''}
            onChange={(event) => set('effectiveDate', event.target.value)}
          />
        </Field>
        <Field label="Next review date" className="col-span-2">
          <Input
            type="date"
            value={draft.reviewDate ?? ''}
            onChange={(event) => set('reviewDate', event.target.value)}
          />
        </Field>
        <Field label="Document URL" className="col-span-2">
          <Input
            value={draft.documentUrl ?? ''}
            onChange={(event) => set('documentUrl', event.target.value)}
            placeholder="SharePoint or document link"
          />
        </Field>
        <Field label="Notes" className="col-span-2">
          <Textarea
            value={draft.notes ?? ''}
            onChange={(event) => set('notes', event.target.value)}
          />
        </Field>
      </div>
    </Modal>
  )
}
