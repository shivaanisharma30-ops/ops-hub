import type { Entity, Priority, StatusOption } from '@/core/types'
import { createCollection, seedItem } from '@/core/store/createCollection'
import { daysFromToday } from '@/core/utils'

/*
 * Recruitment data. Owner: Soundarya
 * Add your other collections here (candidates, clients, submissions,
 * interviews, offers) following the same pattern as Requirement.
 */

export interface Requirement extends Entity {
  title: string // role, e.g. "Senior Data Engineer"
  client: string
  recruiterId: string
  openings: number
  stage: 'open' | 'sourcing' | 'interviewing' | 'offer' | 'closed' | 'on_hold'
  priority: Priority
  targetDate: string
}

export const REQUIREMENT_STAGES: StatusOption[] = [
  { value: 'open', label: 'Open', tone: 'gray' },
  { value: 'sourcing', label: 'Sourcing', tone: 'orange' },
  { value: 'interviewing', label: 'Interviewing', tone: 'blue' },
  { value: 'offer', label: 'Offer stage', tone: 'purple' },
  { value: 'closed', label: 'Closed', tone: 'green' },
  { value: 'on_hold', label: 'On hold', tone: 'red' },
]

export const useRequirements = createCollection<Requirement>('recruitment.requirements', [
  seedItem<Requirement>({
    title: 'Senior Data Engineer',
    client: 'Acme Bank',
    recruiterId: 'u-jagdish',
    openings: 2,
    stage: 'interviewing',
    priority: 'high',
    targetDate: daysFromToday(21),
  }),
  seedItem<Requirement>({
    title: 'ML Engineer (GenAI)',
    client: 'Beta Insurance',
    recruiterId: 'u-soundarya',
    openings: 1,
    stage: 'sourcing',
    priority: 'critical',
    targetDate: daysFromToday(14),
  }),
  seedItem<Requirement>({
    title: 'Business Analyst',
    client: 'Gamma Capital',
    recruiterId: 'u-jagdish',
    openings: 3,
    stage: 'open',
    priority: 'medium',
    targetDate: daysFromToday(40),
  }),
])
