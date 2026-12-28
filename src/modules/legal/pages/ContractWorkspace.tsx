
import { useEffect, useMemo, useState } from 'react'
import { isValid, parseISO } from 'date-fns'
import { useNavigate, useParams } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  FileText,
  History,
  PenLine,
  Plus,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react'

import { USERS } from '@/core/auth/users'
import { roleHasPermission } from '@/core/auth/permissions'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { daysFromToday, formatMoney, uid } from '@/core/utils'
import { REMINDER_STATE_META, reminderState, useReminders } from '@/core/reminders/reminderStore'
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Select, Textarea } from '@/components/ui'
import { useActivity } from '@/core/activity/activityStore'
import {
  useContracts,
  useContractRequests,
  useContractApprovalPolicies,
  useContractClauses,
  useContractObligations,
  useContractSignatories,
  useLegalApprovals,
  useContractTemplates,
  useCounterparties,
  useContractVersions,
  type Contract,
  type ContractObligation,
  type ContractSignatory,
  type LegalApproval,
} from '@/modules/legal/data'
import { getContractDocument } from '@/modules/legal/contractDocuments'
import { diffLines } from '@/modules/legal/lib/diff'
import { autoStatus, canTransition, nextActions } from '@/modules/legal/lib/lifecycle'
import { migrateContracts } from '@/modules/legal/lib/migration'
import { isCurrentApprovalStep, matchPolicy } from '@/modules/legal/lib/approvalPolicies'
import { canViewLegalContract, visibleLegalContracts } from '@/modules/legal/lib/access'
import { createRenewalContract } from '@/modules/legal/lib/renewal'
import { employeeSignatories, validateInternalSignatories } from '@/modules/legal/lib/signatures'
import {
  getSignatureSupabase,
  signatureBackendConfigured,
} from '@/modules/legal/lib/supabaseSignatureClient'
import { supabaseSignatureProvider } from '@/modules/legal/lib/providers'
import { ContractComments } from '@/modules/legal/pages/ContractComments'
import {
  addCustomContractReminder,
  getContractReminders,
  removeObligationReminder,
  syncApprovalReminder,
  syncContractReminders,
  syncObligationReminder,
} from '@/modules/legal/lib/reminders'

function formatDate(value?: string) {
  if (!value) return 'Not specified'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not specified'

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

function safeDocumentUrl(value?: string) {
  if (!value?.trim()) return null

  try {
    const url = new URL(value.trim(), window.location.href)
    return url.protocol === 'http:' || url.protocol === 'https:'
      ? url.href
      : null
  } catch {
    return null
  }
}

function displayName(userId: string) {
  return USERS.find((user) => user.id === userId)?.name ?? 'Unknown user'
}

function displayStatus(status: string) {
  return status.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function displayContractType(type: Contract['contractType']) {
  return {
    customer: 'Customer',
    vendor: 'Vendor',
    employment: 'Employment',
    nda: 'NDA',
    partnership: 'Partnership',
    other: 'Other',
    msa: 'Master Services Agreement (MSA)',
    sow: 'Statement of Work (SOW)',
    dpa: 'Data Processing Addendum (DPA)',
    consultant: 'Consultant Agreement',
  }[type]
}

const CONTRACT_STATUS_TONES = {
  draft: 'gray',
  legal_review: 'purple',
  pending_approval: 'purple',
  approved: 'blue',
  out_for_signature: 'blue',
  partially_signed: 'orange',
  active: 'green',
  expiring_soon: 'orange',
  renewed: 'green',
  expired: 'red',
  terminated: 'gray',
  rejected: 'red',
  archived: 'gray',
} as const

const APPROVAL_STATUS_TONES = {
  pending: 'orange',
  approved: 'green',
  rejected: 'red',
  changes_requested: 'purple',
} as const
const APPROVAL_STATUS_LABELS: Record<LegalApproval['status'], string> = {
  pending: 'Pending approval',
  approved: 'Approved',
  rejected: 'Rejected',
  changes_requested: 'Changes requested',
}

export function ContractWorkspace({
  contractId,
  onClose,
  onEdit,
}: {
  contractId: string
  onClose: () => void
  onEdit: (contract: Contract) => void
}) {
  const contracts = useContracts((state) => state.items)
  const contract = contracts.find((item) => item.id === contractId)
  const requests = useContractRequests((state) => state.items)
  const approvalPolicies = useContractApprovalPolicies((state) => state.items)
  const clauses = useContractClauses((state) => state.items)
  const templates = useContractTemplates((state) => state.items)
  const counterparties = useCounterparties((state) => state.items)
  const counterparty = contract
    ? counterparties.find(
        (item) =>
          item.id === contract.counterpartyId ||
          item.name.trim().toLowerCase() === contract.party.trim().toLowerCase(),
      )
    : undefined
  const template = contract
    ? templates.find((item) => item.id === contract.templateId)
    : undefined
  const contractVersions = useContractVersions(useShallow((state) =>
    state.items
      .filter((version) => version.contractId === contractId)
      .sort((a, b) => b.versionNo - a.versionNo),
  ))

  const approvals = useLegalApprovals(useShallow((state) =>
    state.items
      .filter((item) => item.contractId === contractId)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime() ||
          a.step - b.step,
      ),
  ))

  const currentUser = useCurrentUser()
  const canEdit = useCan('legal.edit')
  const mayView = !!contract && canViewLegalContract(contract, currentUser.id, requests, canEdit)
  const canRequestApproval = useCan('legal.request')

  const [requestNote, setRequestNote] = useState('')
  const [decisionNote, setDecisionNote] = useState('')
  const [documentName, setDocumentName] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [bodyDraft, setBodyDraft] = useState('')
  const [selectedClauseId, setSelectedClauseId] = useState('')
  const [versionSummary, setVersionSummary] = useState('')
  const [showVersionForm, setShowVersionForm] = useState(false)
  const [compareVersionId, setCompareVersionId] = useState('')
  const navigate = useNavigate()

  const visibleContracts = useMemo(
    () => visibleLegalContracts(contracts, requests, currentUser.id, canEdit),
    [canEdit, contracts, currentUser.id, requests],
  )
  const relatedContractIds = useMemo(
    () => new Set([contractId, ...visibleContracts.filter((item) => item.parentContractId === contractId).map((item) => item.id)]),
    [contractId, visibleContracts],
  )
  const activityEntries = useActivity(useShallow((state) =>
    state.entries
      .filter(
        (entry) =>
          entry.module === 'legal' &&
          entry.entity === 'legal.contracts' &&
          !!entry.entityId &&
          relatedContractIds.has(entry.entityId),
      )
      .sort((a, b) => b.at.localeCompare(a.at)),
  ))

  useEffect(() => {
    setBodyDraft(contract?.body ?? '')
  }, [contract?.body, contractId])

  useEffect(() => {
    const compareCandidates = contractVersions.filter(
      (version) => version.id !== contractVersions[0]?.id,
    )
    if (!compareCandidates.some((version) => version.id === compareVersionId)) {
      setCompareVersionId(compareCandidates[0]?.id ?? '')
    }
  }, [compareVersionId, contractVersions])

  const pendingApproval = approvals.find(
    (approval) => approval.status === 'pending' && isCurrentApprovalStep(approval, approvals),
  )
  const policyMatch = contract ? matchPolicy(contract, approvalPolicies) : undefined
  const eligiblePolicyApprovers = policyMatch?.approverIds.filter(
    (id) => {
      const user = USERS.find((candidate) => candidate.id === id)
      return !!user && user.id !== currentUser.id && roleHasPermission(user.role, 'legal.approve')
    },
  ) ?? []

  useEffect(() => {
    migrateContracts()
  }, [])

  useEffect(() => {
    let active = true

    getContractDocument(contractId)
      .then((document) => {
        if (active) setDocumentName(document?.name ?? '')
      })
      .catch((cause: unknown) => {
        if (active) {
          setDocumentName('')
          setError(
            `Unable to load the uploaded contract document: ${
              cause instanceof Error ? cause.message : 'Unknown document error'
            }`,
          )
        }
      })

    return () => {
      active = false
    }
  }, [contractId])

  if (!contract) {
    return (
      <Card className="m-6 p-6">
        <p className="text-sm text-ink-600">This contract could not be found.</p>
      </Card>
    )
  }
  if (!mayView) {
    return (
      <Card className="m-6 p-6">
        <p role="alert" className="text-sm text-ink-600">
          You do not have permission to view this contract.
        </p>
      </Card>
    )
  }

  const requestApproval = () => {
    const approvalStore = useLegalApprovals.getState()
    const latestPending = approvalStore.items.some(
      (approval) => approval.contractId === contractId && approval.status === 'pending',
    )
    if (
      !canRequestApproval ||
      !contract.title.trim() ||
      !contract.party.trim() ||
      eligiblePolicyApprovers.length === 0 ||
      pendingApproval ||
      latestPending ||
      !['draft', 'legal_review'].includes(contract.status)
    ) {
      setError(
        eligiblePolicyApprovers.length === 0
          ? 'No other authorised approver is assigned by the matching policy. Ask a Legal administrator to update the policy.'
          : 'This contract is not eligible for a new approval request.',
      )
      return
    }

    setSaving(true)
    setError('')

    try {
      const workflowId = uid()
      const createdApprovals = eligiblePolicyApprovers.map((approverId, index) =>
        approvalStore.add({
          contractId,
          approverId,
          step: index + 1,
          workflowId,
          requestedById: currentUser.id,
          requestComment: requestNote.trim() || undefined,
          status: 'pending',
        }),
      )
      createdApprovals.forEach((approval) => syncApprovalReminder(approval))

      useContracts.getState().update(contractId, {
        status: 'pending_approval',
      })
      const updatedContract = useContracts.getState().items.find((item) => item.id === contractId)
      if (updatedContract) syncContractReminders(updatedContract)

      setRequestNote('')
    } catch {
      setError('Unable to submit the approval request.')
    } finally {
      setSaving(false)
    }
  }

  const decideApproval = (
    approvalId: string,
    decision: 'approved' | 'rejected',
  ) => {
    const approvalStore = useLegalApprovals.getState()
    const allApprovals = approvalStore.items.filter((item) => item.contractId === contractId)
    const approval = allApprovals.find((item) => item.id === approvalId)
    if (
      !approval ||
      approval.status !== 'pending' ||
      !isCurrentApprovalStep(approval, allApprovals) ||
      approval.approverId !== currentUser.id ||
      !roleHasPermission(currentUser.role, 'legal.approve')
    ) {
      setError('Only the assigned authorised approver can make this decision.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const decidedAt = new Date().toISOString()
      const decisionComment = decisionNote.trim() || undefined
      approvalStore.update(approvalId, {
        status: decision,
        decidedById: currentUser.id,
        decisionComment,
        comment: decisionComment,
        decidedAt,
      })
      syncApprovalReminder({ ...approval, status: decision })

      if (decision === 'rejected') {
        useLegalApprovals.getState().items
          .filter(
            (item) =>
              item.contractId === contractId &&
              item.workflowId === approval.workflowId &&
              item.step > approval.step &&
              item.status === 'pending',
          )
          .forEach((item) => {
            const rejection = {
              status: 'rejected' as const,
              decidedById: currentUser.id,
              decisionComment: `Closed after step ${approval.step} was rejected.`,
              comment: `Closed after step ${approval.step} was rejected.`,
              decidedAt,
            }
            approvalStore.update(item.id, rejection)
            syncApprovalReminder({ ...item, status: 'rejected' })
          })
      }

      useContracts.getState().update(contractId, {
        status:
          decision === 'rejected'
            ? 'rejected'
            : useLegalApprovals.getState().items
                .filter(
                  (item) =>
                    item.contractId === contractId &&
                    item.workflowId === approval.workflowId,
                )
                .every((item) => item.status === 'approved')
              ? 'approved'
              : 'pending_approval',
      })
      const updatedContract = useContracts.getState().items.find((item) => item.id === contractId)
      if (updatedContract) syncContractReminders(updatedContract)

      setDecisionNote('')
    } catch {
      setError('Unable to save the approval decision.')
    } finally {
      setSaving(false)
    }
  }

  const openDocument = async () => {
    setError('')

    const tab = window.open('', '_blank')

    if (!tab) {
      setError('Please allow pop-ups to open the contract document.')
      return
    }

    tab.opener = null

    try {
      if (documentName) {
        const document = await getContractDocument(contractId)

        if (!document) {
          tab.close()
          setError('The uploaded PDF could not be found.')
          return
        }

        tab.location.href = URL.createObjectURL(document.file)
        return
      }

      const url = safeDocumentUrl(contract.documentUrl)

      if (url) {
        tab.location.href = url
      } else {
        tab.close()
        setError('No valid contract document is available.')
      }
    } catch {
      tab.close()
      setError('Unable to open the contract document.')
    }
  }

  const downloadDocument = async () => {
    setError('')
    try {
      const document = await getContractDocument(contractId)
      if (!document) {
        setError('The uploaded PDF could not be found.')
        return
      }
      const url = URL.createObjectURL(document.file)
      const link = window.document.createElement('a')
      link.href = url
      link.download = document.name
      window.document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (cause) {
      setError(
        `Unable to download the uploaded contract document: ${
          cause instanceof Error ? cause.message : 'Unknown document error'
        }`,
      )
    }
  }

  const saveBody = () => {
    if (!canEdit || contract.status !== 'draft') return
    useContracts.getState().update(contractId, { body: bodyDraft })
    const updatedContract = useContracts.getState().items.find((item) => item.id === contractId)
    if (updatedContract) syncContractReminders(updatedContract)
  }

  const insertClause = () => {
    const clause = clauses.find((item) => item.id === selectedClauseId)
    if (!clause || !canEdit || contract.status !== 'draft') return
    setBodyDraft((current) => [current.trimEnd(), clause.body].filter(Boolean).join('\n\n'))
    setSelectedClauseId('')
  }

  const saveVersion = () => {
    if (!canEdit || !versionSummary.trim()) return
    const latestVersionNo = contractVersions.reduce(
      (latest, version) => Math.max(latest, version.versionNo),
      0,
    )
    useContractVersions.getState().add({
      contractId,
      versionNo: latestVersionNo + 1,
      body: bodyDraft || undefined,
      documentUrl: contract.documentUrl,
      changeSummary: versionSummary.trim(),
      authorId: currentUser.id,
    })
    setVersionSummary('')
    setShowVersionForm(false)
  }

  const transitionContract = (to: Contract['status']) => {
    if (!canEdit || !canTransition(contract.status, to, currentUser.role)) return
    useContracts.getState().update(contractId, { status: to })
    const updatedContract = useContracts.getState().items.find((item) => item.id === contractId)
    if (updatedContract) syncContractReminders(updatedContract)
  }

  const workspaceActions = nextActions(contract, currentUser.role).filter(
    (action) => {
      if (
        ['pending_approval', 'approved', 'rejected', 'expiring_soon', 'expired'].includes(
          action.status,
        )
      ) {
        return false
      }
      return !(
        contract.status === 'pending_approval' &&
        ['draft', 'approved', 'rejected'].includes(action.status)
      )
    },
  )

  const parentContract = visibleContracts.find((item) => item.id === contract.parentContractId)
  const childContracts = visibleContracts.filter((item) => item.parentContractId === contractId)
  const compareVersion = contractVersions.find((version) => version.id === compareVersionId)
  const latestVersion = contractVersions[0]
  const versionDiff =
    compareVersion && latestVersion
      ? diffLines(compareVersion.body ?? '', latestVersion.body ?? '')
      : []

  const handleWorkspaceAction = (status: Contract['status']) => {
    if (status !== 'renewed') {
      transitionContract(status)
      return
    }
    if (!canEdit) return
    setError('')
    try {
      const renewal = createRenewalContract(contract)
      navigate(`/legal/contracts/${encodeURIComponent(renewal.id)}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create the linked renewal.')
    }
  }

  return (
    <div className="min-h-full bg-canvas" aria-label={`Contract workspace: ${contract.title}`}>
      <div className="mx-auto min-h-screen max-w-7xl">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-5 py-4">
          <Button variant="ghost" icon={<ArrowLeft size={18} />} onClick={onClose}>
            Back to contracts
          </Button>
          {canEdit && (
            <Button
              variant="secondary"
              icon={<PenLine size={16} />}
              onClick={() => onEdit(contract)}
            >
              Edit contract
            </Button>
          )}
        </header>

        <main className="space-y-6 p-5 sm:p-8">
          <Card className="p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Contract workspace</p>
                <h1 className="mt-2 text-2xl font-semibold text-ink-900">{contract.title}</h1>
                <p className="mt-2 text-sm text-ink-500">Counterparty: {contract.party}</p>
              </div>
              <Badge tone={CONTRACT_STATUS_TONES[autoStatus(contract).status]}>
                {displayStatus(autoStatus(contract).status)}
              </Badge>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-5 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs text-ink-400">Contract number</p>
                <p className="mt-1 text-sm font-medium text-ink-700">{contract.contractNumber ?? 'Not assigned'}</p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Contract type</p>
                <p className="mt-1 text-sm font-medium text-ink-700">
                  {displayContractType(contract.contractType)}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Contract owner</p>
                <p className="mt-1 text-sm font-medium text-ink-700">{displayName(contract.ownerId)}</p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Counterparty record</p>
                <p className="mt-1 text-sm font-medium text-ink-700">
                  {counterparty?.legalName ?? counterparty?.name ?? contract.party}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Start date</p>
                <p className="mt-1 text-sm font-medium text-ink-700">{formatDate(contract.startDate)}</p>
              </div>
              <div>
                <p className="text-xs text-ink-400">End date</p>
                <p className="mt-1 text-sm font-medium text-ink-700">{formatDate(contract.endDate)}</p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Renewal date</p>
                <p className="mt-1 text-sm font-medium text-ink-700">{formatDate(contract.renewalDate)}</p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Legal entity</p>
                <p className="mt-1 text-sm font-medium capitalize text-ink-700">
                  {contract.entity?.replaceAll('_', ' ') ?? 'Not specified'}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Department</p>
                <p className="mt-1 text-sm font-medium capitalize text-ink-700">
                  {contract.departmentId ?? 'Not specified'}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Contract value</p>
                <p className="mt-1 text-sm font-medium text-ink-700">
                  {contract.value !== undefined ? formatMoney(contract.value, contract.currency) : 'Not specified'}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Notice period</p>
                <p className="mt-1 text-sm font-medium text-ink-700">
                  {contract.noticePeriodDays !== undefined ? `${contract.noticePeriodDays} days` : 'Not specified'}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Auto-renew</p>
                <p className="mt-1 text-sm font-medium text-ink-700">{contract.autoRenew ? 'Yes' : 'No'}</p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Renewal term</p>
                <p className="mt-1 text-sm font-medium text-ink-700">
                  {contract.renewalTermMonths ? `${contract.renewalTermMonths} months` : 'Not specified'}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Signed date</p>
                <p className="mt-1 text-sm font-medium text-ink-700">{formatDate(contract.signedDate)}</p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Governing law</p>
                <p className="mt-1 text-sm font-medium text-ink-700">{contract.governingLaw ?? 'Not specified'}</p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Template</p>
                <p className="mt-1 text-sm font-medium text-ink-700">
                  {template?.name ?? contract.templateId ?? 'Not specified'}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Confidential</p>
                <p className="mt-1 text-sm font-medium text-ink-700">{contract.confidential ? 'Yes' : 'No'}</p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Tags</p>
                <p className="mt-1 text-sm font-medium text-ink-700">
                  {contract.tags?.join(', ') || 'None'}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Created</p>
                <p className="mt-1 text-sm font-medium text-ink-700">{formatDate(contract.createdAt)}</p>
              </div>
              <div>
                <p className="text-xs text-ink-400">Last updated</p>
                <p className="mt-1 text-sm font-medium text-ink-700">{formatDate(contract.updatedAt)}</p>
              </div>
            </div>
            {workspaceActions.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
                {workspaceActions.map((action) => (
                  <Button
                    key={action.status}
                    variant="secondary"
                    disabled={!canEdit}
                    onClick={() => handleWorkspaceAction(action.status)}
                  >
                    {action.label}
                  </Button>
                ))}
              </div>
            )}
          </Card>

          {error && (
            <p role="alert" className="rounded-lg bg-tone-red/10 p-3 text-sm text-tone-red">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card
              title={
                <span className="flex items-center gap-2">
                  <FileText size={18} className="text-ink-500" />
                  {documentName ? 'Uploaded contract' : 'Contract document'}
                </span>
              }
            >
              <div className="rounded-lg border border-line p-4">
                <p className="break-all text-sm font-medium text-ink-700">
                  {documentName || contract.documentUrl || 'No document uploaded'}
                </p>

                <p className="mt-1 text-xs text-ink-500">
                  {documentName
                    ? 'PDF stored in this browser'
                    : contract.documentUrl
                      ? 'External document link'
                      : 'Upload a PDF from Edit contract.'}
                </p>

                {(documentName || contract.documentUrl) && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button variant="secondary" icon={<FileText size={15} />} onClick={openDocument}>
                      Open document
                    </Button>
                    {documentName && (
                      <Button variant="secondary" icon={<Download size={15} />} onClick={downloadDocument}>
                        Download PDF
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </Card>

            <Card
              title={
                <span className="flex items-center gap-2">
                  <CalendarDays size={18} className="text-ink-500" />
                  Contract notes
                </span>
              }
            >
              <p className="whitespace-pre-wrap text-sm leading-6 text-ink-700">
                {contract.notes || 'No notes have been added to this contract.'}
              </p>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ContractRemindersPanel
              contract={contract}
              canManage={canEdit || contract.ownerId === currentUser.id}
            />
            <ContractObligationsPanel
              contractId={contractId}
              ownerId={contract.ownerId}
              canEdit={canEdit}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card title="Contract body">
                {canEdit && contract.status === 'draft' ? (
                  <>
                    {clauses.length > 0 && (
                      <div className="mb-3 flex items-end gap-2">
                        <Field label="Insert clause" className="min-w-0 flex-1">
                          <Select
                            value={selectedClauseId}
                            placeholder="Choose a clause"
                            options={clauses.map((clause) => ({
                              value: clause.id,
                              label: `${clause.title} · ${clause.category}`,
                            }))}
                            onChange={(event) => setSelectedClauseId(event.target.value)}
                          />
                        </Field>
                        <Button
                          variant="secondary"
                          icon={<Plus size={15} />}
                          disabled={!selectedClauseId}
                          onClick={insertClause}
                        >
                          Insert clause
                        </Button>
                      </div>
                    )}
                    <Textarea
                      rows={12}
                      value={bodyDraft}
                      onChange={(event) => setBodyDraft(event.target.value)}
                      placeholder="Add contract text or template-generated content."
                    />
                    <div className="mt-3 flex justify-end">
                      <Button
                        disabled={bodyDraft === (contract.body ?? '')}
                        onClick={saveBody}
                      >
                        Save body
                      </Button>
                    </div>
                  </>
                ) : (
                  <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-canvas p-4 text-sm leading-6 text-ink-700">
                    {contract.body || 'No contract text has been added.'}
                  </pre>
                )}
              </Card>

              <Card
                title={
                  <span className="flex items-center gap-2">
                    <History size={17} />
                    Versions
                  </span>
                }
              >
                {canEdit && (
                  <div className="mb-4 flex justify-end">
                    <Button
                      variant="secondary"
                      icon={<FileText size={15} />}
                      onClick={() => setShowVersionForm(true)}
                    >
                      Save as new version
                    </Button>
                  </div>
                )}
                {contractVersions.length === 0 ? (
                  <EmptyState title="No saved versions" description="Saved contract versions will appear here." />
                ) : (
                  <div className="space-y-3">
                    {contractVersions.map((version) => (
                      <div key={version.id} className="rounded-md border border-line p-3">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-semibold text-ink-700">
                            Version {version.versionNo}
                          </p>
                          <span className="text-xs text-ink-400">
                            {formatDate(version.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-ink-600">{version.changeSummary}</p>
                        <p className="mt-1 text-xs text-ink-400">
                          Saved by {displayName(version.authorId)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                {contractVersions.length > 1 && latestVersion && (
                  <div className="mt-5 border-t border-line pt-4">
                    <Field label={`Compare version with version ${latestVersion.versionNo}`}>
                      <Select
                        value={compareVersionId}
                        options={contractVersions
                          .filter((version) => version.id !== latestVersion.id)
                          .map((version) => ({
                            value: version.id,
                            label: `Version ${version.versionNo}`,
                          }))}
                        onChange={(event) => setCompareVersionId(event.target.value)}
                      />
                    </Field>
                    <div className="mt-3 max-h-64 overflow-auto rounded-md border border-line bg-canvas p-3 font-mono text-xs">
                      {versionDiff.map((line, index) => (
                        <p
                          key={`${index}-${line.kind}`}
                          className={
                            line.kind === 'added'
                              ? 'text-tone-green'
                              : line.kind === 'removed'
                                ? 'text-tone-red'
                                : 'text-ink-500'
                          }
                        >
                          {line.kind === 'added' ? '+ ' : line.kind === 'removed' ? '- ' : '  '}
                          {line.text || ' '}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            </div>

            <div className="space-y-6">
              <Card title="Linked contracts">
                {parentContract && (
                  <div className="mb-4">
                    <p className="mb-2 text-xs font-medium text-ink-500">Parent agreement</p>
                    <Button
                      variant="secondary"
                      className="w-full justify-start"
                      onClick={() => navigate(`/legal/contracts/${encodeURIComponent(parentContract.id)}`)}
                    >
                      {parentContract.contractNumber ? `${parentContract.contractNumber} · ` : ''}
                      {parentContract.title}
                    </Button>
                  </div>
                )}
                {childContracts.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-ink-500">Related agreements</p>
                    {childContracts.map((child) => (
                      <Button
                        key={child.id}
                        variant="secondary"
                        className="w-full justify-start"
                        onClick={() => navigate(`/legal/contracts/${encodeURIComponent(child.id)}`)}
                      >
                        {child.contractNumber ? `${child.contractNumber} · ` : ''}
                        {child.title}
                      </Button>
                    ))}
                  </div>
                ) : !parentContract ? (
                  <EmptyState title="No linked contracts" description="Parent agreements and related contracts will appear here." />
                ) : null}
              </Card>

              <Card title="Activity">
                {activityEntries.length === 0 ? (
                  <EmptyState title="No activity yet" description="Changes to this contract will appear here." />
                ) : (
                  <div className="space-y-3">
                    {activityEntries.slice(0, 20).map((entry) => (
                      <div key={entry.id} className="border-b border-line pb-3 last:border-0 last:pb-0">
                        <p className="text-sm text-ink-700">
                          {displayName(entry.userId)} {entry.action} contract
                          {entry.detail ? ` (${entry.detail})` : ''}
                        </p>
                        <p className="mt-1 text-xs text-ink-400">{formatDate(entry.at)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>

          <Card
            title={
              <span className="flex items-center gap-2">
                <CheckCircle2 size={18} className="text-ink-500" />
                Approval workflow
              </span>
            }
          >
            {pendingApproval && (
              <p className="mt-4 flex items-center gap-2 text-sm text-ink-700">
                <Clock3 size={16} />
                Step {pendingApproval.step} is awaiting {displayName(pendingApproval.approverId)}.
              </p>
            )}

            {!pendingApproval && canRequestApproval && (
              <div className="mt-4 rounded-lg border border-line bg-canvas p-4">
                <p className="text-sm font-medium text-ink-700">Request policy-based approval</p>
                <p className="mt-1 text-xs text-ink-500">
                  The matching policy determines the authorised reviewers and approval order.
                </p>
                {policyMatch?.usedFallback ? (
                  <p className="mt-3 text-xs text-ink-500">
                    No policy matched. Default Legal review will be assigned to Muskan.
                  </p>
                ) : (
                  <p className="mt-3 text-xs text-ink-500">
                    Matching policies: {policyMatch?.policies.map((policy) => policy.name).join(', ') || 'Default Legal review'}
                  </p>
                )}
                <p className="mt-2 text-xs text-ink-600">
                  Approval order: {eligiblePolicyApprovers.map(displayName).join(' → ') || 'No eligible approver other than you'}
                </p>
                <Field label="Comments for approvers" className="mt-3">
                  <Textarea
                    value={requestNote}
                    onChange={(event) => setRequestNote(event.target.value)}
                    placeholder="Add instructions or context for reviewers (optional)"
                    rows={3}
                  />
                </Field>
                <div className="mt-3 flex justify-end">
                  <Button
                    icon={<Send size={15} />}
                    disabled={
                      eligiblePolicyApprovers.length === 0 ||
                      saving ||
                      !['draft', 'legal_review'].includes(contract.status)
                    }
                    onClick={requestApproval}
                  >
                    {saving ? 'Submitting…' : 'Request approval'}
                  </Button>
                </div>
              </div>
            )}

            {!canRequestApproval && !pendingApproval && (
              <p className="mt-4 text-sm text-ink-500">
                You can view this workflow but do not have permission to request approval.
              </p>
            )}

            {!['draft', 'legal_review'].includes(contract.status) && !pendingApproval && canRequestApproval && (
              <p className="mt-4 text-sm text-ink-500">
                Approval requests are available while a contract is in Draft or Legal review.
              </p>
            )}

            {approvals.length === 0 ? (
              <EmptyState title="No approval requests" description="Approval history will appear here." />
            ) : (
              <div className="mt-5 space-y-4">
                {approvals.map((approval) => {
                  const canDecide =
                    approval.status === 'pending' &&
                    isCurrentApprovalStep(approval, approvals) &&
                    approval.approverId === currentUser.id &&
                    roleHasPermission(currentUser.role, 'legal.approve')

                  return (
                    <div key={approval.id} className="rounded-lg border border-line p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-ink-700">
                            Step {approval.step} approver: {displayName(approval.approverId)}
                          </p>
                          <p className="mt-1 text-xs text-ink-500">
                            Requested by {displayName(approval.requestedById ?? '')}
                          </p>
                        </div>
                        <Badge tone={APPROVAL_STATUS_TONES[approval.status]}>
                          {APPROVAL_STATUS_LABELS[approval.status]}
                        </Badge>
                      </div>

                      {(approval.requestComment || approval.legacyApprovalId && approval.comment) && (
                        <p className="mt-3 text-sm text-ink-700">
                          <span className="font-medium">Request comments:</span>{' '}
                          {approval.requestComment ?? approval.comment}
                        </p>
                      )}

                      <p className="mt-2 text-xs text-ink-400">
                        Requested: {formatDate(approval.createdAt)}
                      </p>
                      {(approval.decisionComment || (approval.status !== 'pending' && approval.comment)) && (
                        <p className="mt-2 text-sm text-ink-700">
                          <span className="font-medium">Decision comments:</span>{' '}
                          {approval.decisionComment ?? approval.comment}
                        </p>
                      )}
                      {approval.decidedAt && (
                        <p className="mt-2 text-xs text-ink-400">
                          Decision by {displayName(approval.decidedById ?? approval.approverId)}:{' '}
                          {formatDate(approval.decidedAt)}
                        </p>
                      )}

                      {canDecide && (
                        <Field label="Decision comments" className="mt-4 border-t border-line pt-4">
                          <Textarea
                            value={decisionNote}
                            onChange={(event) => setDecisionNote(event.target.value)}
                            placeholder="Add comments for the contract owner"
                            rows={3}
                          />
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button
                              variant="primary"
                              disabled={saving}
                              icon={<CheckCircle2 size={15} />}
                              onClick={() => decideApproval(approval.id, 'approved')}
                            >
                              Approve
                            </Button>
                            <Button
                              variant="danger"
                              disabled={saving}
                              icon={<XCircle size={15} />}
                              onClick={() => decideApproval(approval.id, 'rejected')}
                            >
                              Reject
                            </Button>
                          </div>
                        </Field>
                      )}

                      {approval.status === 'pending' && !canDecide && (
                        <p className="mt-3 flex items-center gap-2 text-xs text-tone-orange">
                          <Clock3 size={14} />
                          {isCurrentApprovalStep(approval, approvals)
                            ? `Waiting for ${displayName(approval.approverId)} to review.`
                            : 'Waiting for an earlier approval step.'}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

          <ContractComments contractId={contractId} />

          <SignatoriesPanel contractId={contractId} canEdit={canEdit} />

        </main>
      </div>
      {showVersionForm && (
        <Modal
          open
          onClose={() => setShowVersionForm(false)}
          title="Save contract version"
          footer={
            <>
              <Button variant="secondary" onClick={() => setShowVersionForm(false)}>
                Cancel
              </Button>
              <Button disabled={!versionSummary.trim()} onClick={saveVersion}>
                Save version
              </Button>
            </>
          }
        >
          <Field label="Change summary">
            <Input
              autoFocus
              value={versionSummary}
              onChange={(event) => setVersionSummary(event.target.value)}
              placeholder="Summarize what changed in this version"
            />
          </Field>
        </Modal>
      )}
    </div>
  )
}

function SignatoriesPanel({
  contractId,
  canEdit,
}: {
  contractId: string
  canEdit: boolean
}) {
  const signatories = useContractSignatories(useShallow((state) =>
    state.items
      .filter((item) => item.contractId === contractId)
      .sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt)),
  ))
  const contract = useContracts((state) =>
    state.items.find((item) => item.id === contractId),
  )
  const [accessToken, setAccessToken] = useState('')
  const [signingIn, setSigningIn] = useState(false)
  const [sending, setSending] = useState(false)
  const [remoteSignatories, setRemoteSignatories] = useState<
    Record<string, { status: ContractSignatory['status']; providerStatus?: string; signedAt?: string }>
  >({})
  const [remoteRequestStatus, setRemoteRequestStatus] = useState('')
  const [editing, setEditing] = useState<boolean | null>(null)
  const [error, setError] = useState('')
  const hasOpenRequest = signatories.some(
    (signatory) =>
      signatory.signatureRequestId &&
      ['draft', 'sent', 'viewed'].includes(signatory.providerStatus ?? ''),
  ) || ['draft', 'sent', 'viewed'].includes(remoteRequestStatus)

  const refreshProviderStatus = async () => {
    if (!accessToken || !signatureBackendConfigured()) return
    try {
      const supabase = getSignatureSupabase()
      const { data: signatureRequest, error: requestError } = await supabase
        .from('legal_signature_requests')
        .select('id, status')
        .eq('contract_id', contractId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (requestError) throw requestError
      if (!signatureRequest) return
      setRemoteRequestStatus(signatureRequest.status)
      const { data: rows, error: signerError } = await supabase
        .from('legal_signature_signers')
        .select('employee_id, status, provider_status, signed_at')
        .eq('request_id', signatureRequest.id)
      if (signerError) throw signerError
      const next: typeof remoteSignatories = {}
      rows.forEach((row) => {
        next[row.employee_id] = {
          status: row.status,
          providerStatus: row.provider_status ?? undefined,
          signedAt: row.signed_at ?? undefined,
        }
      })
      setRemoteSignatories(next)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to refresh DocuSign status.')
    }
  }

  useEffect(() => {
    if (!accessToken) return
    void refreshProviderStatus()
    const interval = window.setInterval(() => void refreshProviderStatus(), 30000)
    const onFocus = () => void refreshProviderStatus()
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', onFocus)
    }
  }, [accessToken, contractId])

  useEffect(() => {
    if (!signatureBackendConfigured()) return
    const supabase = getSignatureSupabase()
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) {
        setError(`Unable to read the work account session: ${sessionError.message}`)
        return
      }
      setAccessToken(data.session?.access_token ?? '')
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccessToken(session?.access_token ?? '')
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  const reorder = (index: number, offset: -1 | 1) => {
    const nextIndex = index + offset
    if (nextIndex < 0 || nextIndex >= signatories.length) return
    const next = [...signatories]
    ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
    const store = useContractSignatories.getState()
    next.forEach((signatory, order) => store.update(signatory.id, { order: order + 1 }))
  }

  const signInToSend = async () => {
    setError('')
    setSigningIn(true)
    try {
      const supabase = getSignatureSupabase()
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'azure',
        options: { scopes: 'email', redirectTo: window.location.href },
      })
      if (authError) throw authError
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to connect the work account.')
      setSigningIn(false)
    }
  }

  const sendRequest = async () => {
    setError('')
    if (hasOpenRequest) {
      setError('An active signature request already exists for this contract.')
      return
    }
    const drafts = signatories.map((signatory) => ({
      employeeId: signatory.employeeId ?? signatory.userId ?? '',
      name: signatory.name,
      email: signatory.email,
      order: signatory.order,
    }))
    const validationError = validateInternalSignatories(drafts)
    if (validationError) {
      setError(validationError)
      return
    }
    if (!signatureBackendConfigured()) {
      setError(
        'Signature sending is unavailable until Supabase and DocuSign are configured. No signing request was sent.',
      )
      return
    }
    if (!accessToken) {
      setError('Connect your authenticated Ops Hub work account before sending a signature request.')
      return
    }
    if (!contract) {
      setError('The contract could not be found.')
      return
    }
    setSending(true)
    try {
      const document = await getContractDocument(contractId)
      if (!document) {
        throw new Error('Upload the original PDF in Edit contract before requesting signatures.')
      }
      const supabase = getSignatureSupabase()
      const safeName = document.name.replace(/[^a-zA-Z0-9._-]/g, '_')
      const originalDocumentPath = `${contractId}/${uid()}-${safeName}`
      const { error: uploadError } = await supabase.storage
        .from('contract-originals')
        .upload(originalDocumentPath, document.file, {
          contentType: 'application/pdf',
          upsert: false,
        })
      if (uploadError) throw uploadError

      const result = await supabaseSignatureProvider.createRequest(
        contract,
        originalDocumentPath,
        signatories,
        accessToken,
      )
      const store = useContractSignatories.getState()
      signatories.forEach((signatory) => {
        store.update(signatory.id, {
          status: 'pending',
          providerStatus: 'draft',
          signatureRequestId: result.requestId,
        })
      })
      window.location.assign(result.senderViewUrl)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to send the signature request.')
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <Card
        title="Signatories"
        action={
          canEdit ? (
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => setEditing(true)} disabled={hasOpenRequest}>
                Select employees
              </Button>
              <Button
                size="sm"
                variant="primary"
                icon={<Send size={14} />}
                disabled={signatories.length === 0 || sending || hasOpenRequest}
                onClick={sendRequest}
              >
                {sending ? 'Sending…' : 'Send signature request'}
              </Button>
            </div>
          ) : undefined
        }
      >
        {signatories.length === 0 ? (
          <EmptyState title="No signatories yet" description="Add the people who need to sign this contract." />
        ) : (
          <div className="space-y-3">
            {signatories.map((signatory, index) => (
              <div key={signatory.id} className="flex flex-col justify-between gap-3 rounded-lg border border-line p-3 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-800">
                    {index + 1}. {signatory.name}
                    {signatory.internal && <span className="ml-2 text-xs font-normal text-ink-500">Internal</span>}
                  </p>
                  <p className="mt-1 text-xs text-ink-500">{signatory.email}</p>
                  {(remoteSignatories[signatory.employeeId ?? signatory.userId ?? '']?.signedAt || signatory.signedDate) && (
                    <p className="mt-1 text-xs text-ink-500">Signed {formatDate(remoteSignatories[signatory.employeeId ?? signatory.userId ?? '']?.signedAt || signatory.signedDate)}</p>
                  )}
                  {(remoteSignatories[signatory.employeeId ?? signatory.userId ?? '']?.providerStatus || signatory.providerStatus) && (
                    <p className="mt-1 text-xs text-ink-500">
                      Provider status: {remoteSignatories[signatory.employeeId ?? signatory.userId ?? '']?.providerStatus || signatory.providerStatus}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge
                    tone={
                      (remoteSignatories[signatory.employeeId ?? signatory.userId ?? '']?.status ?? signatory.status) === 'signed'
                        ? 'green'
                        : (remoteSignatories[signatory.employeeId ?? signatory.userId ?? '']?.status ?? signatory.status) === 'declined'
                          ? 'red'
                          : (remoteSignatories[signatory.employeeId ?? signatory.userId ?? '']?.status ?? signatory.status) === 'voided'
                            ? 'gray'
                          : (remoteSignatories[signatory.employeeId ?? signatory.userId ?? '']?.status ?? signatory.status) === 'pending'
                            ? 'gray'
                            : 'blue'
                    }
                  >
                    {remoteSignatories[signatory.employeeId ?? signatory.userId ?? '']?.status ?? signatory.status}
                  </Badge>
                  {canEdit && (
                    <>
                      <Button size="sm" variant="ghost" aria-label={`Move ${signatory.name} earlier`} disabled={index === 0} onClick={() => reorder(index, -1)}>
                        <ArrowUp size={14} />
                      </Button>
                      <Button size="sm" variant="ghost" aria-label={`Move ${signatory.name} later`} disabled={index === signatories.length - 1} onClick={() => reorder(index, 1)}>
                        <ArrowDown size={14} />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Remove ${signatory.name}`}
                        disabled={hasOpenRequest}
                        onClick={() => useContractSignatories.getState().remove(signatory.id)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        {error && <p role="alert" className="mt-4 text-sm text-tone-red">{error}</p>}
        {remoteRequestStatus && (
          <p className="mt-3 text-xs text-ink-500">
            DocuSign request: {remoteRequestStatus}. Status is verified from the signing service.
          </p>
        )}
        {canEdit && hasOpenRequest && signatories.some((signatory) => signatory.providerStatus === 'draft') && accessToken && (
          <div className="mt-4 flex justify-end">
            <Button
              size="sm"
              variant="secondary"
              disabled={sending}
              onClick={async () => {
                const requestId = signatories.find((signatory) => signatory.signatureRequestId)?.signatureRequestId
                if (!requestId || !accessToken) return
                setSending(true)
                setError('')
                try {
                  const result = await supabaseSignatureProvider.createSenderView(
                    requestId,
                    accessToken,
                  )
                  window.location.assign(result.url)
                } catch (cause) {
                  setError(cause instanceof Error ? cause.message : 'Unable to reopen DocuSign.')
                  setSending(false)
                }
              }}
            >
              Configure tabs in DocuSign
            </Button>
          </div>
        )}
        {canEdit && signatureBackendConfigured() && !accessToken && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-md border border-line bg-canvas p-3">
            <p className="text-xs text-ink-600">
              Sign requests require an authenticated work account.
            </p>
            <Button
              size="sm"
              variant="secondary"
              disabled={signingIn}
              onClick={signInToSend}
            >
              {signingIn ? 'Connecting…' : 'Connect work account'}
            </Button>
          </div>
        )}
        <p className="mt-4 border-t border-line pt-3 text-xs text-ink-500">
          External signatories are not supported. Signatory status can only change after a verified DocuSign webhook or server status reconciliation.
        </p>
      </Card>
      {editing && (
        <SignatoryModal
          key={`${contractId}-employee-signatories`}
          contractId={contractId}
          initialSelectedIds={signatories
            .map((signatory) => signatory.employeeId ?? signatory.userId)
            .filter((id): id is string => !!id)}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

function SignatoryModal({
  contractId,
  initialSelectedIds,
  onClose,
}: {
  contractId: string
  initialSelectedIds: string[]
  onClose: () => void
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>(initialSelectedIds)
  const [error, setError] = useState('')

  const save = () => {
    const drafts = employeeSignatories(selectedIds)
    const validationError = validateInternalSignatories(drafts)
    if (validationError) {
      setError(validationError)
      return
    }
    const store = useContractSignatories.getState()
    const existing = store.items.filter((item) => item.contractId === contractId)
    existing.forEach((item) => store.remove(item.id))
    drafts.forEach((draft) => {
      store.add({
        contractId,
        employeeId: draft.employeeId,
        userId: draft.employeeId,
        name: draft.name,
        email: draft.email,
        internal: true,
        order: draft.order,
        status: 'pending',
      })
    })
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Select employee signatories"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Save signatory</Button>
        </>
      }
    >
      <div className="space-y-4">
        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-ink-700">
            Registered employees
          </legend>
          <div className="grid max-h-64 grid-cols-1 gap-2 overflow-auto rounded-md border border-line p-3 sm:grid-cols-2">
            {USERS.map((employee) => (
              <label key={employee.id} className="flex items-center gap-2 rounded-md px-2 py-1 text-sm text-ink-700">
                <Input
                  type="checkbox"
                  className="size-4"
                  checked={selectedIds.includes(employee.id)}
                  onChange={(event) =>
                    setSelectedIds((current) =>
                      event.target.checked
                        ? [...current, employee.id]
                        : current.filter((id) => id !== employee.id),
                    )
                  }
                />
                <span>
                  <span className="block">{employee.name}</span>
                  <span className="block text-xs text-ink-400">{employee.department} · {employee.email}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="text-xs text-ink-500">
          Selection order becomes the sequential signing order. Use the move controls after saving to adjust it.
        </p>
        {error && <p role="alert" className="text-sm text-tone-red">{error}</p>}
      </div>
    </Modal>
  )
}

function ContractRemindersPanel({
  contract,
  canManage,
}: {
  contract: Contract
  canManage: boolean
}) {
  const reminderItems = useReminders((state) => state.items)
  const reminders = useMemo(
    () => getContractReminders(contract.id),
    [contract.id, reminderItems],
  )
  const [showCustomReminder, setShowCustomReminder] = useState(false)
  const terminal = ['terminated', 'archived', 'expired', 'renewed'].includes(contract.status)

  return (
    <>
      <Card
        title={
          <span className="flex items-center gap-2">
            <Bell size={17} />
            Reminders
          </span>
        }
        action={
          canManage ? (
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus size={14} />}
              onClick={() => setShowCustomReminder(true)}
            >
              Add custom reminder
            </Button>
          ) : undefined
        }
      >
        {reminders.length === 0 ? (
          <EmptyState title="No reminders yet" description="Contract deadlines and custom reminders will appear here." />
        ) : (
          <div className="space-y-3">
            {reminders.map((reminder) => {
              const state = reminderState(reminder)
              return (
                <div
                  key={reminder.id}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-line p-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink-800">{reminder.title}</p>
                    <p className="mt-1 text-xs text-ink-500">
                      Due {formatDate(reminder.dueDate)} · Owner: {displayName(reminder.ownerId)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone={REMINDER_STATE_META[state].tone}>
                      {REMINDER_STATE_META[state].label}
                    </Badge>
                    {canManage && !terminal && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          useReminders.getState().update(reminder.id, {
                            status: reminder.status === 'done' ? 'open' : 'done',
                          })
                        }
                      >
                        {reminder.status === 'done' ? 'Reopen' : 'Mark done'}
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>
      {showCustomReminder && (
        <CustomReminderModal
          contract={contract}
          onClose={() => setShowCustomReminder(false)}
          onCreated={() => setShowCustomReminder(false)}
        />
      )}
    </>
  )
}

function CustomReminderModal({
  contract,
  onClose,
  onCreated,
}: {
  contract: Contract
  onClose: () => void
  onCreated: () => void
}) {
  const [dueDate, setDueDate] = useState(daysFromToday(30))
  const [intervals, setIntervals] = useState('30, 14, 7, 2')
  const [ownerId, setOwnerId] = useState(contract.ownerId)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')

  const save = () => {
    const values = intervals.split(',').map((value) => value.trim())
    if (values.length === 0 || values.some((value) => !/^\d+$/.test(value))) {
      setError('Enter alert intervals as comma-separated whole days, such as 30, 7, 1.')
      return
    }

    try {
      addCustomContractReminder(contract, {
        dueDate,
        intervals: values.map(Number),
        ownerId,
        notes,
      })
      onCreated()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to add this reminder.')
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Add custom reminder"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Add reminder</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Due date">
          <Input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
        </Field>
        <Field label="Alert intervals (days before due date)" hint="Enter one or more comma-separated whole days.">
          <Input value={intervals} onChange={(event) => setIntervals(event.target.value)} />
        </Field>
        <Field label="Owner">
          <Select
            value={ownerId}
            options={USERS.map((user) => ({ value: user.id, label: user.name }))}
            onChange={(event) => setOwnerId(event.target.value)}
          />
        </Field>
        <Field label="Note">
          <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} />
        </Field>
        {error && <p role="alert" className="text-sm text-tone-red">{error}</p>}
      </div>
    </Modal>
  )
}

function ContractObligationsPanel({
  contractId,
  ownerId,
  canEdit,
}: {
  contractId: string
  ownerId: string
  canEdit: boolean
}) {
  const obligations = useContractObligations(useShallow((state) =>
    state.items
      .filter((item) => item.contractId === contractId)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
  ))
  const [editing, setEditing] = useState<ContractObligation | 'new' | null>(null)

  return (
    <>
      <Card
        title="Obligations"
        action={
          canEdit ? (
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus size={14} />}
              onClick={() => setEditing('new')}
            >
              Add obligation
            </Button>
          ) : undefined
        }
      >
        {obligations.length === 0 ? (
          <EmptyState title="No obligations yet" description="Record post-signature commitments and due dates here." />
        ) : (
          <div className="space-y-3">
            {obligations.map((obligation) => (
              <div key={obligation.id} className="flex items-start justify-between gap-3 rounded-lg border border-line p-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-800">{obligation.description}</p>
                  <p className="mt-1 text-xs text-ink-500">
                    Due {formatDate(obligation.dueDate)} · {displayName(obligation.ownerId)} ·{' '}
                    {obligation.recurrence === 'none' ? 'One-time' : obligation.recurrence}
                  </p>
                  <Badge tone={obligation.status === 'done' ? 'green' : 'blue'}>
                    {obligation.status === 'done' ? 'Done' : 'Open'}
                  </Badge>
                </div>
                {canEdit && (
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const status: ContractObligation['status'] =
                          obligation.status === 'done' ? 'open' : 'done'
                        const updated = { ...obligation, status }
                        useContractObligations.getState().update(obligation.id, { status })
                        syncObligationReminder(updated, status === 'open')
                      }}
                    >
                      {obligation.status === 'done' ? 'Reopen' : 'Complete'}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(obligation)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete obligation ${obligation.description}`}
                      onClick={() => {
                        removeObligationReminder(obligation)
                        useContractObligations.getState().remove(obligation.id)
                      }}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
      {editing !== null && (
        <ObligationModal
          key={editing === 'new' ? 'new-obligation' : editing.id}
          contractId={contractId}
          ownerId={ownerId}
          obligation={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

function ObligationModal({
  contractId,
  ownerId,
  obligation,
  onClose,
}: {
  contractId: string
  ownerId: string
  obligation?: ContractObligation
  onClose: () => void
}) {
  const [description, setDescription] = useState(obligation?.description ?? '')
  const [assignedOwner, setAssignedOwner] = useState(obligation?.ownerId ?? ownerId)
  const [dueDate, setDueDate] = useState(obligation?.dueDate ?? daysFromToday(30))
  const [recurrence, setRecurrence] = useState<ContractObligation['recurrence']>(
    obligation?.recurrence ?? 'none',
  )
  const [status, setStatus] = useState<ContractObligation['status']>(obligation?.status ?? 'open')
  const [error, setError] = useState('')

  const save = () => {
    if (
      !description.trim() ||
      !assignedOwner ||
      !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) ||
      !isValid(parseISO(dueDate))
    ) {
      setError('Enter a description, valid due date, and owner.')
      return
    }

    const draft = {
      contractId,
      description: description.trim(),
      ownerId: assignedOwner,
      dueDate,
      recurrence,
      status,
    }
    const store = useContractObligations.getState()
    let saved: ContractObligation
    if (obligation) {
      store.update(obligation.id, draft)
      saved = { ...obligation, ...draft }
    } else {
      saved = store.add(draft)
    }
    syncObligationReminder(
      saved,
      obligation?.status === 'done' && saved.status === 'open',
    )
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={obligation ? 'Edit obligation' : 'Add obligation'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Save obligation</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Description">
          <Input value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>
        <Field label="Owner">
          <Select
            value={assignedOwner}
            options={USERS.map((user) => ({ value: user.id, label: user.name }))}
            onChange={(event) => setAssignedOwner(event.target.value)}
          />
        </Field>
        <Field label="Due date">
          <Input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
        </Field>
        <Field label="Recurrence">
          <Select
            value={recurrence}
            options={[
              { value: 'none', label: 'One-time' },
              { value: 'monthly', label: 'Monthly' },
              { value: 'quarterly', label: 'Quarterly' },
              { value: 'yearly', label: 'Yearly' },
            ]}
            onChange={(event) => setRecurrence(event.target.value as ContractObligation['recurrence'])}
          />
        </Field>
        {obligation && (
          <Field label="Status">
            <Select
              value={status}
              options={[{ value: 'open', label: 'Open' }, { value: 'done', label: 'Done' }]}
              onChange={(event) => setStatus(event.target.value as ContractObligation['status'])}
            />
          </Field>
        )}
        {error && <p role="alert" className="text-sm text-tone-red">{error}</p>}
      </div>
    </Modal>
  )
}

export function ContractWorkspaceRoute() {
  const { id } = useParams()
  const navigate = useNavigate()
  if (!id) return null

  return (
    <ContractWorkspace
      contractId={id}
      onClose={() => navigate('/legal/contracts')}
      onEdit={(contract) =>
        navigate(`/legal/contracts?edit=${encodeURIComponent(contract.id)}`)
      }
    />
  )
}
