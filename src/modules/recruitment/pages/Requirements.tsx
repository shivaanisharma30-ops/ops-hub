import { useEffect, useMemo, useState } from 'react'
import { Board, BoardToolbar, Button, Field, Input, Modal, Select, searchRows } from '@/components/ui'
import { Can } from '@/core/auth/Can'
import { useCan } from '@/core/auth/authStore'
import { useCurrentUser } from '@/core/auth/authStore'
import { USERS } from '@/core/auth/users'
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
  roleId: string
  geo: string
  spoc: string
  clientName: string
  clientId: string
  roleOpenDate: string
  roleClosedDate: string
  priorityLevel: Requirement['priorityLevel'] | ''
  accountManager: string
  dayRate: string
  currencyConversionRate: string
  vatGst: string
  location: string
  modeOfWork: string
  employmentType: string
  contractDuration: string
  numberOfPositions: string
  stage: Requirement['stage']
  recruiterId: string
}

const today = () => new Date().toISOString().slice(0, 10)

const draftFrom = (item?: Requirement): Draft => ({
  title: item?.title ?? '',
  roleId: item?.roleId ?? '',
  geo: item?.geo ?? '',
  spoc: item?.spoc ?? '',
  clientName: item?.clientName ?? item?.client ?? '',
  clientId: item?.clientId ?? '',
  roleOpenDate: item?.roleOpenDate ?? item?.targetDate ?? today(),
  roleClosedDate: item?.roleClosedDate ?? '',
  priorityLevel: item?.priorityLevel ?? 'Medium',
  accountManager: item?.accountManager ?? '',
  dayRate: item?.dayRate == null ? '' : String(item.dayRate),
  currencyConversionRate: item?.currencyConversionRate == null ? '' : String(item.currencyConversionRate),
  vatGst: item?.vatGst == null ? '' : String(item.vatGst),
  location: item?.location ?? '',
  modeOfWork: item?.modeOfWork ?? '',
  employmentType: item?.employmentType ?? '',
  contractDuration: item?.contractDuration ?? '',
  numberOfPositions: item?.numberOfPositions == null ? '1' : String(item.numberOfPositions),
  stage: item?.stage ?? 'Open',
  recruiterId: item?.recruiterId ?? '',
})

const numeric = (value: string) => value === '' || /^-?(?:\d+|\d*\.\d+)$/.test(value.trim())

export function Requirements() {
  const items = useRequirements((state) => state.items)
  const { update, add, remove } = useRequirements.getState()
  const clients = useClients((state) => state.items)
  const submissions = useSubmissions((state) => state.items)
  const me = useCurrentUser()
  const canSeeCommercial = useCan('recruitment.salary.view')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Requirement>()
  const [draft, setDraft] = useState<Draft>(draftFrom())
  const [deleting, setDeleting] = useState<Requirement>()
  const [notice, setNotice] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (open) setDraft(draftFrom(editing))
  }, [open, editing])

  const visible = me.role === 'recruiter'
    ? items.filter((r) => r.recruiterId === me.id)
    : me.role === 'senior_recruiter'
      ? items.filter((r) => r.recruiterId === 'u-jagdish' || r.recruiterId === 'u-soundarya' || r.recruiterId === me.id)
      : items

  const openModal = (item?: Requirement) => {
    setEditing(item)
    setDraft(draftFrom(item))
    setErrors({})
    setOpen(true)
  }

  const clientSuggestions = useMemo(() => {
    const query = draft.clientName.trim().toLowerCase()
    if (!query) return []
    return clients.filter((client) => client.companyName.toLowerCase().includes(query)).slice(0, 6)
  }, [clients, draft.clientName])

  const save = () => {
    const nextErrors: Record<string, string> = {}
    if (!draft.roleId.trim()) nextErrors.roleId = 'Role ID is required.'
    if (!draft.clientName.trim()) nextErrors.clientName = 'Client Name is required.'
    if (!draft.roleOpenDate) nextErrors.roleOpenDate = 'Role Open Date is required.'
    if (!draft.stage) nextErrors.stage = 'Stage is required.'
    if (!draft.numberOfPositions.trim()) nextErrors.numberOfPositions = 'Number of Positions is required.'
    const duplicate = items.some((item) =>
      item.roleId.trim().toLowerCase() === draft.roleId.trim().toLowerCase() && item.id !== editing?.id)
    if (duplicate) nextErrors.roleId = 'Role ID already exists.'
    if (draft.roleClosedDate && draft.roleOpenDate && draft.roleClosedDate < draft.roleOpenDate)
      nextErrors.roleClosedDate = 'Role Closed Date cannot be before Role Open Date.'
    ;(['dayRate', 'currencyConversionRate', 'vatGst', 'numberOfPositions'] as const).forEach((field) => {
      if (draft[field] && !numeric(draft[field])) nextErrors[field] = 'Use numbers only.'
    })
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    const roleTitle = draft.title.trim()
    const title = roleTitle || `${draft.roleId.trim()}${draft.location.trim() ? ` · ${draft.location.trim()}` : ''}`
    const fields = {
      title,
      roleId: draft.roleId.trim(),
      geo: (draft.geo || undefined) as Requirement['geo'],
      spoc: draft.spoc.trim() || undefined,
      clientName: draft.clientName.trim(),
      client: draft.clientName.trim(),
      clientId: draft.clientId || undefined,
      roleOpenDate: draft.roleOpenDate,
      roleClosedDate: draft.roleClosedDate || undefined,
      priorityLevel: draft.priorityLevel || 'Medium',
      accountManager: draft.accountManager.trim() || undefined,
      dayRate: draft.dayRate ? Number(draft.dayRate) : undefined,
      currencyConversionRate: draft.currencyConversionRate ? Number(draft.currencyConversionRate) : undefined,
      vatGst: draft.vatGst ? Number(draft.vatGst) : undefined,
      location: draft.location.trim() || undefined,
      modeOfWork: (draft.modeOfWork || undefined) as Requirement['modeOfWork'],
      employmentType: (draft.employmentType || undefined) as Requirement['employmentType'],
      contractDuration: draft.contractDuration.trim() || undefined,
      numberOfPositions: Number(draft.numberOfPositions),
      openings: Number(draft.numberOfPositions),
      stage: draft.stage,
      priority: (draft.priorityLevel === 'Critical' ? 'critical' : draft.priorityLevel === 'High' ? 'high' : 'medium') as Requirement['priority'],
      recruiterId: draft.recruiterId || me.id,
      targetDate: draft.roleOpenDate,
    }
    if (editing) update(editing.id, fields)
    else add(fields)
    setNotice(editing ? 'Requirement updated successfully.' : 'Requirement added successfully.')
    setOpen(false)
    setEditing(undefined)
  }

  const linked = (item: Requirement) =>
    submissions.filter((submission) => submission.requirementId === item.id).length
      ? [`${submissions.filter((submission) => submission.requirementId === item.id).length} submission(s)`]
      : []

  const commercialColumns = canSeeCommercial ? [
    { key: 'dayRate', header: 'Day Rate', type: 'text' as const, value: (r: Requirement) => r.dayRate ?? '—' },
    { key: 'conversion', header: 'Currency Conversion Rate', type: 'text' as const, value: (r: Requirement) => r.currencyConversionRate ?? '—' },
    { key: 'vat', header: 'VAT/GST', type: 'text' as const, value: (r: Requirement) => r.vatGst ?? '—' },
  ] : []

  return (
    <>
      {notice && <p className="mb-3 text-sm text-tone-green" role="status">{notice}</p>}
      <BoardToolbar search={q} onSearch={setQ} newLabel="New requirement" onNew={() => openModal()} />
      <Board
        rows={searchRows(visible, q, (r) => `${r.roleId} ${r.clientName || r.client} ${r.spoc || ''} ${r.accountManager || ''}`)}
        groups={REQUIREMENT_STAGES.map(({ value, label, tone }) => ({ id: value, label, tone }))}
        groupOf={(r) => r.stage}
        titleHeader="Role"
        title={(r) => (
          <div className="flex items-center justify-between gap-2">
            <span>{r.roleId} · {r.title}</span>
            {canManageRecruitmentRecord(me, r.recruiterId) && (
              <span className="flex shrink-0 gap-1">
                <Button size="sm" variant="secondary" onClick={(event) => { event.stopPropagation(); openModal(r) }}>Edit</Button>
                <Button size="sm" variant="danger" onClick={(event) => { event.stopPropagation(); setDeleting(r) }}>Delete</Button>
              </span>
            )}
          </div>
        )}
        columns={[
          { key: 'client', header: 'Client Name', width: 150, value: (r) => r.clientName || r.client || '—' },
          { key: 'geo', header: 'Geo', width: 90, value: (r) => r.geo || '—' },
          { key: 'location', header: 'Location', width: 120, value: (r) => r.location || '—' },
          { key: 'stage', header: 'Stage', width: 100, type: 'status', options: REQUIREMENT_STAGES, value: (r) => r.stage, onChange: (r, v) => update(r.id, { stage: v as Requirement['stage'] }) },
          { key: 'priority', header: 'Priority Level', width: 110, value: (r) => r.priorityLevel },
          { key: 'positions', header: 'Number of Positions', width: 120, type: 'number', value: (r) => r.numberOfPositions },
          { key: 'openDate', header: 'Role Open Date', width: 120, type: 'date', value: (r) => r.roleOpenDate },
          ...commercialColumns,
        ]}
      />
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit requirement' : 'Add requirement'}
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={save}>{editing ? 'Save requirement' : 'Add requirement'}</Button></>}
      >
        <div className="grid max-h-[70vh] grid-cols-2 gap-4 overflow-y-auto">
          <Field label="Role title" className="col-span-2"><Input value={draft.title} onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))} /></Field>
          <Field label="Role ID" hint={errors.roleId}><Input required value={draft.roleId} onChange={(e) => setDraft((p) => ({ ...p, roleId: e.target.value }))} /></Field>
          <Field label="Geo"><Select value={draft.geo} placeholder="Select Geo" options={[{ value: 'Onshore', label: 'Onshore' }, { value: 'Offshore', label: 'Offshore' }]} onChange={(e) => setDraft((p) => ({ ...p, geo: e.target.value }))} /></Field>
          <Field label="SPOC"><Input value={draft.spoc} onChange={(e) => setDraft((p) => ({ ...p, spoc: e.target.value }))} /></Field>
          <Field label="Client Name" hint={errors.clientName}>
            <Input required value={draft.clientName} onChange={(e) => {
              const value = e.target.value
              const exact = clients.find((client) => client.companyName.toLowerCase() === value.trim().toLowerCase())
              setDraft((p) => ({ ...p, clientName: value, clientId: exact?.id ?? '' }))
            }} />
            {draft.clientName && clientSuggestions.length > 0 && (
              <div className="mt-1 rounded-md border border-line bg-surface">
                {clientSuggestions.map((client) => (
                  <button key={client.id} type="button" className="block w-full px-3 py-1 text-left text-sm hover:bg-canvas" onClick={() => setDraft((p) => ({ ...p, clientName: client.companyName, clientId: client.id }))}>{client.companyName}</button>
                ))}
              </div>
            )}
          </Field>
          <Field label="Role Open Date" hint={errors.roleOpenDate}><Input required type="date" value={draft.roleOpenDate} onChange={(e) => setDraft((p) => ({ ...p, roleOpenDate: e.target.value }))} /></Field>
          <Field label="Role Closed Date" hint={errors.roleClosedDate}><Input type="date" value={draft.roleClosedDate} onChange={(e) => setDraft((p) => ({ ...p, roleClosedDate: e.target.value }))} /></Field>
          <Field label="Priority Level"><Select value={draft.priorityLevel} options={[{ value: 'Medium', label: 'Medium' }, { value: 'High', label: 'High' }, { value: 'Critical', label: 'Critical' }]} onChange={(e) => setDraft((p) => ({ ...p, priorityLevel: e.target.value as Requirement['priorityLevel'] }))} /></Field>
          <Field label="Account Manager"><Input value={draft.accountManager} onChange={(e) => setDraft((p) => ({ ...p, accountManager: e.target.value }))} /></Field>
          <Can permission="recruitment.salary.view">
            <Field label="Day Rate" hint={errors.dayRate}><Input value={draft.dayRate} onChange={(e) => setDraft((p) => ({ ...p, dayRate: e.target.value }))} /></Field>
          </Can>
          <Can permission="recruitment.salary.view">
            <Field label="Currency Conversion Rate" hint={errors.currencyConversionRate}><Input value={draft.currencyConversionRate} onChange={(e) => setDraft((p) => ({ ...p, currencyConversionRate: e.target.value }))} /></Field>
          </Can>
          <Can permission="recruitment.salary.view">
            <Field label="VAT/GST" hint={errors.vatGst}><Input value={draft.vatGst} onChange={(e) => setDraft((p) => ({ ...p, vatGst: e.target.value }))} /></Field>
          </Can>
          <Field label="Location"><Input value={draft.location} onChange={(e) => setDraft((p) => ({ ...p, location: e.target.value }))} /></Field>
          <Field label="Mode of Work"><Select value={draft.modeOfWork} placeholder="Select Mode of Work" options={[{ value: 'Onsite', label: 'Onsite' }, { value: 'Hybrid', label: 'Hybrid' }, { value: 'Remote', label: 'Remote' }]} onChange={(e) => setDraft((p) => ({ ...p, modeOfWork: e.target.value }))} /></Field>
          <Field label="Employment Type"><Select value={draft.employmentType} placeholder="Select Employment Type" options={[{ value: 'Permanent', label: 'Permanent' }, { value: 'Contract', label: 'Contract' }, { value: 'Intern', label: 'Intern' }]} onChange={(e) => setDraft((p) => ({ ...p, employmentType: e.target.value }))} /></Field>
          <Field label="Contract Duration"><Input value={draft.contractDuration} onChange={(e) => setDraft((p) => ({ ...p, contractDuration: e.target.value }))} /></Field>
          <Field label="Number of Positions" hint={errors.numberOfPositions}><Input required value={draft.numberOfPositions} onChange={(e) => setDraft((p) => ({ ...p, numberOfPositions: e.target.value }))} /></Field>
          <Field label="Stage"><Select required value={draft.stage} options={REQUIREMENT_STAGES} onChange={(e) => {
            const stage = e.target.value as Requirement['stage']
            setDraft((p) => ({ ...p, stage, roleClosedDate: stage === 'Closed' && !p.roleClosedDate ? today() : p.roleClosedDate }))
          }} /></Field>
          <Field label="Recruiter"><Select value={draft.recruiterId} placeholder="Select recruiter" options={USERS.filter((user) => user.department === 'Recruitment').map((user) => ({ value: user.id, label: user.name }))} onChange={(e) => setDraft((p) => ({ ...p, recruiterId: e.target.value }))} /></Field>
        </div>
      </Modal>
      {deleting && (
        <ConfirmDeleteModal open entity="requirement" name={`"${deleting.title}"`} links={linked(deleting)} onCancel={() => setDeleting(undefined)} onConfirm={() => { remove(deleting.id); setDeleting(undefined); setNotice('Requirement deleted successfully.') }} />
      )}
    </>
  )
}
