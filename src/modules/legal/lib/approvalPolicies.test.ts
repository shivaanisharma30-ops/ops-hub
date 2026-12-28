import { describe, expect, it } from 'vitest'
import type { Contract, ContractApprovalPolicy, LegalApproval } from '@/modules/legal/data'
import { isCurrentApprovalStep, matchPolicy } from '@/modules/legal/lib/approvalPolicies'

const contract: Contract = {
  id: 'contract-approval-test',
  title: 'Services agreement',
  party: 'Example Ltd',
  contractType: 'msa',
  ownerId: 'u-muskan',
  status: 'draft',
  value: 75000,
  currency: 'GBP',
  confidential: false,
  createdAt: '2026-12-20T00:00:00.000Z',
  updatedAt: '2026-12-20T00:00:00.000Z',
}

function policy(
  id: string,
  conditions: ContractApprovalPolicy['conditions'],
  approverIds: string[],
): ContractApprovalPolicy {
  return {
    id,
    name: id,
    conditions,
    approverIds,
    createdAt: '2026-12-20T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
  }
}

function approval(
  id: string,
  step: number,
  status: LegalApproval['status'],
): LegalApproval {
  return {
    id,
    contractId: contract.id,
    workflowId: 'workflow-1',
    approverId: step === 1 ? 'u-muskan' : 'u-coo',
    step,
    status,
    createdAt: '2026-12-20T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
  }
}

describe('matchPolicy', () => {
  it('matches all configured conditions and keeps approver sequence order', () => {
    const result = matchPolicy(contract, [
      policy('value-rule', { minValue: 50000, currency: 'GBP' }, ['u-muskan', 'u-coo']),
      policy('confidential-only', { confidential: true }, ['u-ceo']),
      policy('type-rule', { contractTypes: ['msa'] }, ['u-coo']),
    ])

    expect(result.policies.map((item) => item.id)).toEqual(['value-rule', 'type-rule'])
    expect(result.approverIds).toEqual(['u-muskan', 'u-coo'])
    expect(result.usedFallback).toBe(false)
  })

  it('uses the Legal fallback when no policy matches', () => {
    expect(matchPolicy(contract, [policy('nda-only', { contractTypes: ['nda'] }, ['u-ceo'])])).toEqual({
      policies: [],
      approverIds: ['u-muskan'],
      usedFallback: true,
    })
  })
})

describe('isCurrentApprovalStep', () => {
  it('unlocks only the earliest pending step in a workflow', () => {
    const first = approval('approval-1', 1, 'pending')
    const second = approval('approval-2', 2, 'pending')

    expect(isCurrentApprovalStep(first, [first, second])).toBe(true)
    expect(isCurrentApprovalStep(second, [first, second])).toBe(false)
    expect(isCurrentApprovalStep(second, [{ ...first, status: 'approved' }, second])).toBe(true)
  })

  it('does not make decided steps actionable', () => {
    const decided = approval('approval-1', 1, 'approved')
    expect(isCurrentApprovalStep(decided, [decided])).toBe(false)
  })
})
