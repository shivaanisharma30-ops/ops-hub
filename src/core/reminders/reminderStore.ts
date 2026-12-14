import type { Entity, Priority, Tone } from '@/core/types'
import { createCollection, seedItem } from '@/core/store/createCollection'
import { daysFromToday, daysUntil } from '@/core/utils'

/**
 * CENTRAL REMINDERS — shared by every module.
 *
 * Any module can create a reminder that then shows on the central Reminders
 * dashboard, the notification bell and the Home page:
 *
 *   import { useReminders } from '@/core/reminders/reminderStore'
 *   useReminders.getState().add({
 *     title: 'Invoice INV-104 due', category: 'payments', dueDate: '2027-01-15',
 *     intervals: [7, 3, 1], ownerId: 'u-kritika', module: 'finance',
 *     status: 'open', priority: 'high',
 *   })
 */
export interface Reminder extends Entity {
  title: string
  category: string // id from categories.ts
  dueDate: string // yyyy-MM-dd
  intervals: number[] // days before dueDate to alert
  ownerId: string // responsible person
  escalateToId?: string // who gets told if it goes overdue
  module: string // which module created it ('reminders', 'finance' ...)
  status: 'open' | 'done'
  priority: Priority
  notes?: string
  /** Optional link back to the source record, e.g. '/finance/invoices' */
  link?: string
}

export type ReminderState = 'done' | 'overdue' | 'due_today' | 'alerting' | 'upcoming'

export const REMINDER_STATE_META: Record<ReminderState, { label: string; tone: Tone }> = {
  overdue: { label: 'Overdue', tone: 'red' },
  due_today: { label: 'Due today', tone: 'orange' },
  alerting: { label: 'Alert active', tone: 'purple' },
  upcoming: { label: 'Upcoming', tone: 'blue' },
  done: { label: 'Done', tone: 'green' },
}

/** Work out where a reminder stands today. */
export function reminderState(r: Reminder): ReminderState {
  if (r.status === 'done') return 'done'
  const d = daysUntil(r.dueDate)
  if (d < 0) return 'overdue'
  if (d === 0) return 'due_today'
  if (r.intervals.some((i) => d <= i)) return 'alerting'
  return 'upcoming'
}

/** The next alert date still ahead, in days-before-due (undefined if none). */
export function nextInterval(r: Reminder): number | undefined {
  const d = daysUntil(r.dueDate)
  return [...r.intervals].sort((a, b) => b - a).find((i) => i < d)
}

/** Reminders that should currently notify someone (bell + Home). */
export const isActive = (r: Reminder) =>
  ['overdue', 'due_today', 'alerting'].includes(reminderState(r))

const seed: Reminder[] = [
  seedItem<Reminder>({
    title: 'Client MSA renewal: Acme Bank',
    category: 'contracts',
    dueDate: daysFromToday(25),
    intervals: [90, 30, 2],
    ownerId: 'u-muskan',
    escalateToId: 'u-coo',
    module: 'reminders',
    status: 'open',
    priority: 'high',
  }),
  seedItem<Reminder>({
    title: 'CoS expiry: Sponsored employee',
    category: 'visa',
    dueDate: daysFromToday(80),
    intervals: [180, 90, 30, 15, 2],
    ownerId: 'u-shivani',
    escalateToId: 'u-ceo',
    module: 'reminders',
    status: 'open',
    priority: 'critical',
  }),
  seedItem<Reminder>({
    title: 'Confirmation statement (Companies House)',
    category: 'companies_house',
    dueDate: daysFromToday(-3),
    intervals: [90, 60, 30, 7],
    ownerId: 'u-shivani',
    escalateToId: 'u-coo',
    module: 'reminders',
    status: 'open',
    priority: 'critical',
  }),
  seedItem<Reminder>({
    title: 'Professional indemnity insurance renewal',
    category: 'insurance',
    dueDate: daysFromToday(150),
    intervals: [180, 90, 30],
    ownerId: 'u-kritika',
    module: 'reminders',
    status: 'open',
    priority: 'medium',
  }),
  seedItem<Reminder>({
    title: 'ISO 27001 surveillance audit',
    category: 'compliance',
    dueDate: daysFromToday(200),
    intervals: [90, 60, 30],
    ownerId: 'u-shivani',
    module: 'reminders',
    status: 'open',
    priority: 'medium',
  }),
  seedItem<Reminder>({
    title: 'Trademark renewal: OpenMap (UK)',
    category: 'trademark',
    dueDate: daysFromToday(0),
    intervals: [360, 180, 90, 30],
    ownerId: 'u-muskan',
    module: 'reminders',
    status: 'open',
    priority: 'high',
  }),
  seedItem<Reminder>({
    title: 'Cloud subscription annual renewal',
    category: 'subscriptions',
    dueDate: daysFromToday(6),
    intervals: [90, 30, 7],
    ownerId: 'u-jinal',
    module: 'reminders',
    status: 'open',
    priority: 'low',
  }),
]

export const useReminders = createCollection<Reminder>('reminders.items', seed)
