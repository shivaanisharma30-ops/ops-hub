import { useMemo, useState } from 'react'
import { isValid, parseISO } from 'date-fns'
import { useNavigate } from 'react-router-dom'
import { Badge, Board, BoardToolbar, Button, EmptyState, Field, Input, Modal, Select, Textarea, searchRows } from '@/components/ui'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { USERS } from '@/core/auth/users'
import { daysFromToday, formatDate, formatMoney } from '@/core/utils'
import { useContractRequests, type ContractRequest, type ContractType } from '@/modules/legal/data'
import { syncRequestReminder } from '@/modules/legal/lib/reminders'

const CONTRACT_TYPES: { value: ContractType; label: string }[] = [
  { value: 'customer', label: 'Customer' },
  { value: 'vendor', label: 'Vendor' },
  { value: 'employment', label: 'Employment' },
  { value: 'nda', label: 'NDA' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'other', label: 'Other' },
  { value: 'msa', label: 'Master Services Agreement' },
  { value: 'sow', label: 'Statement of Work' },
  { value: 'dpa', label: 'Data Processing Addendum' },
  { value: 'consultant', label: 'Consultant Agreement' },
]

const DEPARTMENTS: { value: ContractRequest['departmentId']; label: string }[] = [
  { value: 'executive', label: 'Executive' },
  { value: 'recruitment', label: 'Recruitment' },
  { value: 'finance', label: 'Finance' },
  { value: 'hr', label: 'HR' },
  { value: 'legal', label: 'Legal' },
  { value: 'other', label: 'Other' },
]

const STATUS_TONES = {
  new: 'blue',
  in_progress: 'orange',
  converted: 'green',
  declined: 'red',
} as const

function departmentForUser(department: string): ContractRequest['departmentId'] {
  const value = department.toLowerCase()
  if (value.includes('legal')) return 'legal'
  if (value.includes('recruit')) return 'recruitment'
  if (value.includes('financ')) return 'finance'
  if (value.includes('hr') || value.includes('human')) return 'hr'
  if (value.includes('lead') || value.includes('operation')) return 'executive'
  return 'other'
}

export default function Requests() {
  const requests = useContractRequests((state) => state.items)
  const currentUser = useCurrentUser()
  const canManage = useCan('legal.edit')
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [showForm, setShowForm] = useState(false)

  const visibleRequests = useMemo(
    () => requests.filter((request) => canManage || request.requesterId === currentUser.id),
    [canManage, currentUser.id, requests],
  )
  const rows = searchRows(visibleRequests, query, (request) =>
    `${request.title} ${request.counterpartyName} ${request.details}`.toLowerCase(),
  )

  const updateStatus = (request: ContractRequest, status: ContractRequest['status']) => {
    if (!canManage || status === 'converted') return
    useContractRequests.getState().update(request.id, { status })
    syncRequestReminder({ ...request, status })
  }

  return (
    <>
      <BoardToolbar
        search={query}
        onSearch={setQuery}
        onNew={() => setShowForm(true)}
        newLabel="New contract request"
      />
      {rows.length === 0 ? (
        <EmptyState
          title={visibleRequests.length === 0 ? 'No contract requests yet' : 'No matching requests'}
          description={
            visibleRequests.length === 0
              ? canManage ? 'Incoming requests from teams will appear here.' : 'Submit a request to start a contract with Legal.'
              : 'Try a different search term.'
          }
          action={<Button onClick={() => setShowForm(true)}>New contract request</Button>}
        />
      ) : <Board
        rows={rows}
        titleHeader="Request"
        title={(request) => (
          <div className="min-w-0">
            <p className="truncate">{request.title}</p>
            <p className="mt-1 truncate text-xs font-normal text-ink-500">
              {request.counterpartyName} · {request.details}
            </p>
          </div>
        )}
        columns={[
          {
            key: 'type',
            header: 'Type',
            type: 'text',
            value: (request) =>
              CONTRACT_TYPES.find((type) => type.value === request.contractType)?.label ??
              request.contractType,
          },
          {
            key: 'requester',
            header: 'Requester',
            type: 'custom',
            render: (request) =>
              USERS.find((user) => user.id === request.requesterId)?.name ?? 'Unknown user',
          },
          {
            key: 'department',
            header: 'Department',
            type: 'text',
            value: (request) =>
              DEPARTMENTS.find((department) => department.value === request.departmentId)?.label,
          },
          { key: 'needed-by', header: 'Needed by', type: 'date', value: (request) => request.neededBy },
          {
            key: 'value',
            header: 'Value',
            type: 'custom',
            render: (request) =>
              request.value !== undefined ? formatMoney(request.value, request.currency) : '—',
          },
          {
            key: 'status',
            header: 'Status',
            type: 'custom',
            render: (request) =>
              canManage ? (
                <Select
                  aria-label={`Status for ${request.title}`}
                  value={request.status}
                  options={[
                    { value: 'new', label: 'New' },
                    { value: 'in_progress', label: 'In progress' },
                    { value: 'declined', label: 'Declined' },
                    ...(request.status === 'converted'
                      ? [{ value: 'converted', label: 'Converted' }]
                      : []),
                  ]}
                  className="px-2 py-1 text-xs"
                  onClick={(event) => event.stopPropagation()}
                  onChange={(event) =>
                    updateStatus(request, event.target.value as ContractRequest['status'])
                  }
                />
              ) : (
                <Badge tone={STATUS_TONES[request.status]}>
                  {request.status.replace('_', ' ')}
                </Badge>
              ),
          },
          {
            key: 'action',
            header: 'Action',
            type: 'custom',
            render: (request) => {
              const contractId = request.contractId
              if (canManage && request.status !== 'converted' && request.status !== 'declined') {
                return (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={(event) => {
                      event.stopPropagation()
                      navigate(`/legal/templates?requestId=${encodeURIComponent(request.id)}`)
                    }}
                  >
                    Convert
                  </Button>
                )
              }
              if (!contractId) return null
              return (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(event) => {
                    event.stopPropagation()
                    navigate(`/legal/contracts/${encodeURIComponent(contractId)}`)
                  }}
                >
                  View contract
                </Button>
              )
            },
          },
        ]}
      />}
      {showForm && (
        <RequestForm
          requesterId={currentUser.id}
          initialDepartment={departmentForUser(currentUser.department)}
          onClose={() => setShowForm(false)}
        />
      )}
    </>
  )
}

function RequestForm({
  requesterId,
  initialDepartment,
  onClose,
}: {
  requesterId: string
  initialDepartment: ContractRequest['departmentId']
  onClose: () => void
}) {
  const [title, setTitle] = useState('')
  const [contractType, setContractType] = useState<ContractType>('msa')
  const [counterpartyName, setCounterpartyName] = useState('')
  const [departmentId, setDepartmentId] = useState<ContractRequest['departmentId']>(initialDepartment)
  const [neededBy, setNeededBy] = useState(daysFromToday(30))
  const [value, setValue] = useState('')
  const [currency, setCurrency] = useState<NonNullable<ContractRequest['currency']>>('GBP')
  const [details, setDetails] = useState('')
  const [error, setError] = useState('')

  const save = () => {
    const numericValue = value.trim() ? Number(value) : undefined
    if (
      !title.trim() ||
      !counterpartyName.trim() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(neededBy) ||
      !isValid(parseISO(neededBy)) ||
      !details.trim() ||
      (numericValue !== undefined && (!Number.isFinite(numericValue) || numericValue < 0))
    ) {
      setError('Complete the request title, counterparty, needed-by date, and details. Value must be a non-negative number.')
      return
    }

    const request = useContractRequests.getState().add({
      title: title.trim(),
      contractType,
      counterpartyName: counterpartyName.trim(),
      requesterId,
      departmentId,
      neededBy,
      value: numericValue,
      currency: numericValue === undefined ? undefined : currency,
      details: details.trim(),
      status: 'new',
    })
    syncRequestReminder(request)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="New contract request"
      width="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Submit request</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Request title">
          <Input value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <Field label="Contract type">
          <Select
            value={contractType}
            options={CONTRACT_TYPES}
            onChange={(event) => setContractType(event.target.value as ContractType)}
          />
        </Field>
        <Field label="Counterparty">
          <Input value={counterpartyName} onChange={(event) => setCounterpartyName(event.target.value)} />
        </Field>
        <Field label="Department">
          <Select
            value={departmentId}
            options={DEPARTMENTS}
            onChange={(event) => setDepartmentId(event.target.value as ContractRequest['departmentId'])}
          />
        </Field>
        <Field label="Needed by">
          <Input type="date" value={neededBy} onChange={(event) => setNeededBy(event.target.value)} />
        </Field>
        <div className="grid grid-cols-[1fr_6rem] gap-2">
          <Field label="Estimated value">
            <Input type="number" min="0" value={value} onChange={(event) => setValue(event.target.value)} />
          </Field>
          <Field label="Currency">
            <Select
              value={currency}
              options={['GBP', 'INR', 'USD', 'EUR'].map((option) => ({ value: option, label: option }))}
              onChange={(event) => setCurrency(event.target.value as NonNullable<ContractRequest['currency']>)}
            />
          </Field>
        </div>
        <Field label="Details" className="sm:col-span-2">
          <Textarea rows={4} value={details} onChange={(event) => setDetails(event.target.value)} />
        </Field>
        <p className="text-xs text-ink-500 sm:col-span-2">
          This request will be due {formatDate(neededBy)}. Legal will receive a central reminder.
        </p>
        {error && <p role="alert" className="text-sm text-tone-red sm:col-span-2">{error}</p>}
      </div>
    </Modal>
  )
}
