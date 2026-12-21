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
  clientId: string
  recruiterId: string
  openings: number
  stage: 'open' | 'sourcing' | 'interviewing' | 'offer' | 'closed' | 'on_hold'
  priority: Priority
  targetDate: string
}

export interface Client extends Entity {
  companyName: string
  industry: string
  location: string
  website: string
  contactName: string
  contactRole: string
  contactEmail: string
  contactPhone: string
  status: 'prospect' | 'active' | 'inactive'
  accountOwnerId: string
  feePercentage: number
  paymentTerms: string
  notes: string
}

export const CLIENT_STATUSES: StatusOption[] = [
  { value: 'prospect', label: 'Prospect', tone: 'gray' },
  { value: 'active', label: 'Active', tone: 'green' },
  { value: 'inactive', label: 'Inactive', tone: 'red' },
]

export interface Candidate extends Entity {
  name: string
  role: string
  recruiterId: string
  stage: 'screening' | 'submitted' | 'interview' | 'offer' | 'hired' | 'placed' | 'rejected'
  interviewDate: string
  cvFileName: string
  cvFileSize?: number
  cvFileType?: string
  cvUploadedAt?: string
  cvFileId?: string
  currentCtc: number
  expectedCtc: number
}

export interface Submission extends Entity {
  candidateId: string
  requirementId: string
  clientId: string
  recruiterId: string
  submittedOn: string
  status: 'submitted' | 'client_review' | 'shortlisted' | 'rejected' | 'on_hold' | 'interview_scheduled'
  clientFeedback: string
  rejectionReason: string
}

export interface Interview extends Entity {
  submissionId: string
  round: number
  roundType: 'hr' | 'technical' | 'managerial' | 'client_final'
  mode: 'video' | 'phone' | 'in_person'
  scheduledAt: string
  interviewers: string[]
  status: 'scheduled' | 'completed' | 'cancelled' | 'rescheduled' | 'no_show'
  outcome: 'pending' | 'passed' | 'failed'
  feedback: string
  recruiterId: string
}

export interface Offer extends Entity {
  submissionId: string
  candidateId: string
  requirementId: string
  clientId: string
  recruiterId: string
  offerDate: string
  offeredCtc: number
  offerLetterFileId?: string
  offerLetterFileName?: string
  offerLetterFileSize?: number
  offerLetterUploadedAt?: string
  ndaFileId?: string
  ndaFileName?: string
  ndaFileSize?: number
  ndaUploadedAt?: string
  status: 'offer_made' | 'negotiating' | 'accepted' | 'declined' | 'joined' | 'no_show' | 'dropped'
  expectedJoiningDate: string
  actualJoiningDate: string
  notes: string
}

export type CandidateSnapshot = Omit<Candidate, 'id' | 'createdAt' | 'updatedAt'>

export interface CandidateVersion extends Entity {
  candidateId: string
  versionNumber: number
  changedAt: string
  changedById: string
  changeType: 'created' | 'edited' | 'cv_replaced'
  changedFields: string[]
  cvFileName: string
  snapshot: CandidateSnapshot
}

export const snapshotCandidate = (candidate: Candidate): CandidateSnapshot => ({
  name: candidate.name,
  role: candidate.role,
  recruiterId: candidate.recruiterId,
  stage: candidate.stage,
  interviewDate: candidate.interviewDate,
  cvFileName: candidate.cvFileName,
  cvFileSize: candidate.cvFileSize,
  cvFileType: candidate.cvFileType,
  cvUploadedAt: candidate.cvUploadedAt,
  cvFileId: candidate.cvFileId,
  currentCtc: candidate.currentCtc,
  expectedCtc: candidate.expectedCtc,
})

export const REQUIREMENT_STAGES: StatusOption[] = [
  { value: 'open', label: 'Open', tone: 'gray' },
  { value: 'sourcing', label: 'Sourcing', tone: 'orange' },
  { value: 'interviewing', label: 'Interviewing', tone: 'blue' },
  { value: 'offer', label: 'Offer stage', tone: 'purple' },
  { value: 'closed', label: 'Closed', tone: 'green' },
  { value: 'on_hold', label: 'On hold', tone: 'red' },
]

export const CANDIDATE_STAGES: StatusOption[] = [
  { value: 'screening', label: 'Screening', tone: 'gray' },
  { value: 'submitted', label: 'Submitted', tone: 'blue' },
  { value: 'interview', label: 'Interview', tone: 'orange' },
  { value: 'offer', label: 'Offer', tone: 'purple' },
  { value: 'hired', label: 'Hired', tone: 'green' },
  { value: 'placed', label: 'Placed', tone: 'green' },
  { value: 'rejected', label: 'Rejected', tone: 'red' },
]

export const SUBMISSION_STATUSES: StatusOption[] = [
  { value: 'submitted', label: 'Submitted', tone: 'blue' },
  { value: 'client_review', label: 'Client review', tone: 'orange' },
  { value: 'shortlisted', label: 'Shortlisted', tone: 'purple' },
  { value: 'rejected', label: 'Rejected', tone: 'red' },
  { value: 'on_hold', label: 'On hold', tone: 'gray' },
  { value: 'interview_scheduled', label: 'Interview scheduled', tone: 'teal' },
]

export const INTERVIEW_STATUSES: StatusOption[] = [
  { value: 'scheduled', label: 'Scheduled', tone: 'blue' },
  { value: 'completed', label: 'Completed', tone: 'green' },
  { value: 'cancelled', label: 'Cancelled', tone: 'gray' },
  { value: 'rescheduled', label: 'Rescheduled', tone: 'orange' },
  { value: 'no_show', label: 'No show', tone: 'red' },
]

export const INTERVIEW_ROUND_TYPES: StatusOption[] = [
  { value: 'hr', label: 'HR', tone: 'blue' },
  { value: 'technical', label: 'Technical', tone: 'purple' },
  { value: 'managerial', label: 'Managerial', tone: 'orange' },
  { value: 'client_final', label: 'Client final', tone: 'teal' },
]

export const OFFER_STATUSES: StatusOption[] = [
  { value: 'offer_made', label: 'Offer made', tone: 'blue' },
  { value: 'negotiating', label: 'Negotiating', tone: 'orange' },
  { value: 'accepted', label: 'Accepted', tone: 'green' },
  { value: 'declined', label: 'Declined', tone: 'red' },
  { value: 'joined', label: 'Joined', tone: 'green' },
  { value: 'no_show', label: 'No show', tone: 'gray' },
  { value: 'dropped', label: 'Dropped', tone: 'red' },
]

const clientSeeds = [
  seedItem<Client>({
    companyName: 'Acme Bank',
    industry: 'Banking',
    location: 'Mumbai, India',
    website: 'https://www.acmebank.example',
    contactName: 'Priya Nair',
    contactRole: 'Talent Acquisition Lead',
    contactEmail: 'priya.nair@acmebank.example',
    contactPhone: '+91 98765 10001',
    status: 'active',
    accountOwnerId: 'u-jagdish',
    feePercentage: 18,
    paymentTerms: '30 days from invoice',
    notes: 'Strategic account; quarterly hiring plan.',
  }),
  seedItem<Client>({
    companyName: 'Beta Insurance',
    industry: 'Insurance',
    location: 'Pune, India',
    website: 'https://www.betainsurance.example',
    contactName: 'Rohan Iyer',
    contactRole: 'Head of Talent',
    contactEmail: 'rohan.iyer@betains.example',
    contactPhone: '+91 98765 10002',
    status: 'active',
    accountOwnerId: 'u-soundarya',
    feePercentage: 16,
    paymentTerms: '45 days from invoice',
    notes: 'Focus on engineering and analytics roles.',
  }),
  seedItem<Client>({
    companyName: 'Gamma Capital',
    industry: 'Financial Services',
    location: 'Bengaluru, India',
    website: 'https://www.gammacapital.example',
    contactName: 'Anita Desai',
    contactRole: 'VP People',
    contactEmail: 'anita.desai@gammacapital.example',
    contactPhone: '+91 98765 10003',
    status: 'active',
    accountOwnerId: 'u-jagdish',
    feePercentage: 20,
    paymentTerms: '30 days from invoice',
    notes: 'Prefers specialist product and data hires.',
  }),
  seedItem<Client>({
    companyName: 'Delta Health Systems',
    industry: 'Healthcare',
    location: 'Hyderabad, India',
    website: 'https://www.deltahealth.example',
    contactName: 'Meera Joshi',
    contactRole: 'Director HR',
    contactEmail: 'meera.joshi@deltahealth.example',
    contactPhone: '+91 98765 10004',
    status: 'prospect',
    accountOwnerId: 'u-soundarya',
    feePercentage: 15,
    paymentTerms: 'Net 30',
    notes: 'Prospect account for digital transformation hiring.',
  }),
  seedItem<Client>({
    companyName: 'Epsilon Retail Group',
    industry: 'Retail',
    location: 'Delhi, India',
    website: 'https://www.epsilonretail.example',
    contactName: 'Kabir Singh',
    contactRole: 'Talent Partner',
    contactEmail: 'kabir.singh@epsilonretail.example',
    contactPhone: '+91 98765 10005',
    status: 'inactive',
    accountOwnerId: 'u-jagdish',
    feePercentage: 14,
    paymentTerms: 'Net 45',
    notes: 'Paused hiring; revisit next quarter.',
  }),
]

export const useClients = createCollection<Client>('recruitment.clients', clientSeeds)

const requirementSeeds = [
  seedItem<Requirement>({
    title: 'Senior Data Engineer',
    client: 'Acme Bank',
    clientId: clientSeeds[0].id,
    recruiterId: 'u-jagdish',
    openings: 2,
    stage: 'interviewing',
    priority: 'high',
    targetDate: daysFromToday(21),
  }),
  seedItem<Requirement>({
    title: 'ML Engineer (GenAI)',
    client: 'Beta Insurance',
    clientId: clientSeeds[1].id,
    recruiterId: 'u-soundarya',
    openings: 1,
    stage: 'sourcing',
    priority: 'critical',
    targetDate: daysFromToday(14),
  }),
  seedItem<Requirement>({
    title: 'Business Analyst',
    client: 'Gamma Capital',
    clientId: clientSeeds[2].id,
    recruiterId: 'u-jagdish',
    openings: 3,
    stage: 'open',
    priority: 'medium',
    targetDate: daysFromToday(40),
  }),
]

export const useRequirements = createCollection<Requirement>('recruitment.requirements', requirementSeeds)

const candidateSeeds = [
  seedItem<Candidate>({
    name: 'Maya Shah',
    role: 'Senior Backend Engineer',
    recruiterId: 'u-soundarya',
    stage: 'screening',
    interviewDate: daysFromToday(5),
    cvFileName: 'Maya Shah CV.pdf',
    currentCtc: 18,
    expectedCtc: 24,
  }),
  seedItem<Candidate>({
    name: 'Arjun Mehta',
    role: 'Product Designer',
    recruiterId: 'u-jagdish',
    stage: 'interview',
    interviewDate: daysFromToday(2),
    cvFileName: 'Arjun Mehta CV.pdf',
    currentCtc: 14,
    expectedCtc: 20,
  }),
  seedItem<Candidate>({
    name: 'Neha Kapoor',
    role: 'Data Analyst',
    recruiterId: 'u-soundarya',
    stage: 'offer',
    interviewDate: daysFromToday(10),
    cvFileName: 'Neha Kapoor CV.pdf',
    currentCtc: 12,
    expectedCtc: 16,
  }),
]

export const useCandidates = createCollection<Candidate>('recruitment.candidates', candidateSeeds)

export const useSubmissions = createCollection<Submission>('recruitment.submissions', [
  seedItem<Submission>({
    candidateId: candidateSeeds[0].id,
    requirementId: requirementSeeds[0].id,
    clientId: requirementSeeds[0].clientId,
    recruiterId: 'u-soundarya',
    submittedOn: daysFromToday(-12),
    status: 'interview_scheduled',
    clientFeedback: 'Technical round scheduled for next week.',
    rejectionReason: '',
  }),
  seedItem<Submission>({
    candidateId: candidateSeeds[1].id,
    requirementId: requirementSeeds[0].id,
    clientId: requirementSeeds[0].clientId,
    recruiterId: 'u-jagdish',
    submittedOn: daysFromToday(-9),
    status: 'client_review',
    clientFeedback: 'Profile under review by the data platform team.',
    rejectionReason: '',
  }),
  seedItem<Submission>({
    candidateId: candidateSeeds[2].id,
    requirementId: requirementSeeds[1].id,
    clientId: requirementSeeds[1].clientId,
    recruiterId: 'u-soundarya',
    submittedOn: daysFromToday(-7),
    status: 'shortlisted',
    clientFeedback: 'Strong SQL and analytics profile.',
    rejectionReason: '',
  }),
  seedItem<Submission>({
    candidateId: candidateSeeds[0].id,
    requirementId: requirementSeeds[1].id,
    clientId: requirementSeeds[1].clientId,
    recruiterId: 'u-soundarya',
    submittedOn: daysFromToday(-5),
    status: 'on_hold',
    clientFeedback: 'Role on hold pending budget approval.',
    rejectionReason: '',
  }),
  seedItem<Submission>({
    candidateId: candidateSeeds[1].id,
    requirementId: requirementSeeds[2].id,
    clientId: requirementSeeds[2].clientId,
    recruiterId: 'u-jagdish',
    submittedOn: daysFromToday(-4),
    status: 'rejected',
    clientFeedback: 'Experience is more weighted toward UI than analysis.',
    rejectionReason: 'Lacks sufficient business analysis experience.',
  }),
  seedItem<Submission>({
    candidateId: candidateSeeds[2].id,
    requirementId: requirementSeeds[2].id,
    clientId: requirementSeeds[2].clientId,
    recruiterId: 'u-soundarya',
    submittedOn: daysFromToday(-2),
    status: 'submitted',
    clientFeedback: '',
    rejectionReason: '',
  }),
])

const submissionSeeds = useSubmissions.getState().items

export const useInterviews = createCollection<Interview>('recruitment.interviews', [
  seedItem<Interview>({
    submissionId: submissionSeeds[0].id,
    round: 1,
    roundType: 'technical',
    mode: 'video',
    scheduledAt: `${daysFromToday(0)}T10:30:00`,
    interviewers: ['u-soundarya', 'u-coo'],
    status: 'scheduled',
    outcome: 'pending',
    feedback: '',
    recruiterId: 'u-soundarya',
  }),
  seedItem<Interview>({
    submissionId: submissionSeeds[1].id,
    round: 1,
    roundType: 'hr',
    mode: 'phone',
    scheduledAt: `${daysFromToday(2)}T14:00:00`,
    interviewers: ['u-jagdish'],
    status: 'scheduled',
    outcome: 'pending',
    feedback: '',
    recruiterId: 'u-jagdish',
  }),
  seedItem<Interview>({
    submissionId: submissionSeeds[2].id,
    round: 1,
    roundType: 'technical',
    mode: 'video',
    scheduledAt: `${daysFromToday(-1)}T11:00:00`,
    interviewers: ['u-soundarya', 'u-ceo'],
    status: 'completed',
    outcome: 'passed',
    feedback: '',
    recruiterId: 'u-soundarya',
  }),
  seedItem<Interview>({
    submissionId: submissionSeeds[3].id,
    round: 1,
    roundType: 'managerial',
    mode: 'in_person',
    scheduledAt: `${daysFromToday(5)}T15:30:00`,
    interviewers: ['u-soundarya', 'u-coo'],
    status: 'scheduled',
    outcome: 'pending',
    feedback: '',
    recruiterId: 'u-soundarya',
  }),
  seedItem<Interview>({
    submissionId: submissionSeeds[4].id,
    round: 1,
    roundType: 'hr',
    mode: 'video',
    scheduledAt: `${daysFromToday(-3)}T09:00:00`,
    interviewers: ['u-jagdish'],
    status: 'completed',
    outcome: 'failed',
    feedback: 'Candidate lacked required stakeholder experience.',
    recruiterId: 'u-jagdish',
  }),
  seedItem<Interview>({
    submissionId: submissionSeeds[5].id,
    round: 1,
    roundType: 'client_final',
    mode: 'video',
    scheduledAt: `${daysFromToday(9)}T16:00:00`,
    interviewers: ['u-soundarya', 'Priya Nair'],
    status: 'rescheduled',
    outcome: 'pending',
    feedback: '',
    recruiterId: 'u-soundarya',
  }),
])

export const useOffers = createCollection<Offer>('recruitment.offers', [
  seedItem<Offer>({
    submissionId: submissionSeeds[0].id,
    candidateId: candidateSeeds[0].id,
    requirementId: requirementSeeds[0].id,
    clientId: requirementSeeds[0].clientId,
    recruiterId: 'u-soundarya',
    offerDate: daysFromToday(-8),
    offeredCtc: 26,
    offerLetterFileName: 'Maya-Shah-Offer.pdf',
    status: 'accepted',
    expectedJoiningDate: daysFromToday(12),
    actualJoiningDate: '',
    notes: 'Candidate accepted; joining formalities in progress.',
  }),
  seedItem<Offer>({
    submissionId: submissionSeeds[1].id,
    candidateId: candidateSeeds[1].id,
    requirementId: requirementSeeds[0].id,
    clientId: requirementSeeds[0].clientId,
    recruiterId: 'u-jagdish',
    offerDate: daysFromToday(-3),
    offeredCtc: 22,
    offerLetterFileName: 'Arjun-Mehta-Offer.pdf',
    status: 'negotiating',
    expectedJoiningDate: daysFromToday(25),
    actualJoiningDate: '',
    notes: 'Candidate requested a higher joining bonus.',
  }),
  seedItem<Offer>({
    submissionId: submissionSeeds[2].id,
    candidateId: candidateSeeds[2].id,
    requirementId: requirementSeeds[1].id,
    clientId: requirementSeeds[1].clientId,
    recruiterId: 'u-soundarya',
    offerDate: daysFromToday(-18),
    offeredCtc: 18,
    offerLetterFileName: 'Neha-Kapoor-Offer.pdf',
    status: 'joined',
    expectedJoiningDate: daysFromToday(-2),
    actualJoiningDate: daysFromToday(-2),
    notes: 'Joined and completed onboarding.',
  }),
  seedItem<Offer>({
    submissionId: submissionSeeds[3].id,
    candidateId: candidateSeeds[0].id,
    requirementId: requirementSeeds[1].id,
    clientId: requirementSeeds[1].clientId,
    recruiterId: 'u-soundarya',
    offerDate: daysFromToday(-25),
    offeredCtc: 27,
    offerLetterFileName: 'Maya-Shah-Beta-Offer.pdf',
    status: 'declined',
    expectedJoiningDate: daysFromToday(-5),
    actualJoiningDate: '',
    notes: 'Reason: accepted another role closer to home.',
  }),
  seedItem<Offer>({
    submissionId: submissionSeeds[5].id,
    candidateId: candidateSeeds[2].id,
    requirementId: requirementSeeds[2].id,
    clientId: requirementSeeds[2].clientId,
    recruiterId: 'u-soundarya',
    offerDate: daysFromToday(-1),
    offeredCtc: 17,
    offerLetterFileName: 'Neha-Kapoor-Gamma-Offer.pdf',
    status: 'offer_made',
    expectedJoiningDate: daysFromToday(35),
    actualJoiningDate: '',
    notes: 'Awaiting candidate response.',
  }),
])

export const useCandidateVersions = createCollection<CandidateVersion>(
  'recruitment.candidateVersions',
  [
    seedItem<CandidateVersion>({
      candidateId: candidateSeeds[0].id,
      versionNumber: 1,
      changedAt: daysFromToday(-30),
      changedById: 'u-soundarya',
      changeType: 'created',
      changedFields: [],
      cvFileName: 'Maya Shah CV - 2025.pdf',
      snapshot: { ...snapshotCandidate(candidateSeeds[0]), cvFileName: 'Maya Shah CV - 2025.pdf' },
    }),
    seedItem<CandidateVersion>({
      candidateId: candidateSeeds[0].id,
      versionNumber: 2,
      changedAt: daysFromToday(-7),
      changedById: 'u-soundarya',
      changeType: 'cv_replaced',
      changedFields: ['cvFileName'],
      cvFileName: candidateSeeds[0].cvFileName,
      snapshot: snapshotCandidate(candidateSeeds[0]),
    }),
    seedItem<CandidateVersion>({
      candidateId: candidateSeeds[1].id,
      versionNumber: 1,
      changedAt: daysFromToday(-21),
      changedById: 'u-jagdish',
      changeType: 'created',
      changedFields: [],
      cvFileName: 'Arjun Mehta - old.pdf',
      snapshot: {
        ...snapshotCandidate(candidateSeeds[1]),
        role: 'UI Designer',
        cvFileName: 'Arjun Mehta - old.pdf',
      },
    }),
    seedItem<CandidateVersion>({
      candidateId: candidateSeeds[1].id,
      versionNumber: 2,
      changedAt: daysFromToday(-3),
      changedById: 'u-jagdish',
      changeType: 'edited',
      changedFields: ['role'],
      cvFileName: candidateSeeds[1].cvFileName,
      snapshot: snapshotCandidate(candidateSeeds[1]),
    }),
  ],
)
