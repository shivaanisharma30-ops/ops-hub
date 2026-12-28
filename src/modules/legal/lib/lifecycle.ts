import type { RoleId } from '@/core/types'
import { todayStr } from '@/core/utils'
import type { Contract, ContractStatus } from '@/modules/legal/data'
import { daysToExpiry, rollForward } from '@/modules/legal/lib/dates'

export const ALLOWED_TRANSITIONS: Record<ContractStatus, ContractStatus[]> = {
  draft: ['legal_review', 'terminated', 'archived'],
  legal_review: ['draft', 'pending_approval', 'rejected', 'archived'],
  pending_approval: ['approved', 'rejected', 'draft'],
  approved: ['out_for_signature', 'draft', 'archived'],
  out_for_signature: ['partially_signed', 'active', 'rejected', 'draft'],
  partially_signed: ['active', 'rejected'],
  active: ['expiring_soon', 'renewed', 'terminated', 'archived'],
  expiring_soon: ['active', 'renewed', 'terminated', 'expired'],
  renewed: ['archived'],
  expired: ['renewed', 'archived'],
  terminated: ['archived'],
  rejected: ['draft', 'archived'],
  archived: [],
}

const LEGAL_ROLES: RoleId[] = ['admin', 'legal']
const APPROVER_ROLES: RoleId[] = ['admin', 'legal', 'management', 'finance']

const LEGACY_STATUS: Record<string, ContractStatus> = {
  review: 'legal_review',
  signature: 'out_for_signature',
  renewal: 'expiring_soon',
}

export function mapLegacyStatus(status: string): ContractStatus {
  if (Object.prototype.hasOwnProperty.call(LEGACY_STATUS, status)) return LEGACY_STATUS[status]
  if (Object.prototype.hasOwnProperty.call(ALLOWED_TRANSITIONS, status)) {
    return status as ContractStatus
  }
  return 'draft'
}

export function canTransition(from: ContractStatus, to: ContractStatus, role: RoleId) {
  if (!ALLOWED_TRANSITIONS[from].includes(to)) return false
  if (LEGAL_ROLES.includes(role)) return true
  return from === 'pending_approval' && ['approved', 'rejected'].includes(to) && APPROVER_ROLES.includes(role)
}

export function nextActions(contract: Pick<Contract, 'status'>, role: RoleId) {
  return ALLOWED_TRANSITIONS[contract.status]
    .filter((status) => canTransition(contract.status, status, role))
    .map((status) => ({
      status,
      label: {
        legal_review: 'Send to legal review',
        pending_approval: 'Submit for approval',
        approved: 'Approve',
        out_for_signature: 'Send for signature',
        partially_signed: 'Mark partially signed',
        active: 'Mark active',
        expiring_soon: 'Mark expiring soon',
        renewed: 'Renew',
        expired: 'Mark expired',
        terminated: 'Terminate',
        rejected: 'Reject',
        archived: 'Archive',
        draft: 'Return to draft',
      }[status],
    }))
}

export function autoStatus(
  contract: Pick<
    Contract,
    'status' | 'startDate' | 'endDate' | 'signedDate' | 'autoRenew' | 'renewalTermMonths'
  >,
  today = todayStr(),
): Pick<Contract, 'status' | 'endDate'> {
  let status = mapLegacyStatus(contract.status)
  let endDate = contract.endDate

  if (['renewed', 'terminated', 'archived', 'rejected'].includes(status)) {
    return { status }
  }

  let daysLeft = daysToExpiry({ endDate }, today)
  if (contract.autoRenew && endDate && daysLeft !== undefined && daysLeft < 0) {
    let rolledEndDate = endDate
    let rolledDaysLeft = daysLeft
    const termMonths = contract.renewalTermMonths ?? 12
    while (rolledDaysLeft < 0) {
      const next = rollForward(rolledEndDate, termMonths)
      if (next === rolledEndDate) break
      rolledEndDate = next
      rolledDaysLeft = daysToExpiry({ endDate: rolledEndDate }, today) ?? 0
    }
    if (rolledEndDate !== endDate) {
      endDate = rolledEndDate
      daysLeft = rolledDaysLeft
    }
  }

  const signedAndStarted =
    !!contract.signedDate && !!contract.startDate && contract.startDate <= today
  const isLifecycleStatus = ['active', 'expiring_soon', 'expired'].includes(status)
  if (!signedAndStarted && !isLifecycleStatus) return { status }

  if (daysLeft !== undefined && daysLeft < 0) return { status: 'expired', endDate }
  if (daysLeft !== undefined && daysLeft <= 90) return { status: 'expiring_soon', endDate }
  return { status: 'active', endDate }
}
