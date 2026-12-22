import { describe, expect, it } from 'vitest'
import type { Contract } from '@/modules/legal/data'
import { contractReminderSpecs } from '@/modules/legal/lib/reminders'

const contract: Contract = {
  id: 'contract-1',
  title: 'Services agreement',
  party: 'Example Co',
  contractType: 'msa',
  ownerId: 'u-muskan',
  status: 'active',
  endDate: '2027-12-31',
  renewalDate: '2027-12-01',
  noticePeriodDays: 60,
  autoRenew: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

describe('contractReminderSpecs', () => {
  it('creates expiry, auto-renew notice, and separate renewal reminders', () => {
    const reminders = contractReminderSpecs(contract)

    expect(reminders).toHaveLength(3)
    expect(reminders[0]).toMatchObject({
      dueDate: '2027-12-31',
      intervals: [90, 60, 30, 7, 1],
      escalateToId: 'u-coo',
      link: '/legal/contracts/contract-1#expiry',
    })
    expect(reminders[1]).toMatchObject({
      dueDate: '2027-11-01',
      title: 'Notice deadline: Services agreement: auto-renews unless notice is given',
      priority: 'critical',
      link: '/legal/contracts/contract-1#notice',
    })
    expect(reminders[2]).toMatchObject({
      dueDate: '2027-12-01',
      link: '/legal/contracts/contract-1#renewal',
    })
  })

  it('marks terminal contract reminders done and omits unavailable dates', () => {
    const reminders = contractReminderSpecs({
      ...contract,
      status: 'renewed',
      endDate: undefined,
      renewalDate: undefined,
      noticePeriodDays: undefined,
    })

    expect(reminders).toEqual([])

    const terminal = contractReminderSpecs({ ...contract, status: 'archived' })
    expect(terminal.every((reminder) => reminder.status === 'done')).toBe(true)
  })

  it('omits a renewal decision when it matches the notice deadline', () => {
    const reminders = contractReminderSpecs({
      ...contract,
      renewalDate: '2027-11-01',
    })

    expect(reminders.map((reminder) => reminder.link)).not.toContain(
      '/legal/contracts/contract-1#renewal',
    )
  })
})
