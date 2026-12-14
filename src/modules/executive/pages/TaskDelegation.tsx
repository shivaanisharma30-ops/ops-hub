import { useState } from 'react'
import {
  Board,
  BoardToolbar,
  Button,
  Field,
  Input,
  Modal,
  Select,
  searchRows,
  Textarea,
} from '@/components/ui'
import { USERS } from '@/core/auth/users'
import { useCurrentUser } from '@/core/auth/authStore'
import type { Priority } from '@/core/types'
import { daysFromToday } from '@/core/utils'
import { TASK_STATUS, useExecTasks, type ExecTask } from '@/modules/executive/data'

const KIND_LABEL: Record<ExecTask['kind'], string> = {
  task: 'Task',
  approval: 'Approval',
  meeting: 'Meeting',
}

export function TaskDelegation() {
  const items = useExecTasks((s) => s.items)
  const update = useExecTasks((s) => s.update)
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<ExecTask | 'new' | null>(null)

  const rows = searchRows(items, q, (t) => t.title)
  return (
    <>
      <BoardToolbar
        search={q}
        onSearch={setQ}
        onNew={() => setEditing('new')}
        newLabel="New request"
      />
      <Board
        rows={rows}
        groups={[
          { id: 'task', label: 'Tasks', tone: 'blue' },
          { id: 'approval', label: 'Approvals', tone: 'purple' },
          { id: 'meeting', label: 'Meetings', tone: 'teal' },
        ]}
        groupOf={(t) => t.kind}
        titleHeader="Request"
        title={(t) => t.title}
        onRowClick={setEditing}
        columns={[
          { key: 'by', header: 'Requested by', type: 'person', value: (t) => t.requestedBy },
          { key: 'to', header: 'Assigned to', type: 'person', value: (t) => t.assigneeId },
          {
            key: 'status',
            header: 'Status',
            type: 'status',
            options: TASK_STATUS,
            value: (t) => t.status,
            onChange: (t, v) => update(t.id, { status: v as ExecTask['status'] }),
          },
          { key: 'prio', header: 'Priority', type: 'priority', value: (t) => t.priority },
          { key: 'due', header: 'Due', type: 'date', value: (t) => t.dueDate },
        ]}
      />
      {editing && (
        <TaskForm
          editing={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

type Draft = Omit<ExecTask, 'id' | 'createdAt' | 'updatedAt'>
const users = USERS.map((u) => ({ value: u.id, label: u.name }))

function TaskForm({ editing, onClose }: { editing?: ExecTask; onClose: () => void }) {
  const me = useCurrentUser()
  const { add, update, remove } = useExecTasks.getState()
  const [d, setD] = useState<Draft>(
    editing ?? {
      title: '',
      kind: 'task',
      requestedBy: me.id,
      assigneeId: me.id,
      status: 'not_started',
      priority: 'medium',
      dueDate: daysFromToday(3),
    },
  )
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }))
  const save = () => {
    if (!d.title.trim()) return
    if (editing) update(editing.id, d)
    else add(d)
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Edit request' : 'New executive request'}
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
          <Button onClick={save}>Save</Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Title" className="col-span-2">
          <Input autoFocus value={d.title} onChange={(e) => set('title', e.target.value)} />
        </Field>
        <Field label="Type">
          <Select
            value={d.kind}
            options={Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))}
            onChange={(e) => set('kind', e.target.value as ExecTask['kind'])}
          />
        </Field>
        <Field label="Priority">
          <Select
            value={d.priority}
            options={['critical', 'high', 'medium', 'low'].map((p) => ({ value: p, label: p }))}
            onChange={(e) => set('priority', e.target.value as Priority)}
          />
        </Field>
        <Field label="Requested by">
          <Select
            value={d.requestedBy}
            options={users}
            onChange={(e) => set('requestedBy', e.target.value)}
          />
        </Field>
        <Field label="Assign to">
          <Select
            value={d.assigneeId}
            options={users}
            onChange={(e) => set('assigneeId', e.target.value)}
          />
        </Field>
        <Field label="Due date">
          <Input
            type="date"
            value={d.dueDate ?? ''}
            onChange={(e) => set('dueDate', e.target.value)}
          />
        </Field>
        {d.kind === 'meeting' && (
          <Field label="Time">
            <Input type="time" value={d.time ?? ''} onChange={(e) => set('time', e.target.value)} />
          </Field>
        )}
        <Field label="Notes" className="col-span-2">
          <Textarea value={d.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
