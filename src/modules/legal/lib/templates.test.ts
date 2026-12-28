import { describe, expect, it } from 'vitest'
import { fillTemplate } from '@/modules/legal/lib/templates'

describe('fillTemplate', () => {
  it('fills known placeholders and preserves unknown ones', () => {
    expect(
      fillTemplate('Agreement for {{ party }} on {{start_date}}: {{missing}}', {
        party: 'Example Ltd',
        start_date: '2027-01-01',
      }),
    ).toBe('Agreement for Example Ltd on 2027-01-01: {{missing}}')
  })

  it('allows empty values without interpreting replacement text', () => {
    expect(fillTemplate('{{value}}', { value: '$1' })).toBe('$1')
    expect(fillTemplate('{{value}}', { value: '' })).toBe('')
  })
})
