import { useMemo, useState } from 'react'
import { Badge, BoardToolbar, Button, Field, Input, Modal, Select, searchRows } from '@/components/ui'
import { useCurrentUser } from '@/core/auth/authStore'
import { USERS } from '@/core/auth/users'
import { formatDate, formatMoney } from '@/core/utils'
import {
  REQUIREMENT_STAGES,
  useRequirements,
  type Requirement,
} from '@/modules/recruitment/data'
import { canManageRecruitmentRecord } from '@/modules/recruitment/RecruitmentCrud'

type Draft = {
  title: string
  description: string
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
  dayRateCurrency: string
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

const displayValue = (value: unknown) => {
  if (value == null) return '-'
  const text = String(value).trim()
  return !text || text === 'undefined' || text === 'null' ? '-' : text
}

const mutedEmpty = (value: unknown) => displayValue(value) === '-' ? 'text-ink-400' : ''

const draftFrom = (item?: Requirement): Draft => ({
  title: item?.title ?? '',
  description: item?.description ?? '',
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
  dayRateCurrency: item?.dayRateCurrency ?? 'GBP',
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

const dayRateValue = (item: Requirement) => {
  if (item.dayRate == null) return '-'
  const currency = displayValue(item.dayRateCurrency)
  if (currency === '-') return String(item.dayRate)
  try {
    return formatMoney(item.dayRate, currency)
  } catch {
    return `${currency} ${item.dayRate}`
  }
}

const priorityTone = (priority: Requirement['priorityLevel']) =>
  priority === 'Critical' ? 'red' : priority === 'High' ? 'orange' : 'blue'

const stageTone = (stage: Requirement['stage']) =>
  stage === 'Closed' ? 'green' : stage === 'Hold' ? 'red' : 'gray'

export function Requirements() {
  const items = useRequirements((state) => state.items)
  const { update, add } = useRequirements.getState()
  const me = useCurrentUser()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Requirement>()
  const [draft, setDraft] = useState<Draft>(draftFrom())
  const [notice, setNotice] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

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

  const searched = useMemo(
    () => searchRows(visible, q, (r) =>
      `${r.roleId} ${r.spoc || ''} ${r.accountManager || ''} ${r.clientName || r.client || ''} ${r.location || ''} ${r.title}`),
    [visible, q],
  )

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

    const title = draft.title.trim() || `${draft.roleId.trim()}${draft.location.trim() ? ` · ${draft.location.trim()}` : ''}`
    const fields = {
      title,
      description: draft.description.trim() || undefined,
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
      dayRateCurrency: draft.dayRateCurrency || undefined,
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
      targetDate: draft.roleClosedDate || editing?.targetDate || draft.roleOpenDate,
    }
    if (editing) update(editing.id, fields)
    else add(fields)
    setNotice(editing ? 'Requirement updated successfully.' : 'Requirement added successfully.')
    setOpen(false)
    setEditing(undefined)
  }

  const isOverdue = (item: Requirement) => {
    if (item.stage === 'Closed') return false
    const closeDate = item.roleClosedDate || item.targetDate
    return !!closeDate && closeDate < today()
  }

  return (
    <>
      <style>{`
        .recruitment-requirements-table {
          max-width: 100%;
          min-width: 0;
          max-height: 70vh;
          overflow-x: scroll;
          overflow-y: auto;
          scrollbar-gutter: stable;
          scrollbar-width: auto;
        }
        .recruitment-requirements-table table {
          table-layout: auto;
          border-collapse: separate;
          border-spacing: 0;
          min-width: 2630px;
        }
        .recruitment-requirements-table th,
        .recruitment-requirements-table td {
          box-sizing: border-box;
          border-left: 1px solid var(--color-line);
          vertical-align: middle;
        }
        .recruitment-requirements-table th {
          position: sticky;
          top: 0;
          z-index: 30;
          height: 56px;
          padding: 12px 16px;
          background: var(--color-canvas);
          font-size: 12px;
          font-weight: 600;
          line-height: 16px;
          text-align: left;
          white-space: nowrap;
        }
        .recruitment-requirements-table td {
          height: 56px;
          min-height: 56px;
          padding: 12px 16px;
          background: var(--color-surface);
          font-size: 14px;
          font-weight: 400;
          line-height: 20px;
          text-align: left;
        }
        .recruitment-requirements-table tbody tr:hover td {
          background: var(--color-canvas);
        }
        .recruitment-requirements-table tbody tr:hover .requirements-role,
        .recruitment-requirements-table tbody tr:hover .requirements-actions {
          background: var(--color-canvas);
        }
        .recruitment-requirements-table tbody tr:not(:last-child) td {
          border-bottom: 1px solid var(--color-line);
        }
        .recruitment-requirements-table .requirements-role {
          position: sticky;
          left: 0;
          z-index: 20;
          box-shadow: 1px 0 0 var(--color-line);
        }
        .recruitment-requirements-table thead .requirements-role {
          z-index: 50;
        }
        .recruitment-requirements-table .requirements-actions {
          position: sticky;
          right: 0;
          z-index: 20;
          box-shadow: -1px 0 0 var(--color-line);
        }
        .recruitment-requirements-table thead .requirements-actions {
          z-index: 50;
        }
        .recruitment-requirements-table .requirements-nowrap {
          white-space: nowrap;
        }
        .recruitment-requirements-table .requirements-wrap {
          white-space: normal;
          overflow-wrap: anywhere;
        }
        .recruitment-requirements-table .requirements-number {
          text-align: right;
        }
        .recruitment-requirements-table .requirements-role-title {
          font-size: 14px;
          font-weight: 600;
          line-height: 20px;
        }
        .recruitment-requirements-table .requirements-role-id {
          font-size: 12px;
          font-weight: 400;
          line-height: 16px;
        }
        .recruitment-requirements-table .requirements-pill {
          height: 24px;
          display: inline-flex;
          align-items: center;
          white-space: nowrap;
        }
      `}</style>
      {notice && <p className="mb-3 text-sm text-tone-green" role="status">{notice}</p>}
      <BoardToolbar search={q} onSearch={setQ} newLabel="New requirement" onNew={() => openModal()} />
      {REQUIREMENT_STAGES.map((group) => {
        const groupItems = searched.filter((item) => item.stage === group.value)
        return (
          <section key={group.value} className="mb-6">
            <h2 className="mb-3 text-base font-semibold text-ink-900">{group.label} ({groupItems.length})</h2>
            {groupItems.length === 0 ? (
              <p className="text-sm text-ink-400">No requirements.</p>
            ) : (
              <div className="recruitment-requirements-table w-full rounded-lg border border-line bg-surface">
                <table className="w-full">
                  <colgroup>
                    <col style={{ width: 240, minWidth: 240 }} />
                    <col style={{ width: 100, minWidth: 100 }} />
                    <col style={{ width: 150, minWidth: 150 }} />
                    <col style={{ width: 170, minWidth: 170 }} />
                    <col style={{ width: 130, minWidth: 130 }} />
                    <col style={{ width: 130, minWidth: 130 }} />
                    <col style={{ width: 120, minWidth: 120 }} />
                    <col style={{ width: 160, minWidth: 160 }} />
                    <col style={{ width: 110, minWidth: 110 }} />
                    <col style={{ width: 150, minWidth: 150 }} />
                    <col style={{ width: 100, minWidth: 100 }} />
                    <col style={{ width: 130, minWidth: 130 }} />
                    <col style={{ width: 130, minWidth: 130 }} />
                    <col style={{ width: 150, minWidth: 150 }} />
                    <col style={{ width: 140, minWidth: 140 }} />
                    <col style={{ width: 120, minWidth: 120 }} />
                    <col style={{ width: 110, minWidth: 110 }} />
                    <col style={{ width: 90, minWidth: 90 }} />
                  </colgroup>
                  <thead>
                    <tr className="text-ink-500">
                      {[
                        'Role', 'Geo', 'SPOC', 'Client Name',
                        'Role Open Date', 'Role Closed Date', 'Priority Level',
                        'Account Manager', 'Day Rate', 'Currency Conversion Rate',
                        'VAT/GST', 'Location', 'Mode of Work', 'Employment Type',
                        'Contract Duration', 'Number of Positions', 'Stage', 'Actions',
                      ].map((label, index) => (
                        <th
                          key={label}
                          className={`${index === 0 ? 'requirements-role' : ''} ${index === 17 ? 'requirements-actions' : ''} ${[8, 9, 10, 15].includes(index) ? 'requirements-number' : ''}`}
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {groupItems.map((item) => (
                      <tr key={item.id}>
                        <td className="requirements-role requirements-wrap text-ink-900">
                          <div className="requirements-role-title requirements-wrap">{displayValue(item.title)}</div>
                          <div className="requirements-role-id requirements-wrap text-ink-500">{displayValue(item.roleId)}</div>
                        </td>
                        <td className={`requirements-nowrap ${mutedEmpty(item.geo)}`}>{displayValue(item.geo)}</td>
                        <td className={`requirements-wrap ${mutedEmpty(item.spoc)}`}>{displayValue(item.spoc)}</td>
                        <td className={`requirements-wrap ${mutedEmpty(item.clientName || item.client)}`}>{displayValue(item.clientName || item.client)}</td>
                        <td className={`requirements-nowrap ${mutedEmpty(item.roleOpenDate)}`}>{item.roleOpenDate ? formatDate(item.roleOpenDate) : '-'}</td>
                        <td className={`requirements-nowrap ${mutedEmpty(item.roleClosedDate)} ${isOverdue(item) ? 'text-tone-red' : ''}`}>
                          {item.roleClosedDate ? formatDate(item.roleClosedDate) : '-'}
                          {isOverdue(item) && <div><Badge tone="red">Overdue</Badge></div>}
                        </td>
                        <td className="requirements-nowrap"><span className="requirements-pill"><Badge tone={priorityTone(item.priorityLevel)}>{displayValue(item.priorityLevel)}</Badge></span></td>
                        <td className={`requirements-wrap ${mutedEmpty(item.accountManager)}`}>{displayValue(item.accountManager)}</td>
                        <td className={`requirements-nowrap requirements-number ${mutedEmpty(dayRateValue(item) === '-' ? '-' : item.dayRate)}`}>{dayRateValue(item)}</td>
                        <td className={`requirements-nowrap requirements-number ${mutedEmpty(item.currencyConversionRate)}`}>{displayValue(item.currencyConversionRate)}</td>
                        <td className={`requirements-nowrap requirements-number ${mutedEmpty(item.vatGst)}`}>{displayValue(item.vatGst)}</td>
                        <td className={`requirements-wrap ${mutedEmpty(item.location)}`}>{displayValue(item.location)}</td>
                        <td className={`requirements-nowrap ${mutedEmpty(item.modeOfWork)}`}>{displayValue(item.modeOfWork)}</td>
                        <td className={`requirements-nowrap ${mutedEmpty(item.employmentType)}`}>{displayValue(item.employmentType)}</td>
                        <td className={`requirements-nowrap ${mutedEmpty(item.contractDuration)}`}>{displayValue(item.contractDuration)}</td>
                        <td className={`requirements-nowrap requirements-number ${item.numberOfPositions == null ? 'text-ink-400' : ''}`}>{item.numberOfPositions == null ? '-' : String(item.numberOfPositions)}</td>
                        <td className="requirements-nowrap"><span className="requirements-pill"><Badge tone={stageTone(item.stage)}>{displayValue(item.stage)}</Badge></span></td>
                        <td className="requirements-actions">
                          {canManageRecruitmentRecord(me, item.recruiterId) && (
                            <Button size="sm" variant="secondary" onClick={() => openModal(item)}>Edit</Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )
      })}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit requirement' : 'Add requirement'}
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={save}>{editing ? 'Save requirement' : 'Add requirement'}</Button></>}
      >
        <div className="grid max-h-[70vh] grid-cols-2 gap-4 overflow-y-auto">
          <Field label="Role title" className="col-span-2"><Input value={draft.title} onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))} /></Field>
          <Field label="Description" className="col-span-2"><Input value={draft.description} onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))} /></Field>
          <Field label="Role ID" hint={errors.roleId}><Input required value={draft.roleId} onChange={(e) => setDraft((p) => ({ ...p, roleId: e.target.value }))} /></Field>
          <Field label="Geo"><Select value={draft.geo} placeholder="Select Geo" options={[{ value: 'Onshore', label: 'Onshore' }, { value: 'Offshore', label: 'Offshore' }]} onChange={(e) => setDraft((p) => ({ ...p, geo: e.target.value }))} /></Field>
          <Field label="SPOC"><Input value={draft.spoc} onChange={(e) => setDraft((p) => ({ ...p, spoc: e.target.value }))} /></Field>
          <Field label="Client Name" hint={errors.clientName}><Input required value={draft.clientName} onChange={(e) => setDraft((p) => ({ ...p, clientName: e.target.value }))} /></Field>
          <Field label="Role Open Date" hint={errors.roleOpenDate}><Input required type="date" value={draft.roleOpenDate} onChange={(e) => setDraft((p) => ({ ...p, roleOpenDate: e.target.value }))} /></Field>
          <Field label="Role Closed Date" hint={errors.roleClosedDate}><Input type="date" value={draft.roleClosedDate} onChange={(e) => setDraft((p) => ({ ...p, roleClosedDate: e.target.value }))} /></Field>
          <Field label="Priority Level"><Select value={draft.priorityLevel} options={[{ value: 'Medium', label: 'Medium' }, { value: 'High', label: 'High' }, { value: 'Critical', label: 'Critical' }]} onChange={(e) => setDraft((p) => ({ ...p, priorityLevel: e.target.value as Requirement['priorityLevel'] }))} /></Field>
          <Field label="Account Manager"><Input value={draft.accountManager} onChange={(e) => setDraft((p) => ({ ...p, accountManager: e.target.value }))} /></Field>
          <Field label="Day Rate" hint={errors.dayRate}><Input value={draft.dayRate} onChange={(e) => setDraft((p) => ({ ...p, dayRate: e.target.value }))} /></Field>
          <Field label="Day Rate Currency"><Select value={draft.dayRateCurrency} options={[{ value: 'GBP', label: 'GBP' }, { value: 'USD', label: 'USD' }, { value: 'EUR', label: 'EUR' }, { value: 'INR', label: 'INR' }]} onChange={(e) => setDraft((p) => ({ ...p, dayRateCurrency: e.target.value }))} /></Field>
          <Field label="Currency Conversion Rate" hint={errors.currencyConversionRate}><Input value={draft.currencyConversionRate} onChange={(e) => setDraft((p) => ({ ...p, currencyConversionRate: e.target.value }))} /></Field>
          <Field label="VAT/GST" hint={errors.vatGst}><Input value={draft.vatGst} onChange={(e) => setDraft((p) => ({ ...p, vatGst: e.target.value }))} /></Field>
          <Field label="Location"><Input value={draft.location} onChange={(e) => setDraft((p) => ({ ...p, location: e.target.value }))} /></Field>
          <Field label="Mode of Work"><Select value={draft.modeOfWork} placeholder="Select Mode of Work" options={[{ value: 'Onsite', label: 'Onsite' }, { value: 'Hybrid', label: 'Hybrid' }, { value: 'Remote', label: 'Remote' }]} onChange={(e) => setDraft((p) => ({ ...p, modeOfWork: e.target.value }))} /></Field>
          <Field label="Employment Type"><Select value={draft.employmentType} placeholder="Select Employment Type" options={[{ value: 'Permanent', label: 'Permanent' }, { value: 'Contract', label: 'Contract' }, { value: 'Intern', label: 'Intern' }]} onChange={(e) => setDraft((p) => ({ ...p, employmentType: e.target.value }))} /></Field>
          <Field label="Contract Duration"><Input value={draft.contractDuration} onChange={(e) => setDraft((p) => ({ ...p, contractDuration: e.target.value }))} /></Field>
          <Field label="Number of Positions" hint={errors.numberOfPositions}><Input required value={draft.numberOfPositions} onChange={(e) => setDraft((p) => ({ ...p, numberOfPositions: e.target.value }))} /></Field>
          <Field label="Stage"><Select required value={draft.stage} options={REQUIREMENT_STAGES} onChange={(e) => setDraft((p) => ({ ...p, stage: e.target.value as Requirement['stage'] }))} /></Field>
          <Field label="Recruiter"><Select value={draft.recruiterId} placeholder="Select recruiter" options={USERS.filter((user) => user.department === 'Recruitment').map((user) => ({ value: user.id, label: user.name }))} onChange={(e) => setDraft((p) => ({ ...p, recruiterId: e.target.value }))} /></Field>
        </div>
      </Modal>
    </>
  )
}
