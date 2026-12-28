import { describe, expect, it } from 'vitest'
import { daysToExpiry, daysToNotice, noticeDeadline, rollForward } from '@/modules/legal/lib/dates'

describe('contract date helpers', () => {
  it('returns undefined when the end date or notice period is missing', () => {
    expect(noticeDeadline({ noticePeriodDays: 30 })).toBeUndefined()
    expect(noticeDeadline({ endDate: '2025-01-31' })).toBeUndefined()
    expect(daysToExpiry({}, '2025-01-01')).toBeUndefined()
    expect(daysToNotice({ endDate: '2025-01-31' }, '2025-01-01')).toBeUndefined()
  })

  it('calculates notice dates even when the notice period exceeds the remaining term', () => {
    const contract = { endDate: '2025-01-31', noticePeriodDays: 60 }

    expect(noticeDeadline(contract)).toBe('2024-12-02')
    expect(daysToNotice(contract, '2025-01-01')).toBe(-30)
  })

  it('calculates calendar days to expiry without timezone drift', () => {
    expect(daysToExpiry({ endDate: '2024-02-29' }, '2024-02-28')).toBe(1)
  })

  it('rolls dates forward across month ends and leap years', () => {
    expect(rollForward('2025-01-31', 1)).toBe('2025-02-28')
    expect(rollForward('2024-01-31', 1)).toBe('2024-02-29')
    expect(rollForward('2024-02-29', 12)).toBe('2025-02-28')
  })
})
