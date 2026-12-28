import { describe, expect, it } from 'vitest'
import type { Contract } from '@/modules/legal/data'
import {
  autoStatus,
  canTransition,
  mapLegacyStatus,
  nextActions,
} from '@/modules/legal/lib/lifecycle'

type LifecycleContract = Pick<
  Contract,
  'status' | 'startDate' | 'endDate' | 'signedDate' | 'autoRenew' | 'renewalTermMonths'
>

function contract(overrides: Partial<LifecycleContract> = {}): LifecycleContract {
  return {
    status: 'active',
    startDate: '2024-01-01',
    endDate: '2026-01-01',
    signedDate: '2024-01-01',
    autoRenew: false,
    renewalTermMonths: 12,
    ...overrides,
  }
}

describe('contract lifecycle helpers', () => {
  it('maps legacy statuses and safely defaults unknown values', () => {
    expect(mapLegacyStatus('review')).toBe('legal_review')
    expect(mapLegacyStatus('signature')).toBe('out_for_signature')
    expect(mapLegacyStatus('renewal')).toBe('expiring_soon')
    expect(mapLegacyStatus('unknown')).toBe('draft')
  })

  it('allows only valid transitions for the role', () => {
    expect(canTransition('draft', 'legal_review', 'legal')).toBe(true)
    expect(canTransition('pending_approval', 'approved', 'management')).toBe(true)
    expect(canTransition('pending_approval', 'approved', 'ops')).toBe(false)
    expect(canTransition('draft', 'approved', 'admin')).toBe(false)
  })

  it('returns role-appropriate next actions', () => {
    expect(nextActions({ status: 'pending_approval' }, 'finance').map((action) => action.status))
      .toEqual(['approved', 'rejected', 'draft'].filter((status) => status !== 'draft'))
    expect(nextActions({ status: 'pending_approval' }, 'ops')).toEqual([])
  })

  it('updates signed contracts based on start and end dates', () => {
    expect(autoStatus(contract({ status: 'out_for_signature' }), '2025-01-01').status).toBe('active')
    expect(
      autoStatus(
        contract({ status: 'out_for_signature', startDate: '2025-02-01' }),
        '2025-01-01',
      ).status,
    ).toBe('out_for_signature')
    expect(autoStatus(contract({ endDate: '2025-01-02' }), '2025-01-01').status).toBe('expiring_soon')
    expect(autoStatus(contract({ endDate: '2024-12-31' }), '2025-01-01').status).toBe('expired')
  })

  it('rolls an expired auto-renewing contract into its next term', () => {
    const result = autoStatus(
      contract({
        endDate: '2024-01-31',
        autoRenew: true,
        renewalTermMonths: 12,
      }),
      '2025-01-01',
    )

    expect(result).toEqual({ status: 'expiring_soon', endDate: '2025-01-31' })
  })

  it('does not alter terminal statuses', () => {
    const archived = autoStatus(contract({ status: 'archived', endDate: '2020-01-01' }), '2025-01-01')
    expect(archived.status).toBe('archived')
  })
})
