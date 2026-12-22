import { useEffect, useMemo, useState } from 'react'
import { addDays, format, isValid, parseISO } from 'date-fns'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { Badge, Board, BoardToolbar, Button, EmptyState, Field, Input, Modal, Select, searchRows } from '@/components/ui'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { USERS } from '@/core/auth/users'
import { daysFromToday } from '@/core/utils'
import {
  useContractApprovalPolicies,
  useContractRequests,
  useContracts,
  useLegalApprovals,
  type ContractApprovalPolicy,
  type ContractType,
  type LegalApproval,
} from '@/modules/legal/data'
import { isAuthorisedApprover, isCurrentApprovalStep } from '@/modules/legal/lib/approvalPolicies'
import { migrateContracts } from '@/modules/legal/lib/migration'
import { visibleLegalContracts } from '@/modules/legal/lib/access'

const CONTRACT_TYPES: { value: ContractType; label: string }[] = [
  { value: 'customer', label: 'Customer' },
  { value: 'vendor', label: 'Vendor' },
  { value: 'employment', label: 'Employment' },
  { value: 'nda', label: 'NDA' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'other', label: 'Other' },
  { value: 'msa', label: 'MSA' },
  { value: 'sow', label: 'SOW' },
  { value: 'dpa', label: 'DPA' },
  { value: 'consultant', label: 'Consultant' },
]

interface ApprovalRow extends LegalApproval {
  contractTitle: string
  dueDate: string
  activeStep: boolean
}

export default function Approvals() {
  const approvals = useLegalApprovals(useShallow((state) => state.items))
  const contracts = useContracts(useShallow((state) => state.items))
  const requests = useContractRequests(useShallow((state) => state.items))
  const currentUser = useCurrentUser()
  const canManageContracts = useCan('legal.edit')
  const canEditPolicies = useCan('legal.admin')
  const navigate = useNavigate()
  const [policySearch, setPolicySearch] = useState('')
  const [editingPolicy, setEditingPolicy] = useState<ContractApprovalPolicy | 'new' | null>(null)
  const visibleContracts = useMemo(
    () => visibleLegalContracts(contracts, requests, currentUser.id, canManageContracts),
    [canManageContracts, contracts, currentUser.id, requests],
  )

  useEffect(() => {
    migrateContracts()
  }, [])

  const rows = useMemo<ApprovalRow[]>(
    () =>
      approvals
        .filter((approval) => approval.approverId === currentUser.id && approval.status === 'pending')
        .flatMap((approval) => {
          const contract = visibleContracts.find((item) => item.id === approval.contractId)
          if (!contract) return []
          return [{
            ...approval,
            contractTitle: contract.title,
            dueDate: formatDateInTwoDays(approval.createdAt),
            activeStep: isCurrentApprovalStep(approval, approvals),
          }]
        })
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.step - b.step),
    [approvals, currentUser.id, visibleContracts],
  )

  const policies = useContractApprovalPolicies((state) => state.items)
  const visiblePolicies = searchRows(policies, policySearch, (policy) =>
    `${policy.name} ${policy.approverIds.map((id) => displayName(id)).join(' ')}`.toLowerCase(),
  )

  return (
    <>
      {rows.length === 0 ? (
        <EmptyState
          title="No approvals waiting"
          description="Approval steps assigned to you will appear here."
        />
      ) : <Board
        rows={rows}
        titleHeader="Approval"
        title={(approval) => (
          <div className="min-w-0">
            <p className="truncate">{approval.contractTitle}</p>
            <p className="mt-1 truncate text-xs font-normal text-ink-500">
              Step {approval.step} · {approval.activeStep ? 'Ready for your review' : 'Waiting for an earlier step'}
            </p>
          </div>
        )}
        onRowClick={(approval) =>
          navigate(`/legal/contracts/${encodeURIComponent(approval.contractId)}`)
        }
        columns={[
          {
            key: 'requested-by',
            header: 'Requested by',
            type: 'custom',
            render: (approval) => displayName(approval.requestedById),
          },
          { key: 'due', header: 'Due', type: 'date', value: (approval) => approval.dueDate },
          {
            key: 'status',
            header: 'Stage',
            type: 'custom',
            render: (approval) => (
              <Badge tone={approval.activeStep ? 'orange' : 'gray'}>
                {approval.activeStep ? 'Your turn' : 'Waiting'}
              </Badge>
            ),
          },
          {
            key: 'action',
            header: 'Action',
            type: 'custom',
            render: (approval) => (
              <Button
                size="sm"
                variant="secondary"
                disabled={!approval.activeStep}
                onClick={(event) => {
                  event.stopPropagation()
                  navigate(`/legal/contracts/${encodeURIComponent(approval.contractId)}`)
                }}
              >
                Review
              </Button>
            ),
          },
        ]}
      />}

      {canEditPolicies && (
        <section className="mt-8">
          <BoardToolbar
            search={policySearch}
            onSearch={setPolicySearch}
            onNew={() => setEditingPolicy('new')}
            newLabel="New approval policy"
          />
          {visiblePolicies.length === 0 ? (
            <EmptyState
              title={policies.length === 0 ? 'No approval policies yet' : 'No matching policies'}
              description="Approval policies determine who reviews contracts and in what order."
              action={policies.length === 0 ? <Button onClick={() => setEditingPolicy('new')}>Create an approval policy</Button> : undefined}
            />
          ) : <Board
            rows={visiblePolicies}
            titleHeader="Approval policy"
            title={(policy) => policy.name}
            onRowClick={setEditingPolicy}
            columns={[
              {
                key: 'conditions',
                header: 'Conditions',
                type: 'custom',
                render: (policy) => (
                  <span className="block truncate text-xs">
                    {describeConditions(policy)}
                  </span>
                ),
              },
              {
                key: 'approvers',
                header: 'Approval order',
                type: 'custom',
                render: (policy) =>
                  policy.approverIds.map(displayName).join(' → ') || 'No approvers',
              },
            ]}
          />}
        </section>
      )}

      {editingPolicy !== null && (
        <ApprovalPolicyModal
          key={editingPolicy === 'new' ? 'new-policy' : editingPolicy.id}
          policy={editingPolicy === 'new' ? undefined : editingPolicy}
          onClose={() => setEditingPolicy(null)}
        />
      )}
    </>
  )
}

function formatDateInTwoDays(createdAt: string) {
  const date = parseISO(createdAt)
  if (!isValid(date)) return daysFromToday(2)
  return format(addDays(date, 2), 'yyyy-MM-dd')
}

function displayName(userId?: string) {
  return USERS.find((user) => user.id === userId)?.name ?? 'Unknown user'
}

function describeConditions(policy: ContractApprovalPolicy) {
  const conditions = policy.conditions
  const parts: string[] = []
  if (conditions.contractTypes?.length) parts.push(conditions.contractTypes.join(', '))
  if (conditions.minValue !== undefined) {
    parts.push(`Value ≥ ${conditions.currency ?? 'any currency'} ${conditions.minValue}`)
  }
  if (conditions.confidential !== undefined) {
    parts.push(conditions.confidential ? 'Confidential' : 'Not confidential')
  }
  return parts.join(' · ') || 'All contracts'
}

function ApprovalPolicyModal({
  policy,
  onClose,
}: {
  policy?: ContractApprovalPolicy
  onClose: () => void
}) {
  const eligibleApprovers = USERS.filter((user) => isAuthorisedApprover(user.id))
  const [name, setName] = useState(policy?.name ?? '')
  const [contractTypes, setContractTypes] = useState<ContractType[]>(
    (policy?.conditions.contractTypes ?? []) as ContractType[],
  )
  const [minValue, setMinValue] = useState(policy?.conditions.minValue?.toString() ?? '')
  const [currency, setCurrency] = useState(policy?.conditions.currency ?? '')
  const [confidential, setConfidential] = useState(
    policy?.conditions.confidential === undefined
      ? 'any'
      : policy.conditions.confidential
        ? 'yes'
        : 'no',
  )
  const [approverIds, setApproverIds] = useState(policy?.approverIds ?? [])
  const [approverToAdd, setApproverToAdd] = useState('')
  const [error, setError] = useState('')

  const moveApprover = (index: number, offset: -1 | 1) => {
    setApproverIds((current) => {
      const nextIndex = index + offset
      if (nextIndex < 0 || nextIndex >= current.length) return current
      const next = [...current]
      ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
      return next
    })
  }

  const save = () => {
    const parsedMinValue = minValue.trim() ? Number(minValue) : undefined
    if (
      !name.trim() ||
      approverIds.length === 0 ||
      approverIds.some((id) => !eligibleApprovers.some((user) => user.id === id)) ||
      (parsedMinValue !== undefined &&
        (!Number.isFinite(parsedMinValue) || parsedMinValue < 0))
    ) {
      setError('Enter a policy name, at least one authorised approver, and a valid minimum value.')
      return
    }

    const conditions: ContractApprovalPolicy['conditions'] = {
      contractTypes: contractTypes.length ? contractTypes : undefined,
      minValue: parsedMinValue,
      currency: currency || undefined,
      confidential:
        confidential === 'any' ? undefined : confidential === 'yes',
    }
    const draft = { name: name.trim(), conditions, approverIds }
    if (policy) useContractApprovalPolicies.getState().update(policy.id, draft)
    else useContractApprovalPolicies.getState().add(draft)
    onClose()
  }

  const remove = () => {
    if (!policy) return
    useContractApprovalPolicies.getState().remove(policy.id)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={policy ? 'Edit approval policy' : 'New approval policy'}
      width="max-w-3xl"
      footer={
        <>
          {policy && (
            <Button variant="danger" className="mr-auto" onClick={remove}>
              Delete policy
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Save policy</Button>
        </>
      }
    >
      <div className="space-y-5">
        <Field label="Policy name">
          <Input value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-ink-700">Applies to contract types</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CONTRACT_TYPES.map((type) => (
              <label key={type.value} className="flex items-center gap-2 text-sm text-ink-600">
                <Input
                  type="checkbox"
                  className="size-4"
                  checked={contractTypes.includes(type.value)}
                  onChange={(event) =>
                    setContractTypes((current) =>
                      event.target.checked
                        ? [...current, type.value]
                        : current.filter((value) => value !== type.value),
                    )
                  }
                />
                {type.label}
              </label>
            ))}
          </div>
          <p className="text-xs text-ink-400">Leave all unchecked to match any contract type.</p>
        </fieldset>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Minimum value">
            <Input type="number" min="0" value={minValue} onChange={(event) => setMinValue(event.target.value)} />
          </Field>
          <Field label="Currency">
            <Select
              value={currency}
              placeholder="Any currency"
              options={['GBP', 'INR', 'USD', 'EUR'].map((value) => ({ value, label: value }))}
              onChange={(event) => setCurrency(event.target.value)}
            />
          </Field>
          <Field label="Confidentiality">
            <Select
              value={confidential}
              options={[
                { value: 'any', label: 'Any' },
                { value: 'yes', label: 'Confidential only' },
                { value: 'no', label: 'Not confidential' },
              ]}
              onChange={(event) => setConfidential(event.target.value)}
            />
          </Field>
        </div>
        <div className="space-y-3 border-t border-line pt-4">
          <Field label="Approval sequence" hint="Approvers review in this order; the next step unlocks after approval.">
            <div className="flex gap-2">
              <Select
                value={approverToAdd}
                placeholder="Choose an authorised approver"
                options={eligibleApprovers
                  .filter((user) => !approverIds.includes(user.id))
                  .map((user) => ({ value: user.id, label: user.name }))}
                onChange={(event) => setApproverToAdd(event.target.value)}
              />
              <Button
                variant="secondary"
                icon={<Plus size={15} />}
                disabled={!approverToAdd}
                onClick={() => {
                  if (approverToAdd) setApproverIds((current) => [...current, approverToAdd])
                  setApproverToAdd('')
                }}
              >
                Add
              </Button>
            </div>
          </Field>
          <ol className="space-y-2">
            {approverIds.map((id, index) => (
              <li key={id} className="flex items-center justify-between rounded-md border border-line px-3 py-2">
                <span className="text-sm text-ink-700">{index + 1}. {displayName(id)}</span>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" aria-label={`Move ${displayName(id)} earlier`} disabled={index === 0} onClick={() => moveApprover(index, -1)}>
                    <ArrowUp size={14} />
                  </Button>
                  <Button size="sm" variant="ghost" aria-label={`Move ${displayName(id)} later`} disabled={index === approverIds.length - 1} onClick={() => moveApprover(index, 1)}>
                    <ArrowDown size={14} />
                  </Button>
                  <Button size="sm" variant="ghost" aria-label={`Remove ${displayName(id)}`} onClick={() => setApproverIds((current) => current.filter((item) => item !== id))}>
                    <Trash2 size={14} />
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        </div>
        {error && <p role="alert" className="text-sm text-tone-red">{error}</p>}
      </div>
    </Modal>
  )
}
