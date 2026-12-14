import type { Entity, StatusOption } from '@/core/types'
import { createCollection, seedItem } from '@/core/store/createCollection'
import { daysFromToday } from '@/core/utils'

/*
 * Finance data. Owner: Kritika
 * Add cash-flow entries, daily updates, bank balances etc. here.
 */

export interface Invoice extends Entity {
  number: string
  client: string
  amount: number
  currency: 'GBP' | 'INR' | 'USD'
  issueDate: string
  dueDate: string
  status: 'draft' | 'sent' | 'part_paid' | 'paid' | 'overdue'
  ownerId: string
}

export const INVOICE_STATUS: StatusOption[] = [
  { value: 'draft', label: 'Draft', tone: 'gray' },
  { value: 'sent', label: 'Sent', tone: 'blue' },
  { value: 'part_paid', label: 'Part paid', tone: 'orange' },
  { value: 'paid', label: 'Paid', tone: 'green' },
  { value: 'overdue', label: 'Overdue', tone: 'red' },
]

export const useInvoices = createCollection<Invoice>('finance.invoices', [
  seedItem<Invoice>({
    number: 'INV-1041',
    client: 'Acme Bank',
    amount: 42000,
    currency: 'GBP',
    issueDate: daysFromToday(-40),
    dueDate: daysFromToday(-10),
    status: 'overdue',
    ownerId: 'u-kritika',
  }),
  seedItem<Invoice>({
    number: 'INV-1042',
    client: 'Beta Insurance',
    amount: 18500,
    currency: 'GBP',
    issueDate: daysFromToday(-20),
    dueDate: daysFromToday(10),
    status: 'sent',
    ownerId: 'u-jinal',
  }),
  seedItem<Invoice>({
    number: 'INV-1043',
    client: 'Gamma Capital',
    amount: 26000,
    currency: 'GBP',
    issueDate: daysFromToday(-5),
    dueDate: daysFromToday(25),
    status: 'sent',
    ownerId: 'u-kritika',
  }),
  seedItem<Invoice>({
    number: 'INV-1038',
    client: 'Delta Re',
    amount: 9800,
    currency: 'GBP',
    issueDate: daysFromToday(-60),
    dueDate: daysFromToday(-30),
    status: 'paid',
    ownerId: 'u-jinal',
  }),
])
