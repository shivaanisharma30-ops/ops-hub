import { describe, expect, it } from 'vitest'
import { allInternalSignatoriesSigned, validateInternalSignatories } from './signatures'

describe('internal signature signatories', () => {
  it('rejects an empty signer list', () => {
    expect(validateInternalSignatories([])).toBe('Select at least one registered employee.')
  })

  it('rejects duplicate and repeated signing orders', () => {
    expect(validateInternalSignatories([
      { employeeId: 'u-muskan', name: 'Muskan', email: 'muskan@derisk360.com', order: 1 },
      { employeeId: 'u-muskan', name: 'Muskan', email: 'muskan@derisk360.com', order: 1 },
    ])).toBe('A registered employee can only be selected once.')
  })

  it('only reports completion when every signatory is internal and signed', () => {
    expect(allInternalSignatoriesSigned([
      { internal: true, status: 'signed' },
      { internal: true, status: 'signed' },
    ])).toBe(true)
    expect(allInternalSignatoriesSigned([
      { internal: true, status: 'signed' },
      { internal: false, status: 'signed' },
    ])).toBe(false)
  })
})
