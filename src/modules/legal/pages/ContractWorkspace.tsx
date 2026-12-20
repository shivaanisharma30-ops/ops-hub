
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  FileText,
  History,
  MessageSquare,
  PenLine,
  Send,
  XCircle,
} from 'lucide-react'

import { USERS } from '@/core/auth/users'
import { roleHasPermission } from '@/core/auth/permissions'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { formatMoney } from '@/core/utils'
import { Badge, Button, Card, Field, Input, Modal, Select, Textarea } from '@/components/ui'
import { useActivity } from '@/core/activity/activityStore'
import {
  useContracts,
  useContractRequests,
  useContractTemplates,
  useCounterparties,
  useContractVersions,
  type Contract,
} from '@/modules/legal/data'
import { APPROVAL_STATUSES, useContractApprovals } from '@/modules/legal/approvals'
import { getContractDocument } from '@/modules/legal/contractDocuments'
import { diffLines } from '@/modules/legal/lib/diff'
import { autoStatus, canTransition, nextActions } from '@/modules/legal/lib/lifecycle'
import { migrateContracts } from '@/modules/legal/lib/migration'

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

  const approvals = useContractApprovals(useShallow((state) =>
    state.items
      .filter((item) => item.contractId === contractId)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime(),
      ),
  ))

  const currentUser = useCurrentUser()
  const canEdit = useCan('legal.edit')
  const mayView =
    !!contract &&
    (!contract.confidential ||
      contract.ownerId === currentUser.id ||
      canEdit ||
      currentUser.role === 'admin') &&
    (canEdit ||
      currentUser.role === 'admin' ||
      contract.ownerId === currentUser.id ||
      requests.some(
        (request) => request.contractId === contract.id && request.requesterId === currentUser.id,
      ))
  const canRequestApproval = useCan('legal.request')

  const [approverId, setApproverId] = useState('')
  const [requestNote, setRequestNote] = useState('')
  const [decisionNote, setDecisionNote] = useState('')
  const [documentName, setDocumentName] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [bodyDraft, setBodyDraft] = useState('')
  const [versionSummary, setVersionSummary] = useState('')
  const [showVersionForm, setShowVersionForm] = useState(false)
  const [compareVersionId, setCompareVersionId] = useState('')
  const navigate = useNavigate()

  const relatedContractIds = useMemo(
    () => new Set([contractId, ...contracts.filter((item) => item.parentContractId === contractId).map((item) => item.id)]),
    [contractId, contracts],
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
    (approval) => approval.status === 'pending',
  )

  const availableApprovers = useMemo(
    () =>
      USERS.filter(
        (user) =>
          user.id !== currentUser.id &&
          roleHasPermission(user.role, 'legal.approve'),
      ),
    [currentUser.id],
  )

  useEffect(() => {
    if (!availableApprovers.some((user) => user.id === approverId)) {
      setApproverId(availableApprovers[0]?.id ?? '')
    }
  }, [approverId, availableApprovers])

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
    const approvalStore = useContractApprovals.getState()
    const selectedApprover = availableApprovers.find((user) => user.id === approverId)
    const latestPending = approvalStore.items.some(
      (approval) => approval.contractId === contractId && approval.status === 'pending',
    )
    if (
      !canRequestApproval ||
      !contract.title.trim() ||
      !contract.party.trim() ||
      !selectedApprover ||
      pendingApproval ||
      latestPending ||
      contract.status === 'expired' ||
      contract.status === 'terminated'
    ) {
      setError('Choose an authorised approver. This contract may not be eligible for approval.')
      return
    }

    setSaving(true)
    setError('')

    try {
      approvalStore.add({
        contractId,
        approverId,
        requestedById: currentUser.id,
        status: 'pending',
        comments: requestNote.trim() || undefined,
      })

      useContracts.getState().update(contractId, {
        status: 'pending_approval',
      })

      setRequestNote('')
    } catch {
      setError('Unable to submit the approval request.')
    } finally {
      setSaving(false)
    }
  }

  const decideApproval = (
    approvalId: string,
    decision: 'approved' | 'rejected' | 'changes_requested',
  ) => {
    const approval = useContractApprovals
      .getState()
      .items.find((item) => item.id === approvalId && item.contractId === contractId)
    if (
      !approval ||
      approval.status !== 'pending' ||
      approval.approverId !== currentUser.id ||
      !roleHasPermission(currentUser.role, 'legal.approve')
    ) {
      setError('Only the assigned authorised approver can make this decision.')
      return
    }

    setSaving(true)
    setError('')

    try {
      useContractApprovals.getState().update(approvalId, {
        status: decision,
        decidedById: currentUser.id,
        decisionComments: decisionNote.trim() || undefined,
        decidedAt: new Date().toISOString(),
      })

      useContracts.getState().update(contractId, {
        status: decision === 'approved' ? 'approved' : decision === 'rejected' ? 'rejected' : 'draft',
      })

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

  const parentContract = contracts.find((item) => item.id === contract.parentContractId)
  const childContracts = contracts.filter((item) => item.parentContractId === contractId)
  const compareVersion = contractVersions.find((version) => version.id === compareVersionId)
  const latestVersion = contractVersions[0]
  const versionDiff =
    compareVersion && latestVersion
      ? diffLines(compareVersion.body ?? '', latestVersion.body ?? '')
      : []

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
                    disabled={!canEdit || action.status === 'renewed'}
                    title={
                      action.status === 'renewed'
                        ? 'Linked renewal creation is planned for Phase 6.'
                        : undefined
                    }
                    onClick={() => transitionContract(action.status)}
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

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card title="Contract body">
                {canEdit && contract.status === 'draft' ? (
                  <>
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
                  <p className="text-sm text-ink-500">No saved versions yet.</p>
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
                  <p className="text-sm text-ink-500">No linked contracts.</p>
                ) : null}
              </Card>

              <Card title="Activity">
                {activityEntries.length === 0 ? (
                  <p className="text-sm text-ink-500">No activity recorded yet.</p>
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
                Pending approval from {displayName(pendingApproval.approverId)}.
              </p>
            )}

            {!pendingApproval && canRequestApproval && (
              <div className="mt-4 rounded-lg border border-line bg-canvas p-4">
                <p className="text-sm font-medium text-ink-700">Request an internal approval</p>
                <p className="mt-1 text-xs text-ink-500">
                  Assign an authorised Legal approver to review this contract.
                </p>

                {availableApprovers.length > 0 ? (
                  <>
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field label="Approver">
                        <Select
                          value={approverId}
                          options={availableApprovers.map((user) => ({
                            value: user.id,
                            label: user.name,
                          }))}
                          onChange={(event) => setApproverId(event.target.value)}
                        />
                      </Field>
                      <div className="self-end">
                        <Button
                          icon={<Send size={15} />}
                          disabled={
                            !approverId ||
                            saving ||
                            contract.status === 'expired' ||
                            contract.status === 'terminated'
                          }
                          onClick={requestApproval}
                        >
                          {saving ? 'Submitting…' : 'Request approval'}
                        </Button>
                      </div>
                    </div>
                    <Field label="Comments for approver" className="mt-3">
                      <Textarea
                        value={requestNote}
                        onChange={(event) => setRequestNote(event.target.value)}
                        placeholder="Add instructions or context for the reviewer (optional)"
                        rows={3}
                      />
                    </Field>
                  </>
                ) : (
                  <p className="mt-3 text-sm text-ink-500">
                    No other authorised approvers are available.
                  </p>
                )}
              </div>
            )}

            {!canRequestApproval && !pendingApproval && (
              <p className="mt-4 text-sm text-ink-500">
                You can view this workflow but do not have permission to request approval.
              </p>
            )}

            {(contract.status === 'expired' || contract.status === 'terminated') && !pendingApproval && (
              <p className="mt-4 text-sm text-ink-500">
                Expired or terminated contracts cannot be submitted for approval.
              </p>
            )}

            {approvals.length === 0 ? (
              <p className="mt-5 text-sm text-ink-500">No approval requests have been created yet.</p>
            ) : (
              <div className="mt-5 space-y-4">
                {approvals.map((approval) => {
                  const canDecide =
                    approval.status === 'pending' &&
                    approval.approverId === currentUser.id &&
                    roleHasPermission(currentUser.role, 'legal.approve')

                  return (
                    <div key={approval.id} className="rounded-lg border border-line p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-ink-700">
                            Approver: {displayName(approval.approverId)}
                          </p>
                          <p className="mt-1 text-xs text-ink-500">
                            Requested by {displayName(approval.requestedById)}
                          </p>
                        </div>
                        <Badge tone={APPROVAL_STATUS_TONES[approval.status]}>
                          {APPROVAL_STATUSES[approval.status]}
                        </Badge>
                      </div>

                      {approval.comments && (
                        <p className="mt-3 text-sm text-ink-700">
                          <span className="font-medium">Request comments:</span> {approval.comments}
                        </p>
                      )}

                      <p className="mt-2 text-xs text-ink-400">
                        Requested: {formatDate(approval.createdAt)}
                      </p>
                      {approval.decisionComments && (
                        <p className="mt-2 text-sm text-ink-700">
                          <span className="font-medium">Decision comments:</span>{' '}
                          {approval.decisionComments}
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
                              variant="secondary"
                              disabled={saving}
                              icon={<MessageSquare size={15} />}
                              onClick={() => decideApproval(approval.id, 'changes_requested')}
                            >
                              Request changes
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
                          Waiting for {displayName(approval.approverId)} to review.
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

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
