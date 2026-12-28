
import type { Entity } from '@/core/types'
import { createCollection } from '@/core/store/createCollection'

export interface ContractApproval extends Entity {
  contractId: string
  approverId: string
  requestedById: string
  decidedById?: string
  status: 'pending' | 'approved' | 'rejected' | 'changes_requested'
  comments?: string
  decisionComments?: string
  decidedAt?: string
}

export const APPROVAL_STATUSES = {
  pending: 'Pending approval',
  approved: 'Approved',
  rejected: 'Rejected',
  changes_requested: 'Changes requested',
} as const

export const useContractApprovals =
  createCollection<ContractApproval>('legal.contractApprovals', [])
