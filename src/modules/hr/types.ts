import type { Entity } from '@/core/types'

export type EmploymentType = 'full_time' | 'part_time' | 'contract' | 'intern' | 'consultant'
export type EmploymentStatus = 'active' | 'probation' | 'notice' | 'on_leave' | 'inactive' | 'terminated'
export type WorkMode = 'office' | 'hybrid' | 'remote'

export interface Employee extends Entity {
  /** True only for explicitly loaded fictional demo records. */
  demoData?: boolean
  employeeNumber: string
  firstName: string
  lastName: string
  preferredName?: string
  workEmail: string
  personalEmail?: string
  phone?: string
  avatarUrl?: string
  jobTitle: string
  departmentId?: string
  managerId?: string
  employmentType: EmploymentType
  employmentStatus: EmploymentStatus
  workMode: WorkMode
  entityId?: string
  country?: string
  workLocation?: string
  joiningDate: string
  probationEndDate?: string
  noticeStartDate?: string
  lastWorkingDate?: string
  notes?: string
  dateOfBirth?: string
  userId?: string
}

export interface Department extends Entity {
  demoData?: boolean
  name: string
  code: string
  headUserId?: string
  active: boolean
  parentDepartmentId?: string
}

export interface WorkLocation extends Entity {
  demoData?: boolean
  name: string
  city: string
  country: string
  address?: string
  active: boolean
}

export interface CompanyEntity extends Entity {
  demoData?: boolean
  name: string
  country: string
  registrationNumber?: string
  active: boolean
}

export interface EmployeeDocument extends Entity {
  employeeId: string
  name: string
  category: 'employment_contract' | 'offer_letter' | 'identity' | 'address_proof' | 'certificate' | 'other'
  fileName?: string
  dataUrl?: string
  uploadedByUserId: string
  confidential: boolean
  notes?: string
}

export interface LeaveType extends Entity {
  name: string
  code: string
  paid: boolean
  annualAllowance: number
  active: boolean
  color: 'green' | 'orange' | 'red' | 'blue' | 'purple' | 'gray' | 'teal'
}

export interface LeaveBalance extends Entity {
  employeeId: string
  leaveTypeId: string
  year: number
  entitlement: number
  used: number
  carriedForward: number
}

export interface LeaveRequest extends Entity {
  employeeId: string
  leaveTypeId: string
  startDate: string
  endDate: string
  reason?: string
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  approverUserId?: string
  decisionByUserId?: string
  decisionDate?: string
  decisionComment?: string
}

export interface AttendanceRecord extends Entity {
  employeeId: string
  date: string
  checkIn?: string
  checkOut?: string
  status: 'present' | 'late' | 'absent' | 'half_day' | 'holiday' | 'remote'
  workingMinutes?: number
  source: 'manual' | 'device' | 'integration'
  notes?: string
}

export interface OnboardingTask extends Entity {
  employeeId: string
  title: string
  category: 'joining' | 'document' | 'it' | 'people' | 'finance'
  ownerUserId?: string
  dueDate?: string
  status: 'pending' | 'in_progress' | 'completed'
  notes?: string
}

export interface OffboardingTask extends Entity {
  employeeId: string
  title: string
  category: 'exit' | 'asset' | 'access' | 'finance' | 'interview'
  ownerUserId?: string
  dueDate?: string
  status: 'pending' | 'in_progress' | 'completed'
  notes?: string
  resignationDate?: string
  lastWorkingDate?: string
  exitInterviewStatus?: 'not_scheduled' | 'scheduled' | 'completed'
}

export interface SalaryRecord extends Entity {
  employeeId: string
  effectiveDate: string
  currency: 'GBP' | 'INR' | 'USD' | 'EUR'
  baseSalary: number
  payFrequency: 'monthly' | 'fortnightly' | 'weekly' | 'annual'
  revisionReason?: string
  bankAccountReference?: string
  bankDetailsSensitive?: boolean
}

export interface PayrollPeriod extends Entity {
  name: string
  startDate: string
  endDate: string
  payDate: string
  status: 'draft' | 'processing' | 'approved' | 'paid' | 'closed'
}

export interface PayrollRecord extends Entity {
  employeeId: string
  periodId: string
  grossPay: number
  deductions: number
  netPay: number
  currency: 'GBP' | 'INR' | 'USD' | 'EUR'
  status: 'draft' | 'approved' | 'paid' | 'held'
}

export interface EmployeeGoal extends Entity {
  employeeId: string
  title: string
  description?: string
  dueDate?: string
  progress: number
  status: 'not_started' | 'in_progress' | 'completed' | 'cancelled'
}

export interface PerformanceReview extends Entity {
  employeeId: string
  reviewerUserId: string
  cycleName: string
  periodStart: string
  periodEnd: string
  status: 'draft' | 'submitted' | 'acknowledged' | 'completed'
  overallRating?: number
  employeeComments?: string
  managerFeedback?: string
}
