import { createCollection } from '@/core/store/createCollection'
import type {
  AttendanceRecord,
  CompanyEntity,
  Department,
  Employee,
  EmployeeDocument,
  EmployeeGoal,
  LeaveBalance,
  LeaveRequest,
  LeaveType,
  OffboardingTask,
  OnboardingTask,
  PayrollPeriod,
  PayrollRecord,
  PerformanceReview,
  SalaryRecord,
  WorkLocation,
} from '@/modules/hr/types'

export const useEmployees = createCollection<Employee>('hr.employees', [])
export const useDepartments = createCollection<Department>('hr.departments', [])
export const useLocations = createCollection<WorkLocation>('hr.locations', [])
export const useEntities = createCollection<CompanyEntity>('hr.entities', [])
export const useDocuments = createCollection<EmployeeDocument>('hr.documents', [])
export const useLeaveTypes = createCollection<LeaveType>('hr.leaveTypes', [])
export const useLeaveBalances = createCollection<LeaveBalance>('hr.leaveBalances', [])
export const useLeaveRequests = createCollection<LeaveRequest>('hr.leaveRequests', [])
export const useAttendance = createCollection<AttendanceRecord>('hr.attendance', [])
export const useOnboardingTasks = createCollection<OnboardingTask>('hr.onboardingTasks', [])
export const useOffboardingTasks = createCollection<OffboardingTask>('hr.offboardingTasks', [])
export const useSalaryRecords = createCollection<SalaryRecord>('hr.salaryRecords', [])
export const usePayrollPeriods = createCollection<PayrollPeriod>('hr.payrollPeriods', [])
export const usePayrollRecords = createCollection<PayrollRecord>('hr.payrollRecords', [])
export const useGoals = createCollection<EmployeeGoal>('hr.goals', [])
export const usePerformanceReviews = createCollection<PerformanceReview>('hr.performanceReviews', [])
