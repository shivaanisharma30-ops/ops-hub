import { describe, expect, it } from 'vitest'
import { canViewLegalContract } from './access'

const request = { contractId: 'contract-1', requesterId: 'requester' }

describe('canViewLegalContract', () => {
  it('allows the owner and the requester to view a non-confidential contract', () => {
    const contract = { id: 'contract-1', ownerId: 'owner', confidential: false }

    expect(canViewLegalContract(contract, 'owner', [], false)).toBe(true)
    expect(canViewLegalContract(contract, 'requester', [request], false)).toBe(true)
    expect(canViewLegalContract(contract, 'other', [], false)).toBe(false)
  })

  it('keeps confidential contracts hidden from requesters without owner or Legal access', () => {
    const contract = { id: 'contract-1', ownerId: 'owner', confidential: true }

    expect(canViewLegalContract(contract, 'requester', [request], false)).toBe(false)
    expect(canViewLegalContract(contract, 'owner', [], false)).toBe(true)
    expect(canViewLegalContract(contract, 'legal-user', [], true)).toBe(true)
  })
})
