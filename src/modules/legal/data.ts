import type { Entity, StatusOption } from '@/core/types'
import { createCollection, seedItem } from '@/core/store/createCollection'
import { daysFromToday } from '@/core/utils'

export interface Contract extends Entity {
  title: string
  party: string
  contractType: 'customer' | 'vendor' | 'employment' | 'nda' | 'partnership' | 'other'
  ownerId: string
  status: 'draft' | 'review' | 'signature' | 'active' | 'renewal' | 'expired' | 'terminated'
  startDate?: string
  endDate?: string
  renewalDate?: string
  documentUrl?: string
  notes?: string
}

export const CONTRACT_STATUS: StatusOption[] = [
  { value: 'draft', label: 'Draft', tone: 'gray' },
  { value: 'review', label: 'Legal review', tone: 'purple' },
  { value: 'signature', label: 'Signature', tone: 'blue' },
  { value: 'active', label: 'Active', tone: 'green' },
  { value: 'renewal', label: 'Renewal due', tone: 'orange' },
  { value: 'expired', label: 'Expired', tone: 'red' },
  { value: 'terminated', label: 'Terminated', tone: 'gray' },
]

export const useContracts = createCollection<Contract>('legal.contracts', [
  seedItem<Contract>({
    title: 'Master Services Agreement',
    party: 'Acme Bank',
    contractType: 'customer',
    ownerId: 'u-muskan',
    status: 'active',
    startDate: daysFromToday(-180),
    endDate: daysFromToday(185),
    renewalDate: daysFromToday(155),
  }),
  seedItem<Contract>({
    title: 'Cloud Hosting Agreement',
    party: 'Northstar Cloud',
    contractType: 'vendor',
    ownerId: 'u-shivani',
    status: 'review',
    endDate: daysFromToday(30),
  }),
  seedItem<Contract>({
    title: 'Mutual NDA',
    party: 'Beta Insurance',
    contractType: 'nda',
    ownerId: 'u-muskan',
    status: 'signature',
    startDate: daysFromToday(-2),
    endDate: daysFromToday(363),
  }),
])
