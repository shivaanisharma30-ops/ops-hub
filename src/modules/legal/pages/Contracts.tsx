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
import { CONTRACT_STATUS, useContracts, type Contract } from '@/modules/legal/data'

const CONTRACT_TYPES: { value: Contract['contractType']; label: string }[] = [
  { value: 'customer', label: 'Customer' },
  { value: 'vendor', label: 'Vendor' },
  { value: 'employment', label: 'Employment' },
  { value: 'nda', label: 'NDA' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'other', label: 'Other' },
]

export function Contracts() {
  const items = useContracts((s) => s.items)
  const update = useContracts((s) => s.update)
  const reminders = useReminders((s) => s.items)
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Contract | 'new' | null>(null)

  const hasReminder = (contract: Contract) =>
    reminders.some((r) => r.link === `/legal#${contract.id}`)

  const addReminder = (contract: Contract) => {
    if (!contract.renewalDate) return
    useReminders.getState().add({
      title: `Contract renewal: ${contract.title} (${contract.party})`,
      category: 'contracts',
      dueDate: contract.renewalDate,
      intervals: categoryById('contracts').intervals,
      ownerId: contract.ownerId,
      escalateToId: 'u-ceo',
      module: 'legal',
      status: 'open',
      priority: 'high',
      link: `/legal#${contract.id}`,
    })
  }

  const rows = searchRows(items, q, (c) => `${c.title} ${c.party}`)
  return (
    <>
      <BoardToolbar
        search={q}
        onSearch={setQ}
        onNew={() => setEditing('new')}
        newLabel="New contract"
      />
      <Board
        rows={rows}
        titleHeader="Contract"
        title={(c) => c.title}
        onRowClick={setEditing}
        columns={[
          { key: 'party', header: 'Counterparty', type: 'text', width: 180, value: (c) => c.party },
          {
            key: 'type',
            header: 'Type',
            type: 'text',
            width: 130,
            value: (c) =>
              CONTRACT_TYPES.find((type) => type.value === c.contractType)?.label ?? c.contractType,
          },
          {
            key: 'status',
            header: 'Status',
            type: 'status',
            options: CONTRACT_STATUS,
            value: (c) => c.status,
            onChange: (c, v) => update(c.id, { status: v as Contract['status'] }),
          },
          { key: 'owner', header: 'Owner', type: 'person', value: (c) => c.ownerId },
          { key: 'start', header: 'Start', type: 'date', noOverdue: true, value: (c) => c.startDate },
          { key: 'end', header: 'End', type: 'date', value: (c) => c.endDate },
          { key: 'renewal', header: 'Renewal', type: 'date', value: (c) => c.renewalDate },
          {
            key: 'reminder',
            header: 'Reminder',
            type: 'custom',
            width: 130,
            render: (c) =>
              !c.renewalDate || c.status === 'terminated' || c.status === 'expired' ? null : hasReminder(c) ? (
                <span className="text-xs text-tone-green">Reminder set</span>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<BellPlus size={14} />}
                  onClick={() => addReminder(c)}
                >
                  Remind
                </Button>
              ),
          },
        ]}
      />
      {editing && (
        <ContractForm
          editing={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

type Draft = Omit<Contract, 'id' | 'createdAt' | 'updatedAt'>
const users = USERS.map((u) => ({ value: u.id, label: u.name }))

function ContractForm({ editing, onClose }: { editing?: Contract; onClose: () => void }) {
  const me = useCurrentUser()
  const { add, update, remove } = useContracts.getState()
  const [d, setD] = useState<Draft>(
    editing ?? {
      title: '',
      party: '',
      contractType: 'customer',
      ownerId: me.id,
      status: 'draft',
      startDate: daysFromToday(0),
      endDate: daysFromToday(365),
      renewalDate: daysFromToday(335),
    },
  )
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setD((previous) => ({ ...previous, [key]: value }))
  const save = () => {
    if (!d.title.trim() || !d.party.trim()) return
    if (editing) update(editing.id, d)
    else add(d)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Edit contract' : 'New contract'}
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
          <Button onClick={save} disabled={!d.title.trim() || !d.party.trim()}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Contract title" className="col-span-2">
          <Input
            autoFocus
            value={d.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="e.g. Master Services Agreement"
          />
        </Field>
        <Field label="Counterparty">
          <Input
            value={d.party}
            onChange={(e) => set('party', e.target.value)}
            placeholder="Company or person"
          />
        </Field>
        <Field label="Contract type">
          <Select
            value={d.contractType}
            options={CONTRACT_TYPES}
            onChange={(e) => set('contractType', e.target.value as Contract['contractType'])}
          />
        </Field>
        <Field label="Owner">
          <Select
            value={d.ownerId}
            options={users}
            onChange={(e) => set('ownerId', e.target.value)}
          />
        </Field>
        <Field label="Status">
          <Select
            value={d.status}
            options={CONTRACT_STATUS}
            onChange={(e) => set('status', e.target.value as Contract['status'])}
          />
        </Field>
        <Field label="Start date">
          <Input
            type="date"
            value={d.startDate ?? ''}
            onChange={(e) => set('startDate', e.target.value)}
          />
        </Field>
        <Field label="End date">
          <Input
            type="date"
            value={d.endDate ?? ''}
            onChange={(e) => set('endDate', e.target.value)}
          />
        </Field>
        <Field label="Renewal date" className="col-span-2">
          <Input
            type="date"
            value={d.renewalDate ?? ''}
            onChange={(e) => set('renewalDate', e.target.value)}
          />
        </Field>
        <Field label="Document URL" className="col-span-2">
          <Input
            value={d.documentUrl ?? ''}
            onChange={(e) => set('documentUrl', e.target.value)}
            placeholder="SharePoint or document link"
          />
        </Field>
        <Field label="Notes" className="col-span-2">
          <Textarea value={d.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
