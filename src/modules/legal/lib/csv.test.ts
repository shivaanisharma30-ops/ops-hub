import { describe, expect, it } from 'vitest'
import type { Contract } from '@/modules/legal/data'
import { contractsToCsv } from '@/modules/legal/lib/csv'

describe('contract CSV export', () => {
  it('quotes fields and neutralizes spreadsheet formulas', () => {
    const contract = {
      id: 'contract-1',
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z',
      title: '=1+1',
      party: 'Acme, Inc.',
      contractType: 'msa',
      ownerId: 'u-muskan',
      status: 'active',
      endDate: '2026-01-01',
      value: 100,
      currency: 'GBP',
    } satisfies Contract

    const csv = contractsToCsv([contract], '2025-01-01')
    expect(csv).toContain(`"'=1+1"`)
    expect(csv).toContain('"Acme, Inc."')
    expect(csv.split('\r\n')).toHaveLength(2)
  })
})
