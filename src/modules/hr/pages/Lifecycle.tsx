import { useState } from 'react'
import { Board, BoardToolbar, Button, Card, Field, Input, Modal, Select, Textarea, Badge } from '@/components/ui'
import { useCan } from '@/core/auth/authStore'
import { useEmployees, useOnboardingTasks, useOffboardingTasks } from '@/modules/hr/data'
import type { OnboardingTask, OffboardingTask } from '@/modules/hr/types'

export default function Lifecycle({ initialView = 'onboarding' }: { initialView?: 'onboarding' | 'offboarding' } = {}) {
  const employees = useEmployees((s) => s.items)
  const onboarding = useOnboardingTasks((s) => s.items)
  const addOnboarding = useOnboardingTasks((s) => s.add)
  const updateOnboarding = useOnboardingTasks((s) => s.update)
  const offboarding = useOffboardingTasks((s) => s.items)
  const addOffboarding = useOffboardingTasks((s) => s.add)
  const updateOffboarding = useOffboardingTasks((s) => s.update)
  const canManage = useCan('hr.settings.manage')
  const [view, setView] = useState<'onboarding' | 'offboarding'>(initialView)
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState({ employeeId: '', title: '', ownerUserId: '', dueDate: '', status: 'pending' as 'pending' | 'in_progress' | 'completed', category: 'joining' as OnboardingTask['category'], notes: '' })

  return (
    <div className="space-y-4">
      <Card padded><div className="flex gap-2">
        <Button size="sm" variant={view === 'onboarding' ? 'primary' : 'ghost'} onClick={() => setView('onboarding')}>Onboarding</Button>
        <Button size="sm" variant={view === 'offboarding' ? 'primary' : 'ghost'} onClick={() => setView('offboarding')}>Offboarding</Button>
      </div></Card>
      {view === 'onboarding' && <>
        <BoardToolbar search="" onSearch={() => undefined} onNew={canManage ? () => setModal(true) : undefined} newLabel="Add onboarding task" />
        <Board rows={onboarding} title={(task) => task.title} titleHeader="Task" columns={[
          { key: 'employee', header: 'Employee', render: (task) => {
            const employee = employees.find((item) => item.id === task.employeeId)
            return employee ? `${employee.firstName} ${employee.lastName}` : '—'
          } },
          { key: 'category', header: 'Category', render: (task) => task.category },
          { key: 'owner', header: 'Owner', type: 'person', value: (task) => task.ownerUserId },
          { key: 'due', header: 'Due', type: 'date', value: (task) => task.dueDate },
          { key: 'status', header: 'Status', type: 'status', value: (task) => task.status, options: [
            { value: 'pending', label: 'Pending', tone: 'gray' }, { value: 'in_progress', label: 'In progress', tone: 'orange' },
            { value: 'completed', label: 'Completed', tone: 'green' },
          ], onChange: canManage ? (task, value) => updateOnboarding(task.id, { status: value as OnboardingTask['status'] }) : undefined },
        ]} emptyText="No onboarding tasks" />
      </>}
      {view === 'offboarding' && <>
        <BoardToolbar search="" onSearch={() => undefined} onNew={canManage ? () => setModal(true) : undefined} newLabel="Add offboarding task" />
        <Board rows={offboarding} title={(task) => task.title} titleHeader="Task" columns={[
          { key: 'employee', header: 'Employee', render: (task) => {
            const employee = employees.find((item) => item.id === task.employeeId)
            return employee ? `${employee.firstName} ${employee.lastName}` : '—'
          } },
          { key: 'category', header: 'Category', render: (task) => task.category },
          { key: 'owner', header: 'Owner', type: 'person', value: (task) => task.ownerUserId },
          { key: 'lwd', header: 'Last working date', type: 'date', value: (task) => task.lastWorkingDate },
          { key: 'interview', header: 'Exit interview', render: (task) => <Badge tone={task.exitInterviewStatus === 'completed' ? 'green' : 'blue'}>{task.exitInterviewStatus?.replace('_', ' ') ?? 'not scheduled'}</Badge> },
          { key: 'status', header: 'Status', type: 'status', value: (task) => task.status, options: [
            { value: 'pending', label: 'Pending', tone: 'gray' }, { value: 'in_progress', label: 'In progress', tone: 'orange' },
            { value: 'completed', label: 'Completed', tone: 'green' },
          ], onChange: canManage ? (task, value) => updateOffboarding(task.id, { status: value as OffboardingTask['status'] }) : undefined },
        ]} emptyText="No offboarding tasks" />
      </>}

      <Modal open={modal} onClose={() => setModal(false)} title={view === 'onboarding' ? 'Add onboarding task' : 'Add offboarding task'}
        footer={<><Button variant="ghost" onClick={() => setModal(false)}>Cancel</Button><Button onClick={() => {
          if (!form.employeeId || !form.title.trim()) return
          if (view === 'onboarding') addOnboarding({ ...form, category: form.category })
          else addOffboarding({ employeeId: form.employeeId, title: form.title, ownerUserId: form.ownerUserId || undefined, dueDate: form.dueDate || undefined, status: form.status, category: 'exit', notes: form.notes, exitInterviewStatus: 'not_scheduled' })
          setModal(false)
        }}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Employee"><Select value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} placeholder="Select employee" options={employees.map((e) => ({ value: e.id, label: `${e.firstName} ${e.lastName}` }))} /></Field>
          <Field label="Task"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          {view === 'onboarding' && <Field label="Category"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as OnboardingTask['category'] })} options={[
            { value: 'joining', label: 'Joining' }, { value: 'document', label: 'Document' }, { value: 'it', label: 'IT' },
            { value: 'people', label: 'People' }, { value: 'finance', label: 'Finance' },
          ]} /></Field>}
          <Field label="Owner user ID"><Input value={form.ownerUserId} onChange={(e) => setForm({ ...form, ownerUserId: e.target.value })} /></Field>
          <Field label="Due date"><Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></Field>
          <Field label="Notes" className="sm:col-span-2"><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
        </div>
      </Modal>
    </div>
  )
}
