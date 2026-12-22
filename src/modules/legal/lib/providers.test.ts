import { describe, expect, it } from 'vitest'
import { regexMetadataExtractor } from '@/modules/legal/lib/providers'

describe('regexMetadataExtractor', () => {
  it('suggests contract dates, notice period, and governing law from text', () => {
    expect(
      regexMetadataExtractor.extract(
        'Effective date: 2027-01-15. Expires on 2028-01-14. Renewal date: 2028-01-01. Notice period is 3 months. This agreement is governed by the laws of England and Wales.',
      ),
    ).toEqual({
      startDate: '2027-01-15',
      endDate: '2028-01-14',
      renewalDate: '2028-01-01',
      noticePeriodDays: 90,
      governingLaw: 'England and Wales',
    })
  })

  it('converts UK numeric dates and leaves absent or invalid suggestions unset', () => {
    expect(
      regexMetadataExtractor.extract('Commencement date: 15/01/2027. Notice period: 10 weeks.'),
    ).toMatchObject({
      startDate: '2027-01-15',
      noticePeriodDays: 70,
    })
    expect(regexMetadataExtractor.extract('Effective date: 2027-02-30.')).toMatchObject({
      startDate: undefined,
      endDate: undefined,
      renewalDate: undefined,
      noticePeriodDays: undefined,
      governingLaw: undefined,
    })
  })
})
