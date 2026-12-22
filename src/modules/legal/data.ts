import type { Entity, StatusOption } from '@/core/types'
import { createCollection, seedItem } from '@/core/store/createCollection'
import { daysFromToday } from '@/core/utils'

export type ContractType =
  | 'customer'
  | 'vendor'
  | 'employment'
  | 'nda'
  | 'partnership'
  | 'other'
  | 'msa'
  | 'sow'
  | 'dpa'
  | 'consultant'

export type ContractStatus =
  | 'draft'
  | 'legal_review'
  | 'pending_approval'
  | 'approved'
  | 'out_for_signature'
  | 'partially_signed'
  | 'active'
  | 'expiring_soon'
  | 'renewed'
  | 'expired'
  | 'terminated'
  | 'rejected'
  | 'archived'

export interface Contract extends Entity {
  title: string
  party: string
  contractType: ContractType
  ownerId: string
  status: ContractStatus
  startDate?: string
  endDate?: string
  renewalDate?: string
  documentUrl?: string
  notes?: string
  contractNumber?: string
  counterpartyId?: string
  entity?: 'derisk360_uk' | 'thegen_ai_india' | 'other'
  departmentId?: 'executive' | 'recruitment' | 'finance' | 'hr' | 'legal' | 'other'
  value?: number
  currency?: 'GBP' | 'INR' | 'USD' | 'EUR'
  noticePeriodDays?: number
  autoRenew?: boolean
  renewalTermMonths?: number
  governingLaw?: string
  confidential?: boolean
  parentContractId?: string
  templateId?: string
  body?: string
  tags?: string[]
  signedDate?: string
}

export interface Counterparty extends Entity {
  name: string
  legalName?: string
  kind: 'client' | 'vendor' | 'partner' | 'employee' | 'other'
  country?: string
  registrationNo?: string
  contactName?: string
  contactEmail?: string
  notes?: string
}

export interface ContractRequest extends Entity {
  title: string
  contractType: ContractType
  counterpartyName: string
  requesterId: string
  departmentId: 'executive' | 'recruitment' | 'finance' | 'hr' | 'legal' | 'other'
  neededBy: string
  value?: number
  currency?: 'GBP' | 'INR' | 'USD' | 'EUR'
  details: string
  status: 'new' | 'in_progress' | 'converted' | 'declined'
  contractId?: string
}

export interface TemplateQuestion {
  key: string
  label: string
  type: 'text' | 'date' | 'number' | 'select'
  options?: string[]
  required: boolean
}

export interface ContractTemplate extends Entity {
  name: string
  contractType: ContractType
  body: string
  questions: TemplateQuestion[]
  active: boolean
  sampleOnly: boolean
}

export interface Clause extends Entity {
  title: string
  category:
    | 'confidentiality'
    | 'liability'
    | 'termination'
    | 'payment'
    | 'IP'
    | 'data protection'
    | 'governing law'
  body: string
  isFallback: boolean
  notes?: string
}

export interface ApprovalPolicyConditions {
  contractTypes?: string[]
  minValue?: number
  currency?: string
  confidential?: boolean
}

export interface ContractApprovalPolicy extends Entity {
  name: string
  conditions: ApprovalPolicyConditions
  approverIds: string[]
}

export interface LegalApproval extends Entity {
  contractId: string
  approverId: string
  step: number
  workflowId?: string
  requestedById?: string
  requestComment?: string
  legacyApprovalId?: string
  status: 'pending' | 'approved' | 'rejected' | 'changes_requested'
  comment?: string
  decisionComment?: string
  decidedById?: string
  decidedAt?: string
}

export interface ContractSignatory extends Entity {
  contractId: string
  employeeId?: string
  userId?: string
  name: string
  email: string
  internal: boolean
  order: number
  status: 'pending' | 'sent' | 'viewed' | 'signed' | 'declined' | 'voided'
  signedDate?: string
  providerRecipientId?: string
  providerStatus?: string
  signatureRequestId?: string
}

export interface ContractComment extends Entity {
  contractId: string
  parentId?: string
  authorId: string
  body: string
  mentions: string[]
  internalOnly: boolean
  resolved: boolean
}

export interface ContractObligation extends Entity {
  contractId: string
  description: string
  ownerId: string
  dueDate: string
  recurrence: 'none' | 'monthly' | 'quarterly' | 'yearly'
  status: 'open' | 'done'
}

export interface ContractVersion extends Entity {
  contractId: string
  versionNo: number
  body?: string
  documentUrl?: string
  changeSummary: string
  authorId: string
}

export interface Policy extends Entity {
  title: string
  category:
    | 'employment'
    | 'data_protection'
    | 'security'
    | 'conduct'
    | 'finance'
    | 'health_safety'
    | 'other'
  ownerId: string
  status: 'draft' | 'review' | 'approved' | 'active' | 'revision' | 'archived'
  effectiveDate?: string
  reviewDate?: string
  documentUrl?: string
  notes?: string
}

export const CONTRACT_STATUS: StatusOption[] = [
  { value: 'draft', label: 'Draft', tone: 'gray' },
  { value: 'legal_review', label: 'Legal review', tone: 'purple' },
  { value: 'pending_approval', label: 'Pending approval', tone: 'purple' },
  { value: 'approved', label: 'Approved', tone: 'blue' },
  { value: 'out_for_signature', label: 'Out for signature', tone: 'blue' },
  { value: 'partially_signed', label: 'Partially signed', tone: 'orange' },
  { value: 'active', label: 'Active', tone: 'green' },
  { value: 'expiring_soon', label: 'Expiring soon', tone: 'orange' },
  { value: 'renewed', label: 'Renewed', tone: 'green' },
  { value: 'expired', label: 'Expired', tone: 'red' },
  { value: 'terminated', label: 'Terminated', tone: 'gray' },
  { value: 'rejected', label: 'Rejected', tone: 'red' },
  { value: 'archived', label: 'Archived', tone: 'gray' },
]

export const POLICY_STATUS: StatusOption[] = [
  { value: 'draft', label: 'Draft', tone: 'gray' },
  { value: 'review', label: 'In review', tone: 'purple' },
  { value: 'approved', label: 'Approved', tone: 'blue' },
  { value: 'active', label: 'Active', tone: 'green' },
  { value: 'revision', label: 'Revision due', tone: 'orange' },
  { value: 'archived', label: 'Archived', tone: 'gray' },
]

const masterMsa = seedItem<Contract>({
  title: 'Master Services Agreement',
  party: 'Acme Bank',
  contractType: 'msa',
  ownerId: 'u-muskan',
  status: 'active',
  startDate: daysFromToday(-180),
  endDate: daysFromToday(185),
  renewalDate: daysFromToday(155),
  contractNumber: 'LEG-2026-0001',
  entity: 'derisk360_uk',
  departmentId: 'executive',
  value: 120000,
  currency: 'GBP',
  noticePeriodDays: 90,
  renewalTermMonths: 12,
  governingLaw: 'England and Wales',
  signedDate: daysFromToday(-180),
  tags: ['banking', 'master agreement'],
})

export const useContracts = createCollection<Contract>('legal.contracts', [
  masterMsa,
  seedItem<Contract>({
    title: 'Cloud Hosting Agreement',
    party: 'Northstar Cloud',
    contractType: 'vendor',
    ownerId: 'u-shivani',
    status: 'legal_review',
    endDate: daysFromToday(30),
    contractNumber: 'LEG-2026-0002',
    entity: 'derisk360_uk',
    departmentId: 'other',
    value: 24000,
    currency: 'GBP',
    noticePeriodDays: 30,
    governingLaw: 'England and Wales',
    tags: ['cloud', 'hosting'],
  }),
  seedItem<Contract>({
    title: 'Mutual NDA',
    party: 'Beta Insurance',
    contractType: 'nda',
    ownerId: 'u-muskan',
    status: 'out_for_signature',
    startDate: daysFromToday(-2),
    endDate: daysFromToday(363),
    contractNumber: 'LEG-2026-0003',
    entity: 'derisk360_uk',
    departmentId: 'legal',
    governingLaw: 'England and Wales',
    signedDate: daysFromToday(-2),
    tags: ['confidentiality'],
  }),
  seedItem<Contract>({
    title: 'Acme Bank SOW 01 - Operations',
    party: 'Acme Bank',
    contractType: 'sow',
    ownerId: 'u-muskan',
    status: 'active',
    startDate: daysFromToday(-90),
    endDate: daysFromToday(275),
    contractNumber: 'LEG-2026-0004',
    parentContractId: masterMsa.id,
    entity: 'derisk360_uk',
    departmentId: 'executive',
    value: 45000,
    currency: 'GBP',
    signedDate: daysFromToday(-90),
    tags: ['operations'],
  }),
  seedItem<Contract>({
    title: 'Acme Bank SOW 02 - Support',
    party: 'Acme Bank',
    contractType: 'sow',
    ownerId: 'u-muskan',
    status: 'active',
    startDate: daysFromToday(-45),
    endDate: daysFromToday(320),
    contractNumber: 'LEG-2026-0005',
    parentContractId: masterMsa.id,
    entity: 'derisk360_uk',
    departmentId: 'executive',
    value: 18000,
    currency: 'GBP',
    signedDate: daysFromToday(-45),
    tags: ['support'],
  }),
  seedItem<Contract>({
    title: 'Data Centre Colocation Agreement',
    party: 'Northstar Cloud',
    contractType: 'vendor',
    ownerId: 'u-shivani',
    status: 'expiring_soon',
    startDate: daysFromToday(-325),
    endDate: daysFromToday(40),
    renewalDate: daysFromToday(40),
    contractNumber: 'LEG-2026-0006',
    entity: 'thegen_ai_india',
    departmentId: 'other',
    value: 1800000,
    currency: 'INR',
    noticePeriodDays: 30,
    autoRenew: true,
    renewalTermMonths: 12,
    governingLaw: 'India',
    signedDate: daysFromToday(-325),
    tags: ['auto-renew', 'colocation'],
  }),
  seedItem<Contract>({
    title: 'Legacy Mutual NDA',
    party: 'Beta Insurance',
    contractType: 'nda',
    ownerId: 'u-muskan',
    status: 'expired',
    startDate: daysFromToday(-400),
    endDate: daysFromToday(-35),
    contractNumber: 'LEG-2026-0007',
    entity: 'derisk360_uk',
    departmentId: 'legal',
    signedDate: daysFromToday(-400),
    tags: ['expired'],
  }),
  seedItem<Contract>({
    title: 'Consulting Services Agreement',
    party: 'Riya Consulting',
    contractType: 'consultant',
    ownerId: 'u-muskan',
    status: 'partially_signed',
    startDate: daysFromToday(-4),
    endDate: daysFromToday(361),
    contractNumber: 'LEG-2026-0008',
    entity: 'thegen_ai_india',
    departmentId: 'other',
    value: 750000,
    currency: 'INR',
    governingLaw: 'India',
    tags: ['consulting'],
  }),
  seedItem<Contract>({
    title: 'Data Processing Addendum',
    party: 'Acme Bank',
    contractType: 'dpa',
    ownerId: 'u-muskan',
    status: 'pending_approval',
    startDate: daysFromToday(5),
    endDate: daysFromToday(370),
    contractNumber: 'LEG-2026-0009',
    parentContractId: masterMsa.id,
    entity: 'derisk360_uk',
    departmentId: 'legal',
    confidential: true,
    governingLaw: 'England and Wales',
    tags: ['data protection'],
  }),
  seedItem<Contract>({
    title: 'Employment Agreement - Product Lead',
    party: 'Aarav Mehta',
    contractType: 'employment',
    ownerId: 'u-muskan',
    status: 'approved',
    startDate: daysFromToday(15),
    endDate: daysFromToday(380),
    contractNumber: 'LEG-2026-0010',
    entity: 'thegen_ai_india',
    departmentId: 'hr',
    confidential: true,
    value: 4200000,
    currency: 'INR',
    governingLaw: 'India',
    tags: ['employment', 'confidential'],
  }),
  seedItem<Contract>({
    title: 'Digital Campaign Services',
    party: 'Brightside Media',
    contractType: 'customer',
    ownerId: 'u-shivani',
    status: 'rejected',
    contractNumber: 'LEG-2026-0011',
    entity: 'derisk360_uk',
    departmentId: 'executive',
    value: 28000,
    currency: 'GBP',
    tags: ['marketing'],
  }),
  seedItem<Contract>({
    title: 'Manchester Office Lease Renewal',
    party: 'Westgate Properties',
    contractType: 'vendor',
    ownerId: 'u-kritika',
    status: 'renewed',
    startDate: daysFromToday(-60),
    endDate: daysFromToday(305),
    contractNumber: 'LEG-2026-0012',
    entity: 'derisk360_uk',
    departmentId: 'finance',
    value: 65000,
    currency: 'GBP',
    signedDate: daysFromToday(-60),
    tags: ['property', 'renewal'],
  }),
  seedItem<Contract>({
    title: 'Regional Reseller Agreement',
    party: 'Delta Distribution',
    contractType: 'partnership',
    ownerId: 'u-muskan',
    status: 'terminated',
    startDate: daysFromToday(-600),
    endDate: daysFromToday(-20),
    contractNumber: 'LEG-2026-0013',
    entity: 'other',
    departmentId: 'other',
    governingLaw: 'England and Wales',
  }),
  seedItem<Contract>({
    title: 'Analytics Platform Subscription',
    party: 'MetricWorks',
    contractType: 'vendor',
    ownerId: 'u-shivani',
    status: 'archived',
    startDate: daysFromToday(-200),
    endDate: daysFromToday(165),
    contractNumber: 'LEG-2026-0014',
    entity: 'derisk360_uk',
    departmentId: 'finance',
    value: 9500,
    currency: 'USD',
    tags: ['analytics'],
  }),
  seedItem<Contract>({
    title: 'Conference Venue Agreement',
    party: 'City Events Ltd',
    contractType: 'other',
    ownerId: 'u-soundarya',
    status: 'draft',
    startDate: daysFromToday(60),
    endDate: daysFromToday(62),
    contractNumber: 'LEG-2026-0015',
    entity: 'derisk360_uk',
    departmentId: 'recruitment',
    value: 3500,
    currency: 'GBP',
    tags: ['events'],
  }),
])

export const useCounterparties = createCollection<Counterparty>('legal.counterparties', [
  seedItem<Counterparty>({
    name: 'Acme Bank',
    legalName: 'Acme Bank plc',
    kind: 'client',
    country: 'United Kingdom',
    contactName: 'Alex Turner',
    contactEmail: 'alex.turner@example.com',
  }),
  seedItem<Counterparty>({
    name: 'Northstar Cloud',
    legalName: 'Northstar Cloud Services Ltd',
    kind: 'vendor',
    country: 'United Kingdom',
    contactName: 'Morgan Lee',
    contactEmail: 'morgan.lee@example.com',
  }),
  seedItem<Counterparty>({
    name: 'Beta Insurance',
    legalName: 'Beta Insurance Group',
    kind: 'client',
    country: 'United Kingdom',
  }),
  seedItem<Counterparty>({
    name: 'Brightside Media',
    kind: 'vendor',
    country: 'United Kingdom',
  }),
  seedItem<Counterparty>({
    name: 'Delta Distribution',
    kind: 'partner',
    country: 'India',
  }),
])

export const useContractRequests = createCollection<ContractRequest>('legal.requests', [
  seedItem<ContractRequest>({
    title: 'New customer onboarding MSA',
    contractType: 'msa',
    counterpartyName: 'Harbour Finance',
    requesterId: 'u-shivani',
    departmentId: 'executive',
    neededBy: daysFromToday(21),
    value: 80000,
    currency: 'GBP',
    details: 'Prepare an MSA for the new customer onboarding programme.',
    status: 'new',
  }),
  seedItem<ContractRequest>({
    title: 'Recruitment platform DPA',
    contractType: 'dpa',
    counterpartyName: 'Talent Orbit',
    requesterId: 'u-soundarya',
    departmentId: 'recruitment',
    neededBy: daysFromToday(35),
    details: 'Review data processing terms before the platform launch.',
    status: 'in_progress',
  }),
  seedItem<ContractRequest>({
    title: 'Consultant engagement',
    contractType: 'consultant',
    counterpartyName: 'Anika Rao',
    requesterId: 'u-muskan',
    departmentId: 'legal',
    neededBy: daysFromToday(14),
    value: 12500,
    currency: 'USD',
    details: 'Draft a short consulting agreement for a specialist engagement.',
    status: 'converted',
  }),
])

const samplePrefix = 'SAMPLE TEXT: have Legal review before use'

export const useContractTemplates = createCollection<ContractTemplate>('legal.templates', [
  seedItem<ContractTemplate>({
    name: 'Mutual NDA',
    contractType: 'nda',
    body: `${samplePrefix}\n\n{{party_a}} and {{party_b}} agree to protect confidential information shared for {{purpose}}.`,
    questions: [
      { key: 'party_a', label: 'First party', type: 'text', required: true },
      { key: 'party_b', label: 'Second party', type: 'text', required: true },
      { key: 'purpose', label: 'Purpose', type: 'text', required: true },
    ],
    active: true,
    sampleOnly: true,
  }),
  seedItem<ContractTemplate>({
    name: 'One-way NDA',
    contractType: 'nda',
    body: `${samplePrefix}\n\n{{disclosing_party}} discloses information to {{receiving_party}} solely for {{purpose}}.`,
    questions: [
      { key: 'disclosing_party', label: 'Disclosing party', type: 'text', required: true },
      { key: 'receiving_party', label: 'Receiving party', type: 'text', required: true },
      { key: 'purpose', label: 'Purpose', type: 'text', required: true },
    ],
    active: true,
    sampleOnly: true,
  }),
  seedItem<ContractTemplate>({
    name: 'Master Services Agreement',
    contractType: 'msa',
    body: `${samplePrefix}\n\nThis agreement is between {{company}} and {{counterparty}}. Services commence on {{start_date}}.`,
    questions: [
      { key: 'company', label: 'Company', type: 'text', required: true },
      { key: 'counterparty', label: 'Counterparty', type: 'text', required: true },
      { key: 'start_date', label: 'Start date', type: 'date', required: true },
    ],
    active: true,
    sampleOnly: true,
  }),
  seedItem<ContractTemplate>({
    name: 'Statement of Work',
    contractType: 'sow',
    body: `${samplePrefix}\n\n{{supplier}} will provide {{services}} for {{customer}} from {{start_date}}.`,
    questions: [
      { key: 'supplier', label: 'Supplier', type: 'text', required: true },
      { key: 'services', label: 'Services', type: 'text', required: true },
      { key: 'customer', label: 'Customer', type: 'text', required: true },
      { key: 'start_date', label: 'Start date', type: 'date', required: true },
    ],
    active: true,
    sampleOnly: true,
  }),
  seedItem<ContractTemplate>({
    name: 'Consultant Agreement',
    contractType: 'consultant',
    body: `${samplePrefix}\n\n{{consultant}} will provide {{services}} to {{company}} for {{fee}}.`,
    questions: [
      { key: 'consultant', label: 'Consultant', type: 'text', required: true },
      { key: 'services', label: 'Services', type: 'text', required: true },
      { key: 'company', label: 'Company', type: 'text', required: true },
      { key: 'fee', label: 'Fee', type: 'number', required: true },
    ],
    active: true,
    sampleOnly: true,
  }),
])

export const useContractClauses = createCollection<Clause>('legal.clauses', [
  seedItem<Clause>({ title: 'Mutual confidentiality', category: 'confidentiality', body: 'Each party will protect confidential information with reasonable care.', isFallback: true }),
  seedItem<Clause>({ title: 'Permitted disclosure', category: 'confidentiality', body: 'Confidential information may be shared with professional advisers bound by confidentiality.', isFallback: true }),
  seedItem<Clause>({ title: 'Liability cap', category: 'liability', body: 'Aggregate liability is limited to fees paid in the preceding twelve months, except where prohibited by law.', isFallback: true }),
  seedItem<Clause>({ title: 'Excluded losses', category: 'liability', body: 'Neither party is liable for indirect or consequential loss, subject to applicable law.', isFallback: true }),
  seedItem<Clause>({ title: 'Termination for cause', category: 'termination', body: 'Either party may terminate for material breach not remedied within thirty days of notice.', isFallback: true }),
  seedItem<Clause>({ title: 'Termination for convenience', category: 'termination', body: 'A party may terminate for convenience on written notice as agreed in the order form.', isFallback: false }),
  seedItem<Clause>({ title: 'Payment terms', category: 'payment', body: 'Undisputed invoices are payable within thirty days of receipt.', isFallback: true }),
  seedItem<Clause>({ title: 'Intellectual property', category: 'IP', body: 'Each party retains ownership of its pre-existing intellectual property.', isFallback: true }),
  seedItem<Clause>({ title: 'Data protection', category: 'data protection', body: 'Each party will comply with applicable data protection laws when processing personal data.', isFallback: true }),
  seedItem<Clause>({ title: 'Governing law', category: 'governing law', body: 'This agreement is governed by the laws of {{jurisdiction}}.', isFallback: true }),
])

export const useContractApprovalPolicies = createCollection<ContractApprovalPolicy>(
  'legal.approvalPolicies',
  [
    seedItem<ContractApprovalPolicy>({
      name: 'High-value contracts',
      conditions: { minValue: 50000, currency: 'GBP' },
      approverIds: ['u-muskan', 'u-ceo'],
    }),
    seedItem<ContractApprovalPolicy>({
      name: 'Confidential and employment agreements',
      conditions: { contractTypes: ['employment'], confidential: true },
      approverIds: ['u-muskan'],
    }),
  ],
)

export const useLegalApprovals = createCollection<LegalApproval>('legal.approvals', [])
export const useContractSignatories = createCollection<ContractSignatory>('legal.signatories', [])
export const useContractComments = createCollection<ContractComment>('legal.comments', [])
export const useContractObligations = createCollection<ContractObligation>('legal.obligations', [])
export const useContractVersions = createCollection<ContractVersion>('legal.versions', [])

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
