import { describe, expect, it } from 'vitest'
import { diffLines } from '@/modules/legal/lib/diff'

describe('contract version diff', () => {
  it('marks unchanged, removed, and added lines', () => {
    expect(diffLines('First\nOld line', 'First\nNew line')).toEqual([
      { kind: 'same', text: 'First' },
      { kind: 'removed', text: 'Old line' },
      { kind: 'added', text: 'New line' },
    ])
  })
})
