import { useEffect, useState } from 'react'
import {
  Board,
  BoardToolbar,
  Button,
  Field,
  Input,
  Modal,
  Select,
  searchRows,
} from '@/components/ui'
import { useCurrentUser } from '@/core/auth/authStore'
import { USERS } from '@/core/auth/users'
import { daysFromToday } from '@/core/utils'
import {
  REQUIREMENT_STAGES,
  useClients,
  useRequirements,
  useSubmissions,
  type Requirement,
} from '@/modules/recruitment/data'
import { canManageRecruitmentRecord, ConfirmDeleteModal } from '@/modules/recruitment/RecruitmentCrud'

type Draft = {
  title: string
  clientId: string
  recruiterId: string
  openings: string
  stage: Requirement['stage']
  priority: Requirement['priority']
  targetDate: string
}

const draftFrom = (item?: Requirement): Draft => ({
  title: item?.title ?? '',
  clientId: item?.clientId ?? '',
  recruiterId: item?.recruiterId ?? '',
  openings: item ? String(item.openings) : '1',
  stage: item?.stage ?? 'open',
  priority: item?.priority ?? 'medium',
  targetDate: item?.targetDate ?? daysFromToday(30),
})

export function Requirements() {
  const items = useRequirements((state) => state.items)
  const { update, add, remove } = useRequirements.getState()
  const clients = useClients((state) => state.items)
  const submissions = useSubmissions((state) => state.items)
  const me = useCurrentUser()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Requirement>()
  const [draft, setDraft] = useState<Draft>(draftFrom())
  const [deleting, setDeleting] = useState<Requirement>()
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (open) setDraft(draftFrom(editing))
  }, [open, editing])

  const visible = me.role === 'recruiter' ? items.filter((r) => r.recruiterId === me.id) : items

  const openModal = (item?: Requirement) => {
    setEditing(item)
    setDraft(draftFrom(item))
    setOpen(true)
  }

  const save = () => {
    if (!draft.title.trim()) return
    const client = clients.find((item) => item.id === draft.clientId)
    const fields = {
      title: draft.title.trim(),
      client: client?.companyName ?? '',
      clientId: draft.clientId,
      recruiterId: draft.recruiterId || me.id,
      openings: Number(draft.openings || 0),
      stage: draft.stage,
      priority: draft.priority,
      targetDate: draft.targetDate,
    }
    if (editing) {
      update(editing.id, fields)
      setNotice('Requirement updated successfully.')
    } else {
      add(fields)
      setNotice('Requirement added successfully.')
    }
    setOpen(false)
    setEditing(undefined)
  }

  const linked = (item: Requirement) =>
    submissions.filter((submission) => submission.requirementId === item.id).length
      ? [`${submissions.filter((submission) => submission.requirementId === item.id).length} submission(s)`]
      : []

  return (
    <>
      {notice && <p className="mb-3 text-sm text-tone-green" role="status">{notice}</p>}
      <BoardToolbar search={q} onSearch={setQ} newLabel="New requirement" onNew={() => openModal()} />
      <Board
        rows={searchRows(visible, q, (r) => r.title + r.client)}
        groups={REQUIREMENT_STAGES.map(({ value, label, tone }) => ({ id: value, label, tone }))}
        groupOf={(r) => r.stage}
        titleHeader="Role"
        title={(r) => (
          <div className="flex items-center justify-between gap-2">
            <span>{r.title}</span>
            {canManageRecruitmentRecord(me, r.recruiterId) && (
              <span className="flex gap-1">
                <Button size="sm" variant="secondary" onClick={(event) => { event.stopPropagation(); openModal(r) }}>Edit</Button>
                <Button size="sm" variant="danger" onClick={(event) => { event.stopPropagation(); setDeleting(r) }}>Delete</Button>
              </span>
            )}
          </div>
        )}
        columns={[
          { key: 'client', header: 'Client', value: (r) => r.client },
          { key: 'recruiter', header: 'Recruiter', type: 'person', value: (r) => r.recruiterId },
          { key: 'openings', header: 'Openings', type: 'number', value: (r) => r.openings },
          { key: 'submitted', header: 'Submitted', type: 'number', value: (r) => submissions.filter((submission) => submission.requirementId === r.id).length },
          { key: 'stage', header: 'Stage', type: 'status', options: REQUIREMENT_STAGES, value: (r) => r.stage, onChange: (r, v) => update(r.id, { stage: v as Requirement['stage'] }) },
          { key: 'prio', header: 'Priority', type: 'priority', value: (r) => r.priority },
          { key: 'target', header: 'Target date', type: 'date', value: (r) => r.targetDate },
        ]}
      />
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit requirement' : 'Add requirement'}
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={save}>{editing ? 'Save requirement' : 'Add requirement'}</Button></>}
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Role title" className="col-span-2"><Input value={draft.title} onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))} /></Field>
          <Field label="Client" className="col-span-2"><Select value={draft.clientId} placeholder="Select client" options={clients.map((client) => ({ value: client.id, label: client.companyName }))} onChange={(e) => setDraft((p) => ({ ...p, clientId: e.target.value }))} /></Field>
          <Field label="Recruiter"><Select value={draft.recruiterId} placeholder="Select recruiter" options={USERS.filter((user) => user.department === 'Recruitment').map((user) => ({ value: user.id, label: user.name }))} onChange={(e) => setDraft((p) => ({ ...p, recruiterId: e.target.value }))} /></Field>
          <Field label="Openings"><Input type="number" value={draft.openings} onChange={(e) => setDraft((p) => ({ ...p, openings: e.target.value }))} /></Field>
          <Field label="Stage"><Select value={draft.stage} options={REQUIREMENT_STAGES} onChange={(e) => setDraft((p) => ({ ...p, stage: e.target.value as Requirement['stage'] }))} /></Field>
          <Field label="Priority"><Select value={draft.priority} options={[{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }, { value: 'critical', label: 'Critical' }]} onChange={(e) => setDraft((p) => ({ ...p, priority: e.target.value as Requirement['priority'] }))} /></Field>
          <Field label="Target date" className="col-span-2"><Input type="date" value={draft.targetDate} onChange={(e) => setDraft((p) => ({ ...p, targetDate: e.target.value }))} /></Field>
        </div>
      </Modal>
      {deleting && (
        <ConfirmDeleteModal open entity="requirement" name={`"${deleting.title}"`} links={linked(deleting)} onCancel={() => setDeleting(undefined)} onConfirm={() => { remove(deleting.id); setDeleting(undefined); setNotice('Requirement deleted successfully.') }} />
      )}
    </>
  )
}
