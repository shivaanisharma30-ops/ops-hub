import { useEffect, useState } from 'react'
import { BellPlus, Eye } from 'lucide-react'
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
import { daysFromToday, daysUntil } from '@/core/utils'
import {
  deleteContractDocument,
  getContractDocument,
  listContractDocumentIds,
  saveContractDocument,
} from '@/modules/legal/contractDocuments'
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
  const [uploadedDocumentIds, setUploadedDocumentIds] = useState<Set<string>>(new Set())
  const [documentError, setDocumentError] = useState<string | null>(null)

  useEffect(() => {
    items.forEach((contract) => {
      const status = effectiveContractStatus(contract)
      if (status !== contract.status) {
        update(contract.id, { status })
      }
    })
  }, [items, update])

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

  const rows = searchRows(items, q, (c) => `${c.title} ${c.party}`)
  return (
    <>
      {documentError && (
        <p role="alert" className="mb-3 text-sm text-tone-red">
          {documentError}
        </p>
      )}
      <BoardToolbar
        search={q}
        onSearch={setQ}
        onNew={() => setEditing('new')}
        newLabel="New contract"
      />
      <Board
        rows={rows}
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
            value: effectiveContractStatus,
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

function effectiveContractStatus(contract: Pick<Contract, 'status' | 'endDate'>): Contract['status'] {
  if (contract.status === 'terminated') return 'terminated'
  if (contract.endDate && daysUntil(contract.endDate) < 0) {
    return 'expired'
  }
  if (contract.status === 'expired' && contract.endDate) return 'active'
  return contract.status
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
  return error instanceof Error ? error.message : 'An unexpected document error occurred.'
}

type Draft = Omit<Contract, 'id' | 'createdAt' | 'updatedAt'>
const users = USERS.map((u) => ({ value: u.id, label: u.name }))

function ContractForm({
  editing,
  onClose,
  onCreated,
  onDocumentSaved,
  onDocumentRemoved,
}: {
  editing?: Contract
  onClose: () => void
  onCreated: (contract: Contract) => void
  onDocumentSaved: (id: string) => void
  onDocumentRemoved: (id: string) => void
}) {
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
  const [storedDocumentName, setStoredDocumentName] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [removeUploadedFile, setRemoveUploadedFile] = useState(false)
  const [documentLoading, setDocumentLoading] = useState(!!editing)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (!editing) {
      setStoredDocumentName(null)
      setDocumentLoading(false)
      return
    }
    let active = true
    setDocumentLoading(true)
    getContractDocument(editing.id)
      .then((document) => {
        if (active) {
          setStoredDocumentName(document?.name ?? null)
          setDocumentLoading(false)
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setFormError(`Unable to load the uploaded document: ${errorMessage(error)}`)
          setDocumentLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [editing?.id])

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setD((previous) => ({ ...previous, [key]: value }))
  const setEndDate = (endDate: string) =>
    setD((previous) => {
      const next = { ...previous, endDate }
      return { ...next, status: effectiveContractStatus(next) }
    })
  const save = async () => {
    if (!d.title.trim() || !d.party.trim()) return
    setSaving(true)
    setFormError(null)
    try {
      const contractDraft = { ...d, status: effectiveContractStatus(d) }
      let contract = editing
      if (!contract) {
        contract = add(contractDraft)
        onCreated(contract)
      }

      if (selectedFile) {
        await saveContractDocument(contract.id, selectedFile)
        setStoredDocumentName(selectedFile.name)
        onDocumentSaved(contract.id)
      } else if (removeUploadedFile) {
        await deleteContractDocument(contract.id)
        setStoredDocumentName(null)
        onDocumentRemoved(contract.id)
      }

      if (editing) update(editing.id, contractDraft)
      onClose()
    } catch (error) {
      setFormError(`Unable to save the contract document: ${errorMessage(error)}`)
    } finally {
      setSaving(false)
    }
  }
  const deleteContract = async () => {
    if (!editing) return
    setSaving(true)
    setFormError(null)
    try {
      if (storedDocumentName) {
        await deleteContractDocument(editing.id)
        onDocumentRemoved(editing.id)
      }
      remove(editing.id)
      onClose()
    } catch (error) {
      setFormError(`Unable to delete the uploaded document: ${errorMessage(error)}`)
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
              disabled={saving || documentLoading}
              onClick={deleteContract}
            >
              Delete
            </Button>
          )}
          <Button variant="secondary" onClick={onClose} disabled={saving || documentLoading}>
            Cancel
          </Button>
          <Button
            onClick={save}
            disabled={!d.title.trim() || !d.party.trim() || saving || documentLoading}
          >
            {saving ? 'Saving…' : 'Save'}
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
            value={effectiveContractStatus(d)}
            options={CONTRACT_STATUS}
            onChange={(e) =>
              set(
                'status',
                effectiveContractStatus({
                  ...d,
                  status: e.target.value as Contract['status'],
                }),
              )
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
            onChange={(e) => setEndDate(e.target.value)}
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
        <Field label="Upload contract PDF" className="col-span-2">
          <Input
            type="file"
            accept=".pdf,application/pdf"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (!file) return
              if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
                setSelectedFile(null)
                setFormError('Choose a PDF file to upload.')
                event.target.value = ''
                return
              }
              setSelectedFile(file)
              setRemoveUploadedFile(false)
              setFormError(null)
            }}
          />
          {storedDocumentName && (
            <div className="mt-2 flex items-center justify-between gap-2 text-sm text-ink-500">
              <span className="truncate">
                {removeUploadedFile ? 'Will remove: ' : 'Uploaded: '}
                {storedDocumentName}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={saving || documentLoading || !!selectedFile}
                onClick={() => setRemoveUploadedFile((current) => !current)}
              >
                {removeUploadedFile ? 'Keep document' : 'Remove upload'}
              </Button>
            </div>
          )}
          {selectedFile && (
            <p className="mt-2 text-sm text-ink-500">Selected: {selectedFile.name}</p>
          )}
        </Field>
        {formError && (
          <p role="alert" className="col-span-2 text-sm text-tone-red">
            {formError}
          </p>
        )}
        <Field label="Notes" className="col-span-2">
          <Textarea value={d.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
