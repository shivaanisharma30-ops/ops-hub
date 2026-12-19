import { useEffect, useState } from 'react'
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
import { Can } from '@/core/auth/Can'
import { useCurrentUser } from '@/core/auth/authStore'
import { USERS } from '@/core/auth/users'
import {
  CLIENT_STATUSES,
  useClients,
  useRequirements,
  type Client,
} from '@/modules/recruitment/data'

type ClientDraft = {
  companyName: string
  industry: string
  location: string
  website: string
  contactName: string
  contactRole: string
  contactEmail: string
  contactPhone: string
  status: Client['status']
  accountOwnerId: string
  feePercentage: string
  paymentTerms: string
  notes: string
}

const draftFromClient = (client?: Client): ClientDraft => ({
  companyName: client?.companyName ?? '',
  industry: client?.industry ?? '',
  location: client?.location ?? '',
  website: client?.website ?? '',
  contactName: client?.contactName ?? '',
  contactRole: client?.contactRole ?? '',
  contactEmail: client?.contactEmail ?? '',
  contactPhone: client?.contactPhone ?? '',
  status: client?.status ?? 'prospect',
  accountOwnerId: client?.accountOwnerId ?? '',
  feePercentage: client ? String(client.feePercentage) : '',
  paymentTerms: client?.paymentTerms ?? '',
  notes: client?.notes ?? '',
})

export function Clients() {
  const me = useCurrentUser()
  const clients = useClients((state) => state.items)
  const addClient = useClients((state) => state.add)
  const updateClient = useClients((state) => state.update)
  const requirements = useRequirements((state) => state.items)
  const [q, setQ] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Client>()
  const [draft, setDraft] = useState<ClientDraft>(draftFromClient())
  const [error, setError] = useState('')

  const openModal = (client?: Client) => {
    setEditing(client)
    setDraft(draftFromClient(client))
    setError('')
    setModalOpen(true)
  }

  useEffect(() => {
    if (!modalOpen) setError('')
  }, [modalOpen])

  const visible = clients.filter((client) => {
    const linkedRequirements = requirements.filter((requirement) =>
      requirement.clientId === client.id,
    )
    if (me.role === 'recruiter') return linkedRequirements.some((requirement) => requirement.recruiterId === me.id)
    if (me.role === 'senior_recruiter') {
      return linkedRequirements.some((requirement) =>
        requirement.recruiterId === 'u-jagdish' || requirement.recruiterId === 'u-soundarya',
      )
    }
    return true
  })

  const save = () => {
    if (!draft.companyName.trim() || !draft.contactName.trim()) {
      setError('Company name and contact name are required.')
      return
    }

    const normalizedCompany = draft.companyName.trim().toLowerCase()
    const normalizedEmail = draft.contactEmail.trim().toLowerCase()
    const duplicate = clients.find((client) =>
      client.id !== editing?.id
      && (
        client.companyName.trim().toLowerCase() === normalizedCompany
        || (!!normalizedEmail && client.contactEmail.trim().toLowerCase() === normalizedEmail)
      ),
    )
    if (duplicate && !editing) {
      window.alert(`Possible duplicate client: ${duplicate.companyName} (${duplicate.contactEmail}).`)
      setError('A client with this company name or contact email already exists.')
      return
    }

    const fields = {
      companyName: draft.companyName.trim(),
      industry: draft.industry.trim(),
      location: draft.location.trim(),
      website: draft.website.trim(),
      contactName: draft.contactName.trim(),
      contactRole: draft.contactRole.trim(),
      contactEmail: draft.contactEmail.trim(),
      contactPhone: draft.contactPhone.trim(),
      status: draft.status,
      accountOwnerId: draft.accountOwnerId,
      feePercentage: Number(draft.feePercentage || 0),
      paymentTerms: draft.paymentTerms.trim(),
      notes: draft.notes.trim(),
    }
    if (editing) updateClient(editing.id, fields)
    else addClient(fields)
    setModalOpen(false)
    setEditing(undefined)
  }

  const rows = visible.map((client) => ({
    ...client,
    openRequirements: requirements.filter((requirement) =>
      requirement.clientId === client.id
      && requirement.stage !== 'closed',
    ).length,
  }))

  return (
    <>
      <BoardToolbar
        search={q}
        onSearch={setQ}
        newLabel="Add client"
        onNew={() => openModal()}
      />
      <Board
        rows={searchRows(rows, q, (row) => `${row.companyName} ${row.contactName} ${row.industry}`)}
        groups={CLIENT_STATUSES.map(({ value, label, tone }) => ({ id: value, label, tone }))}
        groupOf={(row) => row.status}
        titleHeader="Client"
        title={(row) => row.companyName}
        onRowClick={(row) => openModal(row)}
        emptyText="No clients"
        columns={[
          { key: 'industry', header: 'Industry', value: (row) => row.industry || '—' },
          { key: 'contact', header: 'Contact', value: (row) => row.contactName || '—' },
          { key: 'location', header: 'Location', value: (row) => row.location || '—' },
          { key: 'open', header: 'Open requirements', type: 'number', value: (row) => row.openRequirements },
          {
            key: 'email',
            header: 'Email',
            type: 'custom',
            render: (row) => (
              <Can permission="recruitment.client.confidential.view" fallback="Restricted">
                {row.contactEmail || '—'}
              </Can>
            ),
          },
          {
            key: 'phone',
            header: 'Phone',
            type: 'custom',
            render: (row) => (
              <Can permission="recruitment.client.confidential.view" fallback="Restricted">
                {row.contactPhone || '—'}
              </Can>
            ),
          },
          {
            key: 'fee',
            header: 'Fee',
            type: 'custom',
            render: (row) => (
              <Can permission="recruitment.client.confidential.view" fallback="Restricted">
                {row.feePercentage ? `${row.feePercentage}%` : '—'}
              </Can>
            ),
          },
          {
            key: 'terms',
            header: 'Payment terms',
            type: 'custom',
            render: (row) => (
              <Can permission="recruitment.client.confidential.view" fallback="Restricted">
                {row.paymentTerms || '—'}
              </Can>
            ),
          },
        ]}
      />
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit client' : 'Add client'}
        width="max-w-3xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={save}>{editing ? 'Save client' : 'Add client'}</Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Company name" className="col-span-2">
            <Input value={draft.companyName} onChange={(event) => setDraft((previous) => ({ ...previous, companyName: event.target.value }))} />
          </Field>
          <Field label="Industry"><Input value={draft.industry} onChange={(event) => setDraft((previous) => ({ ...previous, industry: event.target.value }))} /></Field>
          <Field label="Location"><Input value={draft.location} onChange={(event) => setDraft((previous) => ({ ...previous, location: event.target.value }))} /></Field>
          <Field label="Website" className="col-span-2"><Input value={draft.website} onChange={(event) => setDraft((previous) => ({ ...previous, website: event.target.value }))} /></Field>
          <Field label="Contact name"><Input value={draft.contactName} onChange={(event) => setDraft((previous) => ({ ...previous, contactName: event.target.value }))} /></Field>
          <Field label="Contact role"><Input value={draft.contactRole} onChange={(event) => setDraft((previous) => ({ ...previous, contactRole: event.target.value }))} /></Field>
          <Can permission="recruitment.client.confidential.view">
            <Field label="Contact email"><Input type="email" value={draft.contactEmail} onChange={(event) => setDraft((previous) => ({ ...previous, contactEmail: event.target.value }))} /></Field>
          </Can>
          <Can permission="recruitment.client.confidential.view">
            <Field label="Contact phone"><Input value={draft.contactPhone} onChange={(event) => setDraft((previous) => ({ ...previous, contactPhone: event.target.value }))} /></Field>
          </Can>
          <Field label="Status"><Select value={draft.status} options={CLIENT_STATUSES} onChange={(event) => setDraft((previous) => ({ ...previous, status: event.target.value as Client['status'] }))} /></Field>
          <Field label="Account owner">
            <Select
              value={draft.accountOwnerId}
              placeholder="Select owner"
              options={USERS.map((user) => ({ value: user.id, label: user.name }))}
              onChange={(event) => setDraft((previous) => ({ ...previous, accountOwnerId: event.target.value }))}
            />
          </Field>
          <Can permission="recruitment.client.confidential.view">
            <Field label="Fee percentage"><Input type="number" value={draft.feePercentage} onChange={(event) => setDraft((previous) => ({ ...previous, feePercentage: event.target.value }))} /></Field>
          </Can>
          <Can permission="recruitment.client.confidential.view">
            <Field label="Payment terms"><Input value={draft.paymentTerms} onChange={(event) => setDraft((previous) => ({ ...previous, paymentTerms: event.target.value }))} /></Field>
          </Can>
          <Field label="Notes" className="col-span-2"><Textarea value={draft.notes} onChange={(event) => setDraft((previous) => ({ ...previous, notes: event.target.value }))} /></Field>
          {error && <p className="col-span-2 text-sm text-tone-red">{error}</p>}
        </div>
      </Modal>
    </>
  )
}
