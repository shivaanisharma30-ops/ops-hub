import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BellPlus, Download, Eye } from 'lucide-react'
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
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { useReminders } from '@/core/reminders/reminderStore'
import { categoryById } from '@/core/reminders/categories'
import { daysFromToday, formatMoney } from '@/core/utils'
import {
  deleteContractDocument,
  getContractDocument,
  listContractDocumentIds,
  saveContractDocument,
} from '@/modules/legal/contractDocuments'
import {
  CONTRACT_STATUS,
  useContracts,
  useContractRequests,
  useCounterparties,
  type Contract,
  type ContractStatus,
  type Counterparty,
} from '@/modules/legal/data'
import { daysToExpiry, noticeDeadline } from '@/modules/legal/lib/dates'
import { contractsToCsv } from '@/modules/legal/lib/csv'
import { nextContractNumber } from '@/modules/legal/lib/numbering'
import { autoStatus, canTransition, nextActions } from '@/modules/legal/lib/lifecycle'
import { migrateContracts } from '@/modules/legal/lib/migration'

const CONTRACT_TYPES: { value: Contract['contractType']; label: string }[] = [
  { value: 'customer', label: 'Customer' },
  { value: 'vendor', label: 'Vendor' },
  { value: 'employment', label: 'Employment' },
  { value: 'nda', label: 'NDA' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'other', label: 'Other' },
  { value: 'msa', label: 'Master Services Agreement (MSA)' },
  { value: 'sow', label: 'Statement of Work (SOW)' },
  { value: 'dpa', label: 'Data Processing Addendum (DPA)' },
  { value: 'consultant', label: 'Consultant Agreement' },
]

const CONTRACT_VIEWS = [
  { value: 'all', label: 'All contracts' },
  { value: 'mine', label: 'My contracts' },
  { value: 'expiring', label: 'Expiring soon' },
  { value: 'signature', label: 'Awaiting signature' },
  { value: 'nda', label: 'NDAs' },
  { value: 'msa_sow', label: 'MSAs & SOWs' },
  { value: 'confidential', label: 'Confidential' },
]

const GROUP_BY = [
  { value: 'none', label: 'No grouping' },
  { value: 'status', label: 'Status' },
  { value: 'type', label: 'Contract type' },
  { value: 'entity', label: 'Entity' },
  { value: 'owner', label: 'Owner' },
]

const ENTITY_LABELS: Record<NonNullable<Contract['entity']>, string> = {
  derisk360_uk: 'Derisk360 UK',
  thegen_ai_india: 'TheGen AI India',
  other: 'Other',
}

const ENTITY_GROUPS = Object.entries(ENTITY_LABELS).map(([id, label]) => ({
  id,
  label,
  tone: 'blue' as const,
}))

type ContractView = (typeof CONTRACT_VIEWS)[number]['value']
type GroupBy = (typeof GROUP_BY)[number]['value']

export function Contracts() {
  const items = useContracts((s) => s.items)
  const update = useContracts((s) => s.update)
  const reminders = useReminders((s) => s.items)
  const requests = useContractRequests((s) => s.items)
  const counterparties = useCounterparties((s) => s.items)
  const currentUser = useCurrentUser()
  const canEdit = useCan('legal.edit')
  const canViewConfidential = useCan('legal.edit') || useCan('legal.admin')
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [view, setView] = useState<ContractView>('all')
  const [groupBy, setGroupBy] = useState<GroupBy>('none')
  const [editing, setEditing] = useState<Contract | 'new' | null>(null)
  const [uploadedDocumentIds, setUploadedDocumentIds] = useState<Set<string>>(new Set())
  const [documentError, setDocumentError] = useState<string | null>(null)

  useEffect(() => {
    migrateContracts()
  }, [])

  useEffect(() => {
    if (view === 'confidential' && !canViewConfidential) setView('all')
  }, [canViewConfidential, view])

  useEffect(() => {
    const editId = searchParams.get('edit')
    if (!editId) return
    const contract = canEdit ? items.find((item) => item.id === editId) : undefined
    if (contract) setEditing(contract)
    setSearchParams((current) => {
      current.delete('edit')
      return current
    }, { replace: true })
  }, [canEdit, items, searchParams, setSearchParams])

  useEffect(() => {
    let active = true
    listContractDocumentIds()
      .then((ids) => {
        if (active) setUploadedDocumentIds(new Set(ids))
      })
      .catch((error: unknown) => {
        if (active) setDocumentError(errorMessage(error))
      })
    return () => {
      active = false
    }
  }, [])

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

  const ownerRequestContractIds = useMemo(
    () =>
      new Set(
        requests
          .filter((request) => request.requesterId === currentUser.id && request.contractId)
          .map((request) => request.contractId as string),
      ),
    [requests, currentUser.id],
  )

  const accessibleContracts = items.filter((contract) => {
    const hasConfidentialAccess =
      !contract.confidential ||
      contract.ownerId === currentUser.id ||
      canViewConfidential ||
      currentUser.role === 'admin'
    if (!hasConfidentialAccess) return false
    return (
      canEdit ||
      currentUser.role === 'admin' ||
      contract.ownerId === currentUser.id ||
      ownerRequestContractIds.has(contract.id)
    )
  })

  const visibleContracts = accessibleContracts.filter((contract) => {
    switch (view) {
      case 'mine':
        return contract.ownerId === currentUser.id
      case 'expiring': {
        const days = daysToExpiry(contract)
        return (
          ['active', 'expiring_soon'].includes(autoStatus(contract).status) &&
          days !== undefined &&
          days >= 0 &&
          days <= 90
        )
      }
      case 'signature':
        return ['out_for_signature', 'partially_signed'].includes(autoStatus(contract).status)
      case 'nda':
        return contract.contractType === 'nda'
      case 'msa_sow':
        return contract.contractType === 'msa' || contract.contractType === 'sow'
      case 'confidential':
        return canViewConfidential && !!contract.confidential
      default:
        return true
    }
  })

  const rows = searchRows(visibleContracts, q, (contract) =>
    [
      contract.contractNumber,
      contract.title,
      contract.party,
      ...(contract.tags ?? []),
      contract.body,
    ].filter(Boolean).join(' '),
  )

  const groupOptions = useMemo(() => {
    if (groupBy === 'status') {
      return CONTRACT_STATUS.map(({ value, label, tone }) => ({ id: value, label, tone }))
    }
    if (groupBy === 'type') {
      return CONTRACT_TYPES.map(({ value, label }, index) => ({
        id: value,
        label,
        tone: (['blue', 'purple', 'green', 'orange', 'teal', 'gray'][index % 6]) as
          | 'blue'
          | 'purple'
          | 'green'
          | 'orange'
          | 'teal'
          | 'gray',
      }))
    }
    if (groupBy === 'entity') return ENTITY_GROUPS
    if (groupBy === 'owner') {
      return [...new Set(rows.map((contract) => contract.ownerId))].map((id) => ({
        id,
        label: USERS.find((user) => user.id === id)?.name ?? 'Unknown owner',
        tone: 'blue' as const,
      }))
    }
    return undefined
  }, [groupBy, rows])

  const groupOf = (contract: Contract) => {
    switch (groupBy) {
      case 'status':
        return autoStatus(contract).status
      case 'type':
        return contract.contractType
      case 'entity':
        return contract.entity ?? ''
      case 'owner':
        return contract.ownerId
      default:
        return ''
    }
  }

  const downloadCsv = () => {
    const blob = new Blob([contractsToCsv(rows)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = window.document.createElement('a')
    link.href = url
    link.download = `legal-contracts-${new Date().toISOString().slice(0, 10)}.csv`
    window.document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <>
      <BoardToolbar
        search={q}
        onSearch={setQ}
        onNew={canEdit ? () => setEditing('new') : undefined}
        newLabel="New contract"
      >
        <Select
          aria-label="Contract view"
          value={view}
          options={CONTRACT_VIEWS.filter(
            (option) => option.value !== 'confidential' || canViewConfidential,
          )}
          onChange={(event) => setView(event.target.value as ContractView)}
          className="w-40"
        />
        <Select
          aria-label="Group contracts by"
          value={groupBy}
          options={GROUP_BY}
          onChange={(event) => setGroupBy(event.target.value as GroupBy)}
          className="w-36"
        />
        <Button
          variant="secondary"
          icon={<Download size={15} />}
          disabled={rows.length === 0}
          onClick={downloadCsv}
        >
          Export CSV
        </Button>
      </BoardToolbar>
      {documentError && (
        <p role="alert" className="mb-3 text-sm text-tone-red">
          {documentError}
        </p>
      )}
      <Board
        rows={rows}
        groups={groupOptions}
        groupOf={groupOptions ? groupOf : undefined}
        titleHeader="Contract"
        title={(c) => {
          const documentUrl = safeDocumentUrl(c.documentUrl)
          const hasUpload = uploadedDocumentIds.has(c.id)
          return (
            <div className="flex min-w-0 items-center justify-between gap-2">
              <span className="truncate">{c.title}</span>
              <Button
                size="sm"
                variant="secondary"
                icon={<Eye size={14} />}
                disabled={!documentUrl && !hasUpload}
                title={
                  hasUpload
                    ? 'View the uploaded contract PDF'
                    : documentUrl
                      ? 'Open contract document in a new tab'
                      : 'Add a document URL or upload a contract PDF'
                }
                onClick={async (event) => {
                  event.stopPropagation()
                  setDocumentError(null)
                  if (hasUpload) {
                    const tab = window.open('', '_blank')
                    if (!tab) {
                      setDocumentError('Allow pop-ups to view the uploaded contract PDF.')
                      return
                    }
                    tab.opener = null
                    try {
                      const uploadedDocument = await getContractDocument(c.id)
                      if (!uploadedDocument) {
                        tab.close()
                        setDocumentError('The uploaded contract PDF could not be found.')
                        return
                      }
                      tab.location.href = URL.createObjectURL(uploadedDocument.file)
                    } catch (error) {
                      tab.close()
                      setDocumentError(
                        `Unable to open the uploaded contract PDF: ${errorMessage(error)}`,
                      )
                    }
                    return
                  }
                  if (documentUrl) {
                    window.open(documentUrl, '_blank', 'noopener,noreferrer')
                  }
                }}
              >
                View document
              </Button>
            </div>
          )
        }}
        onRowClick={(contract) => navigate(`/legal/contracts/${encodeURIComponent(contract.id)}`)}
        columns={[
          {
            key: 'number',
            header: 'Number',
            type: 'text',
            width: 130,
            value: (contract) => contract.contractNumber ?? 'Unnumbered',
          },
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
            type: 'custom',
            width: 150,
            render: (contract) => {
              const status = autoStatus(contract).status
              const allowed = nextActions({ status }, currentUser.role).filter(
                (action) => {
                  if (
                    ['pending_approval', 'expiring_soon', 'expired', 'renewed'].includes(
                      action.status,
                    )
                  ) {
                    return false
                  }
                  return !(
                    status === 'pending_approval' &&
                    ['approved', 'rejected', 'draft'].includes(action.status)
                  )
                },
              )
              const currentOption = CONTRACT_STATUS.find((option) => option.value === status)
              const options = [
                ...(currentOption ? [{ value: status, label: currentOption.label }] : []),
                ...allowed.map((action) => ({
                  value: action.status,
                  label: action.label,
                })),
              ]
              return (
                <Select
                  aria-label={`Status for ${contract.title}`}
                  value={status}
                  disabled={!canEdit || allowed.length === 0}
                  options={options}
                  className="min-w-36 px-2 py-1 text-xs"
                  onClick={(event) => event.stopPropagation()}
                  onChange={(event) => {
                    const to = event.target.value as ContractStatus
                    if (canTransition(status, to, currentUser.role)) {
                      update(contract.id, { status: to })
                    }
                  }}
                />
              )
            },
          },
          { key: 'owner', header: 'Owner', type: 'person', value: (c) => c.ownerId },
          {
            key: 'entity',
            header: 'Entity',
            type: 'text',
            value: (contract) =>
              contract.entity ? ENTITY_LABELS[contract.entity] : 'Not specified',
          },
          {
            key: 'value',
            header: 'Value',
            type: 'custom',
            render: (contract) =>
              contract.value !== undefined ? (
                <span className="whitespace-nowrap text-xs">
                  {formatMoney(contract.value, contract.currency)}
                </span>
              ) : (
                <span className="text-ink-400">—</span>
              ),
          },
          { key: 'start', header: 'Start', type: 'date', noOverdue: true, value: (c) => c.startDate },
          { key: 'end', header: 'End', type: 'date', value: (c) => c.endDate },
          {
            key: 'notice',
            header: 'Notice deadline',
            type: 'date',
            value: noticeDeadline,
          },
          {
            key: 'days-left',
            header: 'Days left',
            type: 'custom',
            width: 90,
            render: (contract) => {
              const days = daysToExpiry(contract)
              if (days === undefined) return <span className="text-ink-400">—</span>
              return (
                <span className={days < 0 ? 'text-tone-red' : 'text-ink-700'}>
                  {days}
                </span>
              )
            },
          },
          { key: 'renewal', header: 'Renewal', type: 'date', value: (c) => c.renewalDate },
          {
            key: 'auto-renew',
            header: 'Auto-renew',
            type: 'text',
            value: (contract) => contract.autoRenew ? 'Yes' : 'No',
          },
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
                  onClick={(event) => {
                    event.stopPropagation()
                    addReminder(c)
                  }}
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
          canEdit={canEdit}
          hasDocument={editing !== 'new' && editing ? uploadedDocumentIds.has(editing.id) : false}
          counterparties={counterparties}
          onCreateCounterparty={(name, kind) =>
            useCounterparties.getState().add({ name, kind }).id
          }
          onClose={() => setEditing(null)}
          onCreated={setEditing}
          onDocumentSaved={(id) => {
            setUploadedDocumentIds((current) => new Set(current).add(id))
            setDocumentError(null)
          }}
          onDocumentRemoved={(id) => {
            setUploadedDocumentIds((current) => {
              const next = new Set(current)
              next.delete(id)
              return next
            })
            setDocumentError(null)
          }}
        />
      )}
    </>
  )
}

type Draft = Omit<Contract, 'id' | 'createdAt' | 'updatedAt'>
const users = USERS.map((u) => ({ value: u.id, label: u.name }))

function ContractForm({
  editing,
  canEdit,
  hasDocument,
  counterparties,
  onCreateCounterparty,
  onClose,
  onCreated,
  onDocumentSaved,
  onDocumentRemoved,
}: {
  editing?: Contract
  canEdit: boolean
  hasDocument: boolean
  counterparties: Counterparty[]
  onCreateCounterparty: (name: string, kind: Counterparty['kind']) => string
  onClose: () => void
  onCreated: (contract: Contract) => void
  onDocumentSaved: (id: string) => void
  onDocumentRemoved: (id: string) => void
}) {
  const me = useCurrentUser()
  const contracts = useContracts((state) => state.items)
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
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [createCounterparty, setCreateCounterparty] = useState(false)
  const [tagsText, setTagsText] = useState((editing?.tags ?? []).join(', '))
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setD((previous) => ({ ...previous, [key]: value }))
  const matchingCounterparty = counterparties.find(
    (counterparty) => counterparty.name.trim().toLowerCase() === d.party.trim().toLowerCase(),
  )

  const save = async () => {
    if (!canEdit) return
    if (!d.title.trim() || !d.party.trim()) return
    if (d.startDate && d.endDate && d.endDate < d.startDate) {
      setError('The end date must be on or after the start date.')
      return
    }
    if (file && (!file.name.toLowerCase().endsWith('.pdf') || file.type && file.type !== 'application/pdf')) {
      setError('Upload a PDF contract document.')
      return
    }

    setSaving(true)
    setError('')
    let counterpartyId = matchingCounterparty?.id
    if (!counterpartyId && createCounterparty) {
      const kind: Counterparty['kind'] =
        d.contractType === 'vendor'
          ? 'vendor'
          : ['employment', 'consultant'].includes(d.contractType)
            ? 'employee'
            : d.contractType === 'partnership'
              ? 'partner'
              : ['customer', 'msa', 'sow'].includes(d.contractType)
                ? 'client'
                : 'other'
      counterpartyId = onCreateCounterparty(d.party.trim(), kind)
    }
    const draft = {
      ...d,
      counterpartyId,
      tags: tagsText.split(',').map((tag) => tag.trim()).filter(Boolean),
    }
    let contract: Contract
    if (editing) {
      const lifecycle = autoStatus(draft)
      const patch = { ...draft, ...lifecycle }
      update(editing.id, patch)
      contract = { ...editing, ...patch }
    } else {
      const contractNumber = nextContractNumber(useContracts.getState().items)
      contract = add({ ...draft, ...autoStatus(draft), contractNumber })
      onCreated(contract)
    }

    try {
      if (file) {
        await saveContractDocument(contract.id, file)
        onDocumentSaved(contract.id)
      }
    } catch (cause) {
      setError(`The contract was saved, but its document could not be uploaded: ${errorMessage(cause)}`)
      setSaving(false)
      return
    }

    setSaving(false)
    onClose()
  }

  const deleteCurrentContract = async () => {
    if (!editing) return
    setSaving(true)
    try {
      await deleteContractDocument(editing.id)
      onDocumentRemoved(editing.id)
      remove(editing.id)
      onClose()
    } catch (cause) {
      setError(`Unable to delete the contract document: ${errorMessage(cause)}`)
    } finally {
      setSaving(false)
    }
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
                  disabled={saving || !canEdit}
              onClick={deleteCurrentContract}
            >
              Delete
            </Button>
          )}
          <Button variant="secondary" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || !canEdit || !d.title.trim() || !d.party.trim()}>
            {saving ? 'Saving...' : 'Save'}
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
          {matchingCounterparty ? (
            <span className="mt-1 block text-xs text-tone-green">
              Linked to {matchingCounterparty.name}
            </span>
          ) : d.party.trim() ? (
            <label className="mt-2 flex items-center gap-2 text-xs text-ink-500">
              <Input
                type="checkbox"
                className="h-4 w-4"
                checked={createCounterparty}
                onChange={(event) => setCreateCounterparty(event.target.checked)}
              />
              Add this counterparty to the directory
            </label>
          ) : null}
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
        <Field label="Legal entity">
          <Select
            value={d.entity ?? ''}
            options={[
              { value: '', label: 'Not specified' },
              ...Object.entries(ENTITY_LABELS).map(([value, label]) => ({ value, label })),
            ]}
            onChange={(event) => set('entity', (event.target.value || undefined) as Contract['entity'])}
          />
        </Field>
        <Field label="Department">
          <Select
            value={d.departmentId ?? ''}
            options={[
              { value: '', label: 'Not specified' },
              { value: 'executive', label: 'Executive' },
              { value: 'recruitment', label: 'Recruitment' },
              { value: 'finance', label: 'Finance' },
              { value: 'hr', label: 'HR' },
              { value: 'legal', label: 'Legal' },
              { value: 'other', label: 'Other' },
            ]}
            onChange={(event) =>
              set('departmentId', (event.target.value || undefined) as Contract['departmentId'])
            }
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
        <Field label="Signed date">
          <Input
            type="date"
            value={d.signedDate ?? ''}
            onChange={(event) => set('signedDate', event.target.value || undefined)}
          />
        </Field>
        <Field label="Parent contract">
          <Select
            value={d.parentContractId ?? ''}
            options={[
              { value: '', label: 'No parent contract' },
              ...contracts
                .filter((contract) => contract.id !== editing?.id)
                .map((contract) => ({
                  value: contract.id,
                  label: contract.contractNumber
                    ? `${contract.contractNumber} — ${contract.title}`
                    : contract.title,
                })),
            ]}
            onChange={(event) =>
              set('parentContractId', event.target.value || undefined)
            }
          />
        </Field>
        <Field label="Contract value">
          <Input
            type="number"
            min="0"
            step="0.01"
            value={d.value ?? ''}
            onChange={(event) =>
              set('value', event.target.value ? Number(event.target.value) : undefined)
            }
          />
        </Field>
        <Field label="Currency">
          <Select
            value={d.currency ?? 'GBP'}
            options={['GBP', 'INR', 'USD', 'EUR'].map((value) => ({ value, label: value }))}
            onChange={(event) => set('currency', event.target.value as Contract['currency'])}
          />
        </Field>
        <Field label="Notice period (days)">
          <Input
            type="number"
            min="0"
            step="1"
            value={d.noticePeriodDays ?? ''}
            onChange={(event) =>
              set('noticePeriodDays', event.target.value ? Number(event.target.value) : undefined)
            }
          />
        </Field>
        <Field label="Renewal term (months)">
          <Input
            type="number"
            min="1"
            step="1"
            value={d.renewalTermMonths ?? ''}
            onChange={(event) =>
              set('renewalTermMonths', event.target.value ? Number(event.target.value) : undefined)
            }
          />
        </Field>
        <Field label="Governing law" className="col-span-2">
          <Input
            value={d.governingLaw ?? ''}
            onChange={(event) => set('governingLaw', event.target.value || undefined)}
          />
        </Field>
        <Field label="Tags (comma-separated)" className="col-span-2">
          <Input value={tagsText} onChange={(event) => setTagsText(event.target.value)} />
        </Field>
        <Field label="Auto-renewing">
          <Input
            type="checkbox"
            className="h-4 w-4"
            checked={!!d.autoRenew}
            onChange={(event) => set('autoRenew', event.target.checked)}
          />
        </Field>
        <Field label="Confidential">
          <Input
            type="checkbox"
            className="h-4 w-4"
            checked={!!d.confidential}
            onChange={(event) => set('confidential', event.target.checked)}
          />
        </Field>
        <Field label="Document URL" className="col-span-2">
          <Input
            value={d.documentUrl ?? ''}
            onChange={(e) => set('documentUrl', e.target.value)}
            placeholder="SharePoint or document link"
          />
        </Field>
        <Field label="Upload contract document (PDF)" className="col-span-2">
          <Input
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null)
              setError('')
            }}
          />
          {hasDocument && !file && (
            <p className="mt-1 text-xs text-tone-green">A contract PDF is already uploaded.</p>
          )}
        </Field>
        <Field label="Notes" className="col-span-2">
          <Textarea value={d.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
        </Field>
        {error && <p className="col-span-2 text-sm text-tone-red">{error}</p>}
      </div>
    </Modal>
  )
}

function safeDocumentUrl(value?: string) {
  if (!value?.trim()) return null
  try {
    const url = new URL(value.trim(), window.location.href)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unknown document error'
}
