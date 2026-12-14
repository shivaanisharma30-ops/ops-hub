import type { Entity, Priority, StatusOption } from '@/core/types'
import { createCollection, seedItem } from '@/core/store/createCollection'
import { daysFromToday } from '@/core/utils'

/* ---------- Task delegation (executive requests) ---------- */
export interface ExecTask extends Entity {
  title: string
  kind: 'task' | 'approval' | 'meeting'
  requestedBy: string // user id (CEO / COO)
  assigneeId: string
  status: 'not_started' | 'working' | 'stuck' | 'waiting' | 'done'
  priority: Priority
  dueDate?: string
  time?: string // for meetings, 'HH:mm'
  notes?: string
}

export const TASK_STATUS: StatusOption[] = [
  { value: 'not_started', label: 'Not started', tone: 'gray' },
  { value: 'working', label: 'Working on it', tone: 'orange' },
  { value: 'waiting', label: 'Waiting', tone: 'blue' },
  { value: 'stuck', label: 'Stuck', tone: 'red' },
  { value: 'done', label: 'Done', tone: 'green' },
]

const boardMeeting = seedItem<ExecTask>({
  title: 'Board meeting: Q1 plan',
  kind: 'meeting',
  requestedBy: 'u-ceo',
  assigneeId: 'u-shivani',
  status: 'not_started',
  priority: 'high',
  dueDate: daysFromToday(0),
  time: '10:00',
})

export const useExecTasks = createCollection<ExecTask>('executive.tasks', [
  boardMeeting,
  seedItem<ExecTask>({
    title: 'Client call: Acme Bank',
    kind: 'meeting',
    requestedBy: 'u-coo',
    assigneeId: 'u-shivani',
    status: 'not_started',
    priority: 'medium',
    dueDate: daysFromToday(0),
    time: '15:30',
  }),
  seedItem<ExecTask>({
    title: 'Approve vendor contract: cloud hosting',
    kind: 'approval',
    requestedBy: 'u-shivani',
    assigneeId: 'u-ceo',
    status: 'waiting',
    priority: 'high',
    dueDate: daysFromToday(1),
  }),
  seedItem<ExecTask>({
    title: 'Prepare investor update deck',
    kind: 'task',
    requestedBy: 'u-ceo',
    assigneeId: 'u-shivani',
    status: 'working',
    priority: 'critical',
    dueDate: daysFromToday(2),
  }),
  seedItem<ExecTask>({
    title: 'Book travel for London visit',
    kind: 'task',
    requestedBy: 'u-coo',
    assigneeId: 'u-shivani',
    status: 'not_started',
    priority: 'medium',
    dueDate: daysFromToday(5),
  }),
  seedItem<ExecTask>({
    title: 'Collect NDA signatures',
    kind: 'task',
    requestedBy: 'u-coo',
    assigneeId: 'u-muskan',
    status: 'stuck',
    priority: 'high',
    dueDate: daysFromToday(-1),
  }),
  seedItem<ExecTask>({
    title: 'Circulate Q4 board minutes',
    kind: 'task',
    requestedBy: 'u-ceo',
    assigneeId: 'u-shivani',
    status: 'done',
    priority: 'medium',
    dueDate: daysFromToday(-2),
  }),
])

/* ---------- Email follow-up tracker ---------- */
export interface FollowUp extends Entity {
  subject: string
  contact: string
  direction: 'we_reply' | 'awaiting_them'
  ownerId: string
  dueDate: string
  status: 'open' | 'chased' | 'closed'
}

export const FOLLOWUP_STATUS: StatusOption[] = [
  { value: 'open', label: 'Open', tone: 'orange' },
  { value: 'chased', label: 'Chased', tone: 'blue' },
  { value: 'closed', label: 'Closed', tone: 'green' },
]

export const useFollowUps = createCollection<FollowUp>('executive.followups', [
  seedItem<FollowUp>({
    subject: 'Re: Partnership proposal',
    contact: 'Head of AI, Acme Bank',
    direction: 'we_reply',
    ownerId: 'u-shivani',
    dueDate: daysFromToday(0),
    status: 'open',
  }),
  seedItem<FollowUp>({
    subject: 'Signed SOW',
    contact: 'Procurement, Beta Insurance',
    direction: 'awaiting_them',
    ownerId: 'u-shivani',
    dueDate: daysFromToday(-2),
    status: 'chased',
  }),
  seedItem<FollowUp>({
    subject: 'Speaker invite: AI Summit',
    contact: 'Events team',
    direction: 'we_reply',
    ownerId: 'u-shivani',
    dueDate: daysFromToday(3),
    status: 'open',
  }),
])

/* ---------- Executive information vault ---------- */
export type VaultItemType = 'document' | 'contact' | 'note'

export interface VaultItem extends Entity {
  title: string
  type: VaultItemType
  content: string
  url?: string
  tags: string[]
  ownerId: string
}

export const useVaultItems = createCollection<VaultItem>('executive.vault', [
  seedItem<VaultItem>({
    title: 'Certificate of Incorporation & Articles',
    type: 'document',
    content: 'Derisk360 Ltd UK Companies House registration #13948210. Required for bank & enterprise onboarding.',
    url: 'https://sharepoint.derisk360.com/legal/incorporation-pack',
    tags: ['legal', 'corporate', 'onboarding'],
    ownerId: 'u-shivani',
  }),
  seedItem<VaultItem>({
    title: 'Board & Investor Reporting Folder',
    type: 'document',
    content: 'Monthly KPI decks, Q4/Q1 board packs, and signed board resolutions.',
    url: 'https://sharepoint.derisk360.com/exec/board-packs',
    tags: ['board', 'investors'],
    ownerId: 'u-ceo',
  }),
  seedItem<VaultItem>({
    title: 'External Corporate Counsel — Eleanor Vance',
    type: 'contact',
    content: 'Partner at Vance & Co LLP. Email: e.vance@vancelegal.co.uk | Tel: +44 20 7946 0812',
    tags: ['legal', 'counsel', 'contracts'],
    ownerId: 'u-muskan',
  }),
  seedItem<VaultItem>({
    title: 'Executive Travel & Visa Preferences',
    type: 'note',
    content: 'CEO prefers Heathrow T5 morning departures; aisle seats. Keep CoS & Schengen visa scans ready before booking.',
    tags: ['travel', 'ceo', 'ops'],
    ownerId: 'u-shivani',
  }),
])

/* ---------- Meeting preparation assistant ---------- */
export interface MeetingPrep extends Entity {
  meetingId: string
  agenda: string
  attendees: string[]
  linkedDocs: string[]
}

export const useMeetingPreps = createCollection<MeetingPrep>('executive.meeting_prep', [
  seedItem<MeetingPrep>({
    meetingId: boardMeeting.id,
    agenda:
      '1. Q4 financial close & cash runway review\n2. Q1 hiring plan & recruitment targets\n3. Acme Bank enterprise rollout & SLA sign-off',
    attendees: ['CEO', 'COO', 'Shivani', 'Kritika'],
    linkedDocs: [
      'Q1 Board Pack — https://sharepoint.derisk360.com/exec/board-packs',
      'Q4 Financial Summary (Finance)',
    ],
  }),
])

