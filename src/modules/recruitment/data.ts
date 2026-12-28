import type { Entity, StatusOption } from '@/core/types'
import { createCollection, seedItem } from '@/core/store/createCollection'
import { daysFromToday } from '@/core/utils'

const RECRUITMENT_DATA_VERSION = 5
const RECRUITMENT_DATA_VERSION_KEY = 'opshub:recruitment.dataVersion'
const RECRUITMENT_MIGRATION_KEY = 'opshub:recruitment.migration.v1'
const RECRUITMENT_STORAGE_KEYS = [
  'opshub:recruitment.clients',
  'opshub:recruitment.requirements',
  'opshub:recruitment.candidates',
  'opshub:recruitment.submissions',
  'opshub:recruitment.interviews',
  'opshub:recruitment.offers',
  'opshub:recruitment.candidateVersions',
  'opshub:recruitment.recruiters',
]

const migrateRecruitmentStorage = () => {
  if (typeof window === 'undefined') return
  const savedVersion = window.localStorage.getItem(RECRUITMENT_DATA_VERSION_KEY)
  const hasRecruitmentData = RECRUITMENT_STORAGE_KEYS.some((key) => window.localStorage.getItem(key) !== null)
  if (savedVersion !== String(RECRUITMENT_DATA_VERSION)) {
    if (savedVersion !== null || hasRecruitmentData) {
      const savedData = RECRUITMENT_STORAGE_KEYS.reduce<Record<string, unknown>>((result, key) => {
        const saved = window.localStorage.getItem(key)
        if (saved) {
          try {
            const parsed = JSON.parse(saved) as { state?: { items?: unknown[] }; items?: unknown[] }
            if (key === 'opshub:recruitment.interviews') {
              const items = Array.isArray(parsed?.state?.items) ? parsed.state!.items : Array.isArray(parsed.items) ? parsed.items : []
              const converted = items.map((raw) => {
                const item = raw as Record<string, unknown>
                const oldStatus = String(item.status ?? '').toLowerCase()
                const oldOutcome = String(item.outcome ?? '').toLowerCase()
                let status: string = 'select'
                if (oldStatus === 'rescheduled') status = 'rescheduled'
                else if (oldStatus === 'no_show') status = 'no_show'
                else if (oldStatus === 'cancelled') status = 'drop'
                else if (oldOutcome === 'failed') status = 'reject'
                if (typeof item.status === 'string' && ['select', 'reject', 'on_hold', 'rescheduled', 'no_show', 'drop'].includes(item.status)) status = item.status
                const interviewers = Array.isArray(item.interviewers) ? item.interviewers : []
                const panelMembers = Array.isArray(item.panelMembers) ? item.panelMembers : interviewers.map((name) => ({ name: String(name), email: '' }))
                return {
                  ...item,
                  status,
                  interviewPanelName: item.interviewPanelName ?? item.panelName ?? 'Interview panel',
                  panelMembers,
                  commentSection: item.commentSection ?? item.feedback ?? '',
                  duration: item.duration ?? 60,
                  platform: item.platform ?? 'Teams',
                  invitationStatus: item.invitationStatus ?? 'prepared',
                  meetingLink: item.meetingLink ?? '',
                }
              })
              result[key] = parsed?.state ? { ...parsed, state: { ...parsed.state, items: converted } } : { state: { items: converted }, version: 1 }
            } else {
              result[key] = parsed
            }
          } catch {
            // Ignore corrupt module storage; the seed data is rebuilt below.
          }
        }
        return result
      }, {})
      window.localStorage.setItem(RECRUITMENT_MIGRATION_KEY, JSON.stringify(savedData))
      RECRUITMENT_STORAGE_KEYS.forEach((key) => window.localStorage.removeItem(key))
    }
    window.localStorage.setItem(RECRUITMENT_DATA_VERSION_KEY, String(RECRUITMENT_DATA_VERSION))
  }
}

migrateRecruitmentStorage()

/*
 * Recruitment data. Owner: Soundarya
 * Add your other collections here (candidates, clients, submissions,
 * interviews, offers) following the same pattern as Requirement.
 */

export interface Requirement extends Entity {
  title: string // role, e.g. "Senior Data Engineer"
  description?: string
  assignedRecruiterIds?: string[]
  client: string
  clientId?: string
  roleId: string
  geo?: 'Onshore' | 'Offshore'
  spoc?: string
  clientName: string
  roleOpenDate: string
  roleClosedDate?: string
  priorityLevel: 'Medium' | 'High' | 'Critical'
  accountManager?: string
  dayRate?: number
  dayRateCurrency?: string
  currencyConversionRate?: number
  vatGst?: number
  location?: string
  modeOfWork?: 'Onsite' | 'Hybrid' | 'Remote'
  employmentType?: 'Permanent' | 'Contract' | 'Intern'
  contractDuration?: string
  numberOfPositions: number
  stage: 'Open' | 'Closed' | 'Hold'
  recruiterId: string
  openings: number
  /** @deprecated Use priorityLevel. */
  priority?: 'low' | 'medium' | 'high' | 'critical' | 'urgent'
  /** @deprecated Use roleOpenDate and roleClosedDate. */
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
  date: string
  recruiter: string
  recruiterId: string
  requirementId?: string
  roleId?: string
  roleName?: string
  client?: string
  geo?: string
  spoc?: string
  candidateName: string
  emailId: string
  phoneNumber: string
  cvToJdMatchPercentage: string
  experience: string
  currentCtc: string
  expectedCtc: string
  noticePeriod: string
  currentLocation: string
  preferredLocation: string
  source: string
  referredBy?: string
  comments: string
  cv?: CandidateCv
  cvFileName: string
  cvFileSize?: number
  cvFileType?: string
  cvUploadedAt?: string
  cvFileId?: string
  status: 'new' | 'screening' | 'shortlisted' | 'rejected' | 'placed'
  /** @deprecated Migrated to candidateName. */
  name?: string
  /** @deprecated Migrated to roleName/requirement. */
  role?: string
  /** @deprecated Migrated to date. */
  interviewDate?: string
  /** @deprecated Keep unmapped legacy fields for migration compatibility. */
  currentRole?: string
  /** @deprecated Keep unmapped legacy fields for migration compatibility. */
  skills?: string
}

export interface CandidateCv {
  fileName: string
  fileSize?: number
  fileType?: string
  uploadedAt?: string
  fileId?: string
}

export interface Recruiter extends Entity {
  name: string
  userId?: string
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

export type InterviewAttachmentLabel = 'Screenshot' | 'Recording' | 'Transcript'

export interface InterviewAttachment {
  label: InterviewAttachmentLabel
  fileName: string
  fileSize?: number
  fileType?: string
  fileId: string
}

export interface Interview extends Entity {
  submissionId: string
  round: number
  roundType: 'hr' | 'technical' | 'managerial' | 'client_final'
  scheduledAt: string
  duration: number
  interviewPanelName: string
  panelMembers: Array<{ name: string; email: string }>
  status: 'select' | 'reject' | 'on_hold' | 'rescheduled' | 'no_show' | 'drop'
  commentSection: string
  recruiterId: string
  platform: 'Teams' | 'Outlook'
  invitationStatus: 'prepared' | 'sent'
  meetingLink: string
  attachments?: InterviewAttachment[]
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
  date: candidate.date,
  recruiter: candidate.recruiter,
  recruiterId: candidate.recruiterId,
  requirementId: candidate.requirementId,
  roleId: candidate.roleId,
  roleName: candidate.roleName,
  client: candidate.client,
  geo: candidate.geo,
  spoc: candidate.spoc,
  candidateName: candidate.candidateName,
  emailId: candidate.emailId,
  phoneNumber: candidate.phoneNumber,
  cvToJdMatchPercentage: candidate.cvToJdMatchPercentage,
  experience: candidate.experience,
  currentCtc: candidate.currentCtc,
  expectedCtc: candidate.expectedCtc,
  noticePeriod: candidate.noticePeriod,
  currentLocation: candidate.currentLocation,
  preferredLocation: candidate.preferredLocation,
  source: candidate.source,
  referredBy: candidate.referredBy,
  comments: candidate.comments,
  cv: candidate.cv,
  cvFileName: candidate.cvFileName,
  cvFileSize: candidate.cvFileSize,
  cvFileType: candidate.cvFileType,
  cvUploadedAt: candidate.cvUploadedAt,
  cvFileId: candidate.cvFileId,
  status: candidate.status,
})

export const REQUIREMENT_STAGES: StatusOption[] = [
  { value: 'Open', label: 'Open', tone: 'gray' },
  { value: 'Closed', label: 'Closed', tone: 'green' },
  { value: 'Hold', label: 'Hold', tone: 'red' },
]

export const CANDIDATE_STAGES: StatusOption[] = [
  { value: 'new', label: 'New', tone: 'gray' },
  { value: 'screening', label: 'Screening', tone: 'orange' },
  { value: 'shortlisted', label: 'Shortlisted', tone: 'purple' },
  { value: 'rejected', label: 'Rejected', tone: 'red' },
  { value: 'placed', label: 'Placed', tone: 'green' },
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
  { value: 'select', label: 'Select', tone: 'gray' },
  { value: 'reject', label: 'Reject', tone: 'red' },
  { value: 'on_hold', label: 'On Hold', tone: 'orange' },
  { value: 'rescheduled', label: 'Rescheduled', tone: 'blue' },
  { value: 'no_show', label: 'No Show', tone: 'orange' },
  { value: 'drop', label: 'Drop', tone: 'gray' },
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
    clientName: 'Acme Bank',
    roleId: 'REQ-DE-001',
    geo: 'Onshore',
    spoc: 'Priya Nair',
    roleOpenDate: daysFromToday(-18),
    roleClosedDate: '',
    priorityLevel: 'High',
    accountManager: 'Jagdish',
    dayRate: 650,
    dayRateCurrency: 'GBP',
    currencyConversionRate: 83,
    vatGst: 18,
    location: 'Mumbai',
    modeOfWork: 'Hybrid',
    employmentType: 'Contract',
    contractDuration: '12 months',
    numberOfPositions: 2,
    recruiterId: 'u-jagdish',
    openings: 2,
    stage: 'Open',
    priority: 'high',
    targetDate: daysFromToday(21),
  }),
  seedItem<Requirement>({
    title: 'ML Engineer (GenAI)',
    client: 'Beta Insurance',
    clientId: clientSeeds[1].id,
    clientName: 'Beta Insurance',
    roleId: 'REQ-ML-002',
    geo: 'Offshore',
    spoc: 'Rohan Iyer',
    roleOpenDate: daysFromToday(-12),
    roleClosedDate: '',
    priorityLevel: 'Critical',
    accountManager: 'Soundarya',
    dayRate: 720,
    dayRateCurrency: 'GBP',
    currencyConversionRate: 83,
    vatGst: 18,
    location: 'Pune',
    modeOfWork: 'Remote',
    employmentType: 'Contract',
    contractDuration: '9 months',
    numberOfPositions: 1,
    recruiterId: 'u-soundarya',
    openings: 1,
    stage: 'Open',
    priority: 'critical',
    targetDate: daysFromToday(14),
  }),
  seedItem<Requirement>({
    title: 'Business Analyst',
    client: 'Gamma Capital',
    clientId: clientSeeds[2].id,
    clientName: 'Gamma Capital',
    roleId: 'REQ-BA-003',
    geo: 'Onshore',
    spoc: 'Anita Desai',
    roleOpenDate: daysFromToday(-30),
    roleClosedDate: '',
    priorityLevel: 'Medium',
    accountManager: 'Jagdish',
    dayRate: 500,
    dayRateCurrency: 'GBP',
    currencyConversionRate: 83,
    vatGst: 18,
    location: 'Bengaluru',
    modeOfWork: 'Onsite',
    employmentType: 'Permanent',
    contractDuration: '',
    numberOfPositions: 3,
    recruiterId: 'u-jagdish',
    openings: 3,
    stage: 'Open',
    priority: 'medium',
    targetDate: daysFromToday(40),
  }),
]

export const useRequirements = createCollection<Requirement>('recruitment.requirements', requirementSeeds)

const recruiterSeeds = [
  seedItem<Recruiter>({ name: 'Rakshith', userId: undefined }),
  seedItem<Recruiter>({ name: 'Jagdish', userId: 'u-jagdish' }),
  seedItem<Recruiter>({ name: 'Soundarya', userId: 'u-soundarya' }),
]

export const useRecruiters = createCollection<Recruiter>('recruitment.recruiters', recruiterSeeds)

const candidateSeeds = [
  seedItem<Candidate>({
    date: daysFromToday(0),
    recruiter: 'Soundarya',
    recruiterId: 'u-soundarya',
    requirementId: requirementSeeds[0].id,
    candidateName: 'Maya Shah',
    emailId: 'maya.shah@example.com',
    phoneNumber: '+91 98765 20001',
    cvToJdMatchPercentage: '92',
    experience: '8 years',
    currentCtc: '18',
    expectedCtc: '24',
    noticePeriod: '30 days',
    currentLocation: 'Mumbai',
    preferredLocation: 'Mumbai',
    source: 'Naukri Direct',
    comments: 'Strong backend and cloud profile.',
    status: 'screening',
    cvFileName: 'Maya Shah CV.pdf',
  }),
  seedItem<Candidate>({
    date: daysFromToday(-1),
    recruiter: 'Jagdish',
    recruiterId: 'u-jagdish',
    requirementId: requirementSeeds[2].id,
    candidateName: 'Arjun Mehta',
    emailId: 'arjun.mehta@example.com',
    phoneNumber: '+91 98765 20002',
    cvToJdMatchPercentage: '78',
    experience: '6 years',
    currentCtc: '14',
    expectedCtc: '20',
    noticePeriod: '45 days',
    currentLocation: 'Bengaluru',
    preferredLocation: 'Bengaluru',
    source: 'Referral',
    referredBy: 'Priya Nair',
    comments: 'Referral from client network.',
    status: 'shortlisted',
    cvFileName: 'Arjun Mehta CV.pdf',
  }),
  seedItem<Candidate>({
    date: daysFromToday(-2),
    recruiter: 'Rakshith',
    recruiterId: 'u-rakshith',
    requirementId: requirementSeeds[1].id,
    candidateName: 'Neha Kapoor',
    emailId: 'neha.kapoor@example.com',
    phoneNumber: '+91 98765 20003',
    cvToJdMatchPercentage: '88',
    experience: '5',
    currentCtc: '12',
    expectedCtc: '16',
    noticePeriod: 'Immediate',
    currentLocation: 'Pune',
    preferredLocation: 'Remote',
    source: 'LinkedIn Job Post',
    comments: 'Strong SQL and analytics profile.',
    status: 'new',
    cvFileName: 'Neha Kapoor CV.pdf',
  }),
]

export const useCandidates = createCollection<Candidate>('recruitment.candidates', candidateSeeds)

export const useSubmissions = createCollection<Submission>('recruitment.submissions', [
  seedItem<Submission>({
    candidateId: candidateSeeds[0].id,
    requirementId: requirementSeeds[0].id,
    clientId: requirementSeeds[0].clientId ?? '',
    recruiterId: 'u-soundarya',
    submittedOn: daysFromToday(-12),
    status: 'interview_scheduled',
    clientFeedback: 'Technical round scheduled for next week.',
    rejectionReason: '',
  }),
  seedItem<Submission>({
    candidateId: candidateSeeds[1].id,
    requirementId: requirementSeeds[0].id,
    clientId: requirementSeeds[0].clientId ?? '',
    recruiterId: 'u-jagdish',
    submittedOn: daysFromToday(-9),
    status: 'client_review',
    clientFeedback: 'Profile under review by the data platform team.',
    rejectionReason: '',
  }),
  seedItem<Submission>({
    candidateId: candidateSeeds[2].id,
    requirementId: requirementSeeds[1].id,
    clientId: requirementSeeds[1].clientId ?? '',
    recruiterId: 'u-soundarya',
    submittedOn: daysFromToday(-7),
    status: 'shortlisted',
    clientFeedback: 'Strong SQL and analytics profile.',
    rejectionReason: '',
  }),
  seedItem<Submission>({
    candidateId: candidateSeeds[0].id,
    requirementId: requirementSeeds[1].id,
    clientId: requirementSeeds[1].clientId ?? '',
    recruiterId: 'u-soundarya',
    submittedOn: daysFromToday(-5),
    status: 'on_hold',
    clientFeedback: 'Role on hold pending budget approval.',
    rejectionReason: '',
  }),
  seedItem<Submission>({
    candidateId: candidateSeeds[1].id,
    requirementId: requirementSeeds[2].id,
    clientId: requirementSeeds[2].clientId ?? '',
    recruiterId: 'u-jagdish',
    submittedOn: daysFromToday(-4),
    status: 'rejected',
    clientFeedback: 'Experience is more weighted toward UI than analysis.',
    rejectionReason: 'Lacks sufficient business analysis experience.',
  }),
  seedItem<Submission>({
    candidateId: candidateSeeds[2].id,
    requirementId: requirementSeeds[2].id,
    clientId: requirementSeeds[2].clientId ?? '',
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
    scheduledAt: `${daysFromToday(0)}T10:30:00`,
    duration: 60,
    interviewPanelName: 'Technical Panel A',
    panelMembers: [
      { name: 'Soundarya', email: 'soundarya@example.com' },
      { name: 'Ravi Kumar', email: 'ravi.kumar@example.com' },
    ],
    status: 'select',
    commentSection: 'Technical fundamentals to be assessed.',
    recruiterId: 'u-soundarya',
    platform: 'Teams',
    invitationStatus: 'prepared',
    meetingLink: '',
  }),
  seedItem<Interview>({
    submissionId: submissionSeeds[1].id,
    round: 1,
    roundType: 'hr',
    scheduledAt: `${daysFromToday(2)}T14:00:00`,
    duration: 45,
    interviewPanelName: 'HR Panel',
    panelMembers: [
      { name: 'Jagdish', email: 'jagdish@example.com' },
      { name: 'Priya Nair', email: 'priya.nair@acmebank.example' },
    ],
    status: 'on_hold',
    commentSection: 'Awaiting hiring manager availability.',
    recruiterId: 'u-jagdish',
    platform: 'Outlook',
    invitationStatus: 'sent',
    meetingLink: 'https://teams.microsoft.com/l/meetup-join/example',
  }),
  seedItem<Interview>({
    submissionId: submissionSeeds[2].id,
    round: 1,
    roundType: 'technical',
    scheduledAt: `${daysFromToday(-1)}T11:00:00`,
    duration: 60,
    interviewPanelName: 'Engineering Panel',
    panelMembers: [
      { name: 'Soundarya', email: 'soundarya@example.com' },
      { name: 'Anita Shah', email: 'anita.shah@example.com' },
      { name: 'Vikram Rao', email: 'vikram.rao@example.com' },
    ],
    status: 'rescheduled',
    commentSection: 'Candidate requested a later slot.',
    recruiterId: 'u-soundarya',
    platform: 'Teams',
    invitationStatus: 'sent',
    meetingLink: '',
  }),
  seedItem<Interview>({
    submissionId: submissionSeeds[3].id,
    round: 1,
    roundType: 'managerial',
    scheduledAt: `${daysFromToday(5)}T15:30:00`,
    duration: 45,
    interviewPanelName: 'Leadership Panel',
    panelMembers: [
      { name: 'Soundarya', email: 'soundarya@example.com' },
      { name: 'Rohan Iyer', email: 'rohan.iyer@betains.example' },
    ],
    status: 'no_show',
    commentSection: 'Candidate did not join.',
    recruiterId: 'u-soundarya',
    platform: 'Outlook',
    invitationStatus: 'sent',
    meetingLink: '',
  }),
  seedItem<Interview>({
    submissionId: submissionSeeds[4].id,
    round: 1,
    roundType: 'hr',
    scheduledAt: `${daysFromToday(-3)}T09:00:00`,
    duration: 30,
    interviewPanelName: 'Client HR Panel',
    panelMembers: [
      { name: 'Jagdish', email: 'jagdish@example.com' },
      { name: 'Priya Nair', email: 'priya.nair@acmebank.example' },
    ],
    status: 'reject',
    commentSection: 'Candidate lacked required stakeholder experience.',
    recruiterId: 'u-jagdish',
    platform: 'Teams',
    invitationStatus: 'sent',
    meetingLink: '',
  }),
  seedItem<Interview>({
    submissionId: submissionSeeds[5].id,
    round: 1,
    roundType: 'client_final',
    scheduledAt: `${daysFromToday(9)}T16:00:00`,
    duration: 90,
    interviewPanelName: 'Client Final Panel',
    panelMembers: [
      { name: 'Soundarya', email: 'soundarya@example.com' },
      { name: 'Priya Nair', email: 'priya.nair@acmebank.example' },
      { name: 'Anita Desai', email: 'anita.desai@gammacapital.example' },
    ],
    status: 'drop',
    commentSection: 'Candidate withdrew from process.',
    recruiterId: 'u-soundarya',
    platform: 'Outlook',
    invitationStatus: 'prepared',
    meetingLink: '',
  }),
])

export const useOffers = createCollection<Offer>('recruitment.offers', [
  seedItem<Offer>({
    submissionId: submissionSeeds[0].id,
    candidateId: candidateSeeds[0].id,
    requirementId: requirementSeeds[0].id,
    clientId: requirementSeeds[0].clientId ?? '',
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
    clientId: requirementSeeds[0].clientId ?? '',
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
    clientId: requirementSeeds[1].clientId ?? '',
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
    clientId: requirementSeeds[1].clientId ?? '',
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
    clientId: requirementSeeds[2].clientId ?? '',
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

const reconcileRecruitmentLinks = () => {
  const candidates = useCandidates.getState().items
  const clients = useClients.getState().items
  const requirements = useRequirements.getState().items
  const submissions = useSubmissions.getState().items
  const interviews = useInterviews.getState().items
  const offers = useOffers.getState().items

  const seedCandidates = useCandidates.getInitialState().items
  const seedClients = useClients.getInitialState().items
  const seedRequirements = useRequirements.getInitialState().items
  const seedSubmissions = useSubmissions.getInitialState().items
  const seedInterviews = useInterviews.getInitialState().items
  const seedOffers = useOffers.getInitialState().items

  if (typeof window !== 'undefined') {
    const migrationRaw = window.localStorage.getItem(RECRUITMENT_MIGRATION_KEY)
    if (migrationRaw) {
      try {
        const migration = JSON.parse(migrationRaw) as Record<string, { state?: { items?: unknown[] } }>
        const itemsFor = (key: string) => (migration[key]?.state?.items ?? []) as Entity[]
        const oldCandidates = itemsFor('opshub:recruitment.candidates') as Candidate[]
        const oldClients = itemsFor('opshub:recruitment.clients') as Client[]
        const oldRequirements = itemsFor('opshub:recruitment.requirements') as Requirement[]
        const oldSubmissions = itemsFor('opshub:recruitment.submissions') as Submission[]
        const oldInterviews = itemsFor('opshub:recruitment.interviews') as Interview[]
        const oldOffers = itemsFor('opshub:recruitment.offers') as Offer[]

        const candidateNames = new Set(seedCandidates.map((item) => item.candidateName || item.name))
        const clientNames = new Set(seedClients.map((item) => item.companyName))
        const requirementTitles = new Set(seedRequirements.map((item) => item.title))
        const convertCandidate = (item: Candidate & Record<string, unknown>): Candidate => {
          const legacyCv = {
            fileName: item.cvFileName || (item as unknown as { cv?: { fileName?: string } }).cv?.fileName || '',
            fileSize: item.cvFileSize,
            fileType: item.cvFileType,
            uploadedAt: item.cvUploadedAt,
            fileId: item.cvFileId,
          }
          const recruiterName = item.recruiter || (item.recruiterId === 'u-jagdish' ? 'Jagdish' : item.recruiterId === 'u-soundarya' ? 'Soundarya' : 'Rakshith')
          return {
            ...item,
            date: item.date || item.interviewDate || new Date().toISOString().slice(0, 10),
            recruiter: recruiterName,
            recruiterId: item.recruiterId || '',
            requirementId: item.requirementId || undefined,
            candidateName: item.candidateName || item.name || '',
            emailId: item.emailId || (item as unknown as { email?: string }).email || '',
            phoneNumber: item.phoneNumber || (item as unknown as { phone?: string }).phone || '',
            cvToJdMatchPercentage: item.cvToJdMatchPercentage || '',
            experience: item.experience || (item as unknown as { experienceYears?: string | number }).experienceYears?.toString() || '',
            currentCtc: item.currentCtc?.toString() || '',
            expectedCtc: item.expectedCtc?.toString() || '',
            noticePeriod: item.noticePeriod || '',
            currentLocation: item.currentLocation || (item as unknown as { location?: string }).location || '',
            preferredLocation: item.preferredLocation || '',
            source: item.source || '',
            referredBy: item.referredBy || '',
            comments: item.comments || (item as unknown as { notes?: string }).notes || '',
            cv: legacyCv.fileName ? legacyCv : item.cv,
            cvFileName: legacyCv.fileName,
            cvFileSize: legacyCv.fileSize,
            cvFileType: legacyCv.fileType,
            cvUploadedAt: legacyCv.uploadedAt,
            cvFileId: legacyCv.fileId,
            status: item.status || 'new',
          }
        }
        const keptCandidates = oldCandidates
          .filter((item) => !candidateNames.has(item.candidateName || item.name))
          .map((item) => convertCandidate(item as Candidate & Record<string, unknown>))
        const keptClients = oldClients.filter((item) => !clientNames.has(item.companyName))
        const convertRequirement = (item: Requirement, index: number): Requirement => {
          const oldStage = String((item as unknown as { status?: string }).status ?? item.stage ?? 'open').toLowerCase()
          const stage: Requirement['stage'] =
            oldStage === 'closed' || oldStage === 'filled' ? 'Closed'
              : oldStage === 'on_hold' || oldStage === 'hold' ? 'Hold'
                : 'Open'
          const oldPriority = String((item as unknown as { priority?: string }).priority ?? item.priorityLevel ?? 'medium').toLowerCase()
          const priorityLevel: Requirement['priorityLevel'] =
            oldPriority === 'urgent' || oldPriority === 'critical' ? 'Critical'
              : oldPriority === 'high' ? 'High'
                : 'Medium'
          const roleId = item.roleId || `REQ-MIG-${String(index + 1).padStart(3, '0')}`
          const clientName = item.clientName || item.client || ''
          const numberOfPositions = item.numberOfPositions ?? (item as unknown as { openings?: number }).openings ?? 1
          return {
            ...item,
            roleId,
            clientName,
            roleOpenDate: item.roleOpenDate || item.targetDate || new Date().toISOString().slice(0, 10),
            roleClosedDate: item.roleClosedDate || '',
            priorityLevel,
            location: item.location,
            numberOfPositions,
            stage,
            openings: Number(numberOfPositions),
          }
        }
        const keptRequirements = oldRequirements
          .filter((item) => !requirementTitles.has(item.title))
          .map(convertRequirement)
        const migratedRoleIds = new Set(keptRequirements.map((item) => item.roleId))
        keptRequirements.forEach((item, index) => {
          if (Array.from(migratedRoleIds).filter((roleId) => roleId === item.roleId).length > 1) {
            item.roleId = `${item.roleId}-${index + 1}`
          }
        })

        const rebuiltCandidates = [...seedCandidates, ...keptCandidates]
        const rebuiltClients = [...seedClients, ...keptClients]
        const rebuiltRequirements = [
          ...seedRequirements.map((item) => ({ ...item, clientName: item.clientName || item.client })),
          ...keptRequirements.filter((item) =>
            !item.clientId || rebuiltClients.some((client) => String(client.id) === String(item.clientId))),
        ]
        useCandidates.setState({ items: rebuiltCandidates })
        useClients.setState({ items: rebuiltClients })
        useRequirements.setState({ items: rebuiltRequirements })

        const oldSeedCandidateIds = new Set(oldCandidates.filter((item) => candidateNames.has(item.candidateName || item.name)).map((item) => String(item.id)))
        const oldSeedRequirementIds = new Set(oldRequirements.filter((item) => requirementTitles.has(item.title)).map((item) => String(item.id)))
        const oldSeedSubmissionIds = new Set(
          oldSubmissions
            .filter((item) => oldSeedCandidateIds.has(String(item.candidateId)) && oldSeedRequirementIds.has(String(item.requirementId)))
            .map((item) => String(item.id)),
        )
        const keptSubmissions = oldSubmissions.filter((item) =>
          !oldSeedSubmissionIds.has(String(item.id))
          && rebuiltCandidates.some((candidate) => String(candidate.id) === String(item.candidateId))
          && rebuiltRequirements.some((requirement) => String(requirement.id) === String(item.requirementId))
          && rebuiltClients.some((client) => String(client.id) === String(item.clientId)))
        const rebuiltSubmissions = [...seedSubmissions, ...keptSubmissions]
        useSubmissions.setState({ items: rebuiltSubmissions })
        const convertedOldInterviews = oldInterviews
          .filter((item) => !oldSeedSubmissionIds.has(String(item.submissionId))
            && rebuiltSubmissions.some((submission) => String(submission.id) === String(item.submissionId)))
          .map((item) => {
            const legacy = item as unknown as Record<string, unknown>
            const oldStatus = String(legacy.status ?? '').toLowerCase()
            let status: Interview['status'] = 'select'
            if (oldStatus === 'rescheduled') status = 'rescheduled'
            else if (oldStatus === 'no_show') status = 'no_show'
            else if (oldStatus === 'cancelled') status = 'drop'
            else if (String(legacy.outcome ?? '').toLowerCase() === 'failed') status = 'reject'
            if (['select', 'reject', 'on_hold', 'rescheduled', 'no_show', 'drop'].includes(oldStatus)) status = oldStatus as Interview['status']
            const names = Array.isArray(legacy.interviewers) ? legacy.interviewers : []
            return {
              ...item,
              status,
              interviewPanelName: String(legacy.interviewPanelName ?? legacy.panelName ?? 'Interview panel'),
              panelMembers: Array.isArray(legacy.panelMembers)
                ? legacy.panelMembers as Interview['panelMembers']
                : names.map((name) => ({ name: String(name), email: '' })),
              commentSection: String(legacy.commentSection ?? legacy.feedback ?? ''),
              duration: Number(legacy.duration ?? 60),
              platform: legacy.platform === 'Outlook' ? 'Outlook' : 'Teams',
              invitationStatus: legacy.invitationStatus === 'sent' ? 'sent' : 'prepared',
              meetingLink: String(legacy.meetingLink ?? ''),
            } as Interview
          })
        useInterviews.setState({ items: [...seedInterviews, ...convertedOldInterviews] })
        useOffers.setState({
          items: [
            ...seedOffers,
            ...oldOffers.filter((item) => !oldSeedSubmissionIds.has(String(item.submissionId))
              && rebuiltSubmissions.some((submission) => String(submission.id) === String(item.submissionId))),
          ],
        })
      } catch {
        // Ignore malformed quarantine data and continue with seed/current reconciliation.
      } finally {
        window.localStorage.removeItem(RECRUITMENT_MIGRATION_KEY)
      }
      return
    }
  }

  const unresolved =
    requirements.some((item) =>
      Boolean(item.clientId) && !clients.some((client) => String(client.id) === String(item.clientId)))
    || submissions.some((item) =>
      !candidates.some((candidate) => String(candidate.id) === String(item.candidateId))
      || !requirements.some((requirement) => String(requirement.id) === String(item.requirementId))
      || (Boolean(item.clientId) && !clients.some((client) => String(client.id) === String(item.clientId))))
    || interviews.some((item) => !submissions.some((submission) => String(submission.id) === String(item.submissionId)))
    || offers.some((item) =>
      !submissions.some((submission) => String(submission.id) === String(item.submissionId))
      || !candidates.some((candidate) => String(candidate.id) === String(item.candidateId))
      || !requirements.some((requirement) => String(requirement.id) === String(item.requirementId))
      || !clients.some((client) => String(client.id) === String(item.clientId)))

  if (!unresolved) return

  const seedIds = (items: Entity[]) => new Set(items.map((item) => String(item.id)))

  const rebuiltCandidates = [...seedCandidates, ...candidates.filter((item) => !seedIds(seedCandidates).has(String(item.id)))]
  const rebuiltClients = [...seedClients, ...clients.filter((item) => !seedIds(seedClients).has(String(item.id)))]
  const rebuiltRequirements = [
    ...seedRequirements,
    ...requirements.filter((item) =>
      !seedIds(seedRequirements).has(String(item.id))
      && (!item.clientId || rebuiltClients.some((client) => String(client.id) === String(item.clientId)))),
  ]
  useCandidates.setState({ items: rebuiltCandidates })
  useClients.setState({ items: rebuiltClients })
  useRequirements.setState({ items: rebuiltRequirements })

  const rebuiltSubmissions = [
    ...seedSubmissions,
    ...submissions.filter((item) =>
      !seedIds(seedSubmissions).has(String(item.id))
      && rebuiltCandidates.some((candidate) => String(candidate.id) === String(item.candidateId))
      && rebuiltRequirements.some((requirement) => String(requirement.id) === String(item.requirementId))
      && rebuiltClients.some((client) => String(client.id) === String(item.clientId))),
  ]
  useSubmissions.setState({ items: rebuiltSubmissions })

  useInterviews.setState({
    items: [
      ...seedInterviews,
      ...interviews.filter((item) =>
        !seedIds(seedInterviews).has(String(item.id))
        && rebuiltSubmissions.some((submission) => String(submission.id) === String(item.submissionId))),
    ],
  })
  useOffers.setState({
    items: [
      ...seedOffers,
      ...offers.filter((item) =>
        !seedIds(seedOffers).has(String(item.id))
        && rebuiltSubmissions.some((submission) => String(submission.id) === String(item.submissionId))
        && rebuiltCandidates.some((candidate) => String(candidate.id) === String(item.candidateId))
        && rebuiltRequirements.some((requirement) => String(requirement.id) === String(item.requirementId))
        && rebuiltClients.some((client) => String(client.id) === String(item.clientId))),
    ],
  })
}

reconcileRecruitmentLinks()

export const getCandidateById = (id?: string | number | null) =>
  useCandidates.getState().items.find((item) => String(item.id) === String(id ?? ''))

export const getClientById = (id?: string | number | null) =>
  useClients.getState().items.find((item) => String(item.id) === String(id ?? ''))

export const getRequirementById = (id?: string | number | null) =>
  useRequirements.getState().items.find((item) => String(item.id) === String(id ?? ''))

export const getSubmissionById = (id?: string | number | null) =>
  useSubmissions.getState().items.find((item) => String(item.id) === String(id ?? ''))

export const deletedRecordLabel = (id?: string | number | null) =>
  `Record deleted (ID: ${String(id ?? '')})`
