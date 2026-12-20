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

export interface Policy extends Entity {
  title: string
  category: 'employment' | 'data_protection' | 'security' | 'conduct' | 'finance' | 'health_safety' | 'other'
  ownerId: string
  status: 'draft' | 'review' | 'approved' | 'active' | 'revision' | 'archived'
  effectiveDate?: string
  reviewDate?: string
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

export const POLICY_STATUS: StatusOption[] = [
  { value: 'draft', label: 'Draft', tone: 'gray' },
  { value: 'review', label: 'In review', tone: 'purple' },
  { value: 'approved', label: 'Approved', tone: 'blue' },
  { value: 'active', label: 'Active', tone: 'green' },
  { value: 'revision', label: 'Revision due', tone: 'orange' },
  { value: 'archived', label: 'Archived', tone: 'gray' },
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

export const usePolicies = createCollection<Policy>('legal.policies', [
  seedItem<Policy>({
    title: 'Data Protection and Privacy Policy',
    category: 'data_protection',
    ownerId: 'u-muskan',
    status: 'active',
    effectiveDate: daysFromToday(-300),
    reviewDate: daysFromToday(65),
  }),
  seedItem<Policy>({
    title: 'Acceptable Use Policy',
    category: 'security',
    ownerId: 'u-shivani',
    status: 'review',
    effectiveDate: daysFromToday(-30),
    reviewDate: daysFromToday(30),
  }),
  seedItem<Policy>({
    title: 'Employee Code of Conduct',
    category: 'conduct',
    ownerId: 'u-muskan',
    status: 'approved',
    effectiveDate: daysFromToday(14),
    reviewDate: daysFromToday(379),
  }),
])
