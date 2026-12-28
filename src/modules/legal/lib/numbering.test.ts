import { describe, expect, it } from 'vitest'
import { nextContractNumber } from '@/modules/legal/lib/numbering'

describe('contract numbering', () => {
  it('uses the next sequence for the selected year', () => {
    expect(
      nextContractNumber(
        [
          { contractNumber: 'LEG-2025-0009' },
          { contractNumber: 'LEG-2026-0002' },
          { contractNumber: 'LEG-2026-0010' },
          { contractNumber: 'LEG-2026-invalid' },
        ],
        2026,
      ),
    ).toBe('LEG-2026-0011')
  })

  it('starts at one when there is no number for the selected year', () => {
    expect(nextContractNumber([{ contractNumber: 'LEG-2025-0009' }], 2026)).toBe('LEG-2026-0001')
  })
})
