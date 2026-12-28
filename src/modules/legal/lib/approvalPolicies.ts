import { roleHasPermission } from '@/core/auth/permissions'
import { USERS } from '@/core/auth/users'
import { useReminders } from '@/core/reminders/reminderStore'
import { useContractApprovals } from '@/modules/legal/approvals'
import {
  useLegalApprovals,
  type Contract,
  type ContractApprovalPolicy,
  type LegalApproval,
} from '@/modules/legal/data'

export interface PolicyMatch {
  policies: ContractApprovalPolicy[]
  approverIds: string[]
  usedFallback: boolean
}

export function matchPolicy(
  contract: Contract,
  policies: ContractApprovalPolicy[],
): PolicyMatch {
  const matchingPolicies = policies.filter((policy) => {
    const conditions = policy.conditions
    if (
      conditions.contractTypes?.length &&
      !conditions.contractTypes.includes(contract.contractType)
    ) {
      return false
    }
    if (
      conditions.minValue !== undefined &&
      (contract.value === undefined || contract.value < conditions.minValue)
    ) {
      return false
    }
    if (conditions.currency && conditions.currency !== contract.currency) return false
    if (
      conditions.confidential !== undefined &&
      conditions.confidential !== !!contract.confidential
    ) {
      return false
    }
    return true
  })

  const approverIds = [...new Set(matchingPolicies.flatMap((policy) => policy.approverIds))]
  if (approverIds.length > 0) {
    return { policies: matchingPolicies, approverIds, usedFallback: false }
  }
  return { policies: matchingPolicies, approverIds: ['u-muskan'], usedFallback: true }
}

export function isCurrentApprovalStep(
  approval: LegalApproval,
  approvals: LegalApproval[],
) {
  if (approval.status !== 'pending') return false
  const workflowId = approval.workflowId ?? `contract-${approval.contractId}`
  return !approvals.some(
    (candidate) =>
      candidate.contractId === approval.contractId &&
      (candidate.workflowId ?? `contract-${candidate.contractId}`) === workflowId &&
      candidate.status === 'pending' &&
      candidate.step < approval.step,
  )
}

export function migrateLegacyApprovals() {
  const legacyApprovals = useContractApprovals.getState().items
  const legalApprovals = useLegalApprovals.getState()
  const reminders = useReminders.getState()

  legacyApprovals.forEach((legacy) => {
    if (legalApprovals.items.some((approval) => approval.legacyApprovalId === legacy.id)) return

    legalApprovals.add({
      contractId: legacy.contractId,
      approverId: legacy.approverId,
      step: 1,
      workflowId: `legacy-${legacy.id}`,
      requestedById: legacy.requestedById,
      requestComment: legacy.comments,
      legacyApprovalId: legacy.id,
      status: legacy.status,
      comment: legacy.decisionComments ?? legacy.comments,
      decisionComment: legacy.decisionComments,
      decidedById: legacy.decidedById,
      decidedAt: legacy.decidedAt,
    })

    const oldLink = `/legal/contracts/${legacy.contractId}#approval-${legacy.id}`
    reminders.items
      .filter((reminder) => reminder.link === oldLink)
      .forEach((reminder) => reminders.remove(reminder.id))
  })
}

export function isAuthorisedApprover(userId: string) {
  const user = USERS.find((candidate) => candidate.id === userId)
  return !!user && roleHasPermission(user.role, 'legal.approve')
}
