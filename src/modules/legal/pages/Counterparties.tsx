import { useState } from 'react'
import { Board, BoardToolbar, Button, Field, Input, Modal, Select, Textarea, searchRows } from '@/components/ui'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import {
  useContracts,
  useContractRequests,
  useCounterparties,
  type Counterparty,
} from '@/modules/legal/data'

const COUNTERPARTY_KINDS: { value: Counterparty['kind']; label: string }[] = [
  { value: 'client', label: 'Client' },
  { value: 'vendor', label: 'Vendor' },
  { value: 'partner', label: 'Partner' },
  { value: 'employee', label: 'Employee' },
  { value: 'other', label: 'Other' },
]

type CounterpartyDraft = Omit<Counterparty, 'id' | 'createdAt' | 'updatedAt'>

export function Counterparties() {
  const counterparties = useCounterparties((state) => state.items)
  const contracts = useContracts((state) => state.items)
  const requests = useContractRequests((state) => state.items)
  const canEdit = useCan('legal.edit')
  const canViewConfidential = useCan('legal.edit') || useCan('legal.admin')
  const currentUser = useCurrentUser()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Counterparty | 'new' | null>(null)

  const rows = searchRows(
    counterparties,
    query,
    (counterparty) =>
      [
        counterparty.name,
        counterparty.legalName,
        counterparty.contactName,
        counterparty.contactEmail,
        counterparty.country,
      ]
        .filter(Boolean)
        .join(' '),
  )
  const visibleContractIds = new Set(
    contracts
      .filter(
        (contract) =>
          (!contract.confidential ||
            contract.ownerId === currentUser.id ||
            canViewConfidential ||
            currentUser.role === 'admin') &&
          (canEdit ||
            currentUser.role === 'admin' ||
            contract.ownerId === currentUser.id ||
            requests.some(
              (request) =>
                request.contractId === contract.id && request.requesterId === currentUser.id,
            )),
      )
      .map((contract) => contract.id),
  )

  return (
    <>
      <BoardToolbar
        search={query}
        onSearch={setQuery}
        onNew={canEdit ? () => setEditing('new') : undefined}
        newLabel="New counterparty"
      />
      <Board
        rows={rows}
        titleHeader="Counterparty"
        title={(counterparty) => (
          <button
            type="button"
            className="truncate text-left hover:text-brand-600"
            onClick={() => canEdit && setEditing(counterparty)}
          >
            {counterparty.name}
          </button>
        )}
        columns={[
          {
            key: 'legal-name',
            header: 'Legal name',
            type: 'text',
            value: (counterparty) => counterparty.legalName ?? counterparty.name,
          },
          {
            key: 'kind',
            header: 'Type',
            type: 'text',
            value: (counterparty) =>
              COUNTERPARTY_KINDS.find((kind) => kind.value === counterparty.kind)?.label ??
              counterparty.kind,
          },
          { key: 'country', header: 'Country', type: 'text', value: (counterparty) => counterparty.country },
          { key: 'contact', header: 'Contact', type: 'text', value: (counterparty) => counterparty.contactName },
          { key: 'email', header: 'Email', type: 'text', value: (counterparty) => counterparty.contactEmail },
          {
            key: 'contracts',
            header: 'Contracts',
            type: 'number',
            value: (counterparty) =>
              contracts.filter(
                (contract) =>
                  visibleContractIds.has(contract.id) &&
                  (contract.counterpartyId === counterparty.id ||
                    contract.party.trim().toLowerCase() === counterparty.name.trim().toLowerCase()),
              ).length,
          },
        ]}
      />
      {editing && (
        <CounterpartyForm
          editing={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

function CounterpartyForm({
  editing,
  onClose,
}: {
  editing?: Counterparty
  onClose: () => void
}) {
  const { add, update, remove } = useCounterparties.getState()
  const [draft, setDraft] = useState<CounterpartyDraft>(
    editing ?? { name: '', kind: 'other' },
  )
  const set = <K extends keyof CounterpartyDraft>(key: K, value: CounterpartyDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }))
  const valid = !!draft.name.trim()

  const save = () => {
    if (!valid) return
    const value = { ...draft, name: draft.name.trim() }
    if (editing) update(editing.id, value)
    else add(value)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Edit counterparty' : 'New counterparty'}
      width="max-w-xl"
      footer={
        <>
          {editing && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={() => {
                remove(editing.id)
                onClose()
              }}
            >
              Delete
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={!valid} onClick={save}>Save counterparty</Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Display name" className="col-span-2">
          <Input autoFocus value={draft.name} onChange={(event) => set('name', event.target.value)} />
        </Field>
        <Field label="Legal name">
          <Input
            value={draft.legalName ?? ''}
            onChange={(event) => set('legalName', event.target.value || undefined)}
          />
        </Field>
        <Field label="Type">
          <Select
            value={draft.kind}
            options={COUNTERPARTY_KINDS}
            onChange={(event) => set('kind', event.target.value as Counterparty['kind'])}
          />
        </Field>
        <Field label="Country">
          <Input
            value={draft.country ?? ''}
            onChange={(event) => set('country', event.target.value || undefined)}
          />
        </Field>
        <Field label="Registration number">
          <Input
            value={draft.registrationNo ?? ''}
            onChange={(event) => set('registrationNo', event.target.value || undefined)}
          />
        </Field>
        <Field label="Contact name">
          <Input
            value={draft.contactName ?? ''}
            onChange={(event) => set('contactName', event.target.value || undefined)}
          />
        </Field>
        <Field label="Contact email">
          <Input
            type="email"
            value={draft.contactEmail ?? ''}
            onChange={(event) => set('contactEmail', event.target.value || undefined)}
          />
        </Field>
        <Field label="Notes" className="col-span-2">
          <Textarea value={draft.notes ?? ''} onChange={(event) => set('notes', event.target.value || undefined)} />
        </Field>
      </div>
    </Modal>
  )
}
