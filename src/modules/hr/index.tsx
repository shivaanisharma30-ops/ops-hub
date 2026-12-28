import { UserRound } from 'lucide-react'
import { defineModule } from '@/core/registry'
import { StatCard } from '@/components/ui'
import { useEmployees, useLeaveRequests } from '@/modules/hr/data'
import Overview from '@/modules/hr/pages/Overview'
import Employees from '@/modules/hr/pages/Employees'
import EmployeeProfile from '@/modules/hr/pages/EmployeeProfile'
import Organisation from '@/modules/hr/pages/Organisation'
import Leave from '@/modules/hr/pages/Leave'
import Attendance from '@/modules/hr/pages/Attendance'
import Lifecycle from '@/modules/hr/pages/Lifecycle'
import Documents from '@/modules/hr/pages/Documents'
import Compensation from '@/modules/hr/pages/Compensation'
import Performance from '@/modules/hr/pages/Performance'
import SelfService from '@/modules/hr/pages/SelfService'
import Reports from '@/modules/hr/pages/Reports'
import { ComingSoon } from '@/components/ui'
import RecruitmentLink from '@/modules/hr/components/RecruitmentLink'

export default defineModule({
  id: 'hr',
  name: 'HR',
  description: 'People operations, leave, attendance and employee records',
  icon: UserRound,
  tone: 'purple',
  owner: 'HR',
  section: 'Departments',
  pages: [
    { path: '', label: 'Overview', element: Overview, permission: 'hr.view', group: 'People' },
    { path: 'employees', label: 'Employee Directory', element: Employees, permission: 'hr.employees.view', group: 'People' },
    { path: 'employees/:id', element: EmployeeProfile, permission: 'hr.employees.view' },
    { path: 'organisation', label: 'Organisation Structure', element: Organisation, permission: 'hr.settings.manage', group: 'People' },
    { path: 'departments', label: 'Departments', element: <Organisation initialView="departments" />, permission: 'hr.settings.manage', group: 'People' },
    { path: 'locations', label: 'Work Locations', element: <Organisation initialView="locations" />, permission: 'hr.settings.manage', group: 'People' },
    { path: 'lifecycle', label: 'Employee Lifecycle', element: Lifecycle, permission: 'hr.settings.manage', group: 'People' },
    { path: 'onboarding', label: 'Onboarding', element: <Lifecycle initialView="onboarding" />, permission: 'hr.settings.manage', group: 'People' },
    { path: 'offboarding', label: 'Offboarding', element: <Lifecycle initialView="offboarding" />, permission: 'hr.settings.manage', group: 'People' },

    { path: 'job-openings', label: 'Job Openings', element: <RecruitmentLink area="Job openings" />, permission: 'recruitment.view', group: 'Talent & Recruitment' },
    { path: 'candidates', label: 'Candidates', element: <RecruitmentLink area="Candidates" />, permission: 'recruitment.view', group: 'Talent & Recruitment' },
    { path: 'interviews', label: 'Interviews', element: <RecruitmentLink area="Interviews" />, permission: 'recruitment.view', group: 'Talent & Recruitment' },
    { path: 'offers', label: 'Offer Management', element: <RecruitmentLink area="Offers" />, permission: 'recruitment.salary.view', group: 'Talent & Recruitment' },
    { path: 'offer-rollout', label: 'Offer Rollout', element: <RecruitmentLink area="Offer rollout" />, permission: 'recruitment.salary.view', group: 'Talent & Recruitment' },
    { path: 'joining-management', label: 'Joining Management', element: <RecruitmentLink area="Joining management" />, permission: 'recruitment.view', group: 'Talent & Recruitment' },

    { path: 'payroll', label: 'Payroll Dashboard', element: <ComingSoon feature="Payroll Dashboard" purpose="Review payroll period status, totals and processing exceptions." owner="HR" />, permission: 'hr.salary.view', group: 'Payroll & Benefits' },
    { path: 'salary-structures', label: 'Salary Structures', element: Compensation, permission: 'hr.salary.view', group: 'Payroll & Benefits' },
    { path: 'payroll-processing', label: 'Payroll Processing', element: <ComingSoon feature="Payroll Processing" purpose="Prepare, review and approve payroll records for a payroll period." owner="HR" />, permission: 'hr.payroll.manage', group: 'Payroll & Benefits' },
    { path: 'payslips', label: 'Payslips', element: <ComingSoon feature="Payslips" purpose="Generate and distribute authorised employee payslips." owner="HR" />, permission: 'hr.salary.view', group: 'Payroll & Benefits' },
    { path: 'bonuses-deductions', label: 'Bonuses and Deductions', element: <ComingSoon feature="Bonuses and Deductions" purpose="Manage additional earnings and deductions by payroll period." owner="HR" />, permission: 'hr.payroll.manage', group: 'Payroll & Benefits' },
    { path: 'benefits', label: 'Benefits', element: <ComingSoon feature="Benefits" purpose="Configure employee benefit plans and enrolments." owner="HR" />, permission: 'hr.settings.manage', group: 'Payroll & Benefits' },

    { path: 'attendance', label: 'Attendance', element: Attendance, permission: 'hr.attendance.manage', group: 'Time & Attendance' },
    { path: 'check-in-out', label: 'Check-in / Check-out', element: Attendance, permission: 'hr.attendance.manage', group: 'Time & Attendance' },
    { path: 'shifts', label: 'Shifts', element: <ComingSoon feature="Shifts" purpose="Configure work shifts, rotas and employee shift assignments." owner="HR" />, permission: 'hr.attendance.manage', group: 'Time & Attendance' },
    { path: 'leave', label: 'Leave Management', element: Leave, permission: 'hr.leave.manage', group: 'Time & Attendance' },
    { path: 'holiday-calendar', label: 'Holiday Calendar', element: <Leave initialView="calendar" />, permission: 'hr.leave.manage', group: 'Time & Attendance' },
    { path: 'attendance-reports', label: 'Attendance Reports', element: Reports, permission: 'hr.reports.view', group: 'Time & Attendance' },

    { path: 'documents', label: 'Employee Documents', element: Documents, permission: 'hr.documents.manage', group: 'Documents & Policies' },
    { path: 'contracts', label: 'Employment Contracts', element: <ComingSoon feature="Employment Contracts" purpose="Manage contract templates, signatures and employee contract history." owner="HR" />, permission: 'hr.documents.manage', group: 'Documents & Policies' },
    { path: 'policies', label: 'HR Policies', element: <ComingSoon feature="HR Policies" purpose="Publish and version HR policies for employee acknowledgement." owner="HR" />, permission: 'hr.settings.manage', group: 'Documents & Policies' },
    { path: 'handbook', label: 'Employee Handbook', element: <ComingSoon feature="Employee Handbook" purpose="Maintain the employee handbook and acknowledgement status." owner="HR" />, permission: 'hr.settings.manage', group: 'Documents & Policies' },
    { path: 'acknowledgements', label: 'Policy Acknowledgements', element: <ComingSoon feature="Policy Acknowledgements" purpose="Track policy assignments and employee acknowledgements." owner="HR" />, permission: 'hr.settings.manage', group: 'Documents & Policies' },
    { path: 'document-expiry', label: 'Document Expiry Tracking', element: <ComingSoon feature="Document Expiry Tracking" purpose="Track expiration dates and upcoming renewals for employee documents." owner="HR" />, permission: 'hr.documents.manage', group: 'Documents & Policies' },

    { path: 'performance', label: 'Performance Reviews', element: <Performance initialView="reviews" />, permission: 'hr.settings.manage', group: 'Performance & Development' },
    { path: 'goals', label: 'Goals and Objectives', element: <Performance initialView="goals" />, permission: 'hr.settings.manage', group: 'Performance & Development' },
    { path: 'feedback', label: 'Feedback', element: <ComingSoon feature="Employee Feedback" purpose="Collect continuous manager and peer feedback." owner="HR" />, permission: 'hr.settings.manage', group: 'Performance & Development' },
    { path: 'training', label: 'Training and Development', element: <ComingSoon feature="Training and Development" purpose="Plan learning activities and track employee development." owner="HR" />, permission: 'hr.settings.manage', group: 'Performance & Development' },

    { path: 'self-service', label: 'My Profile', element: SelfService, permission: 'hr.view', group: 'Employee Self-Service' },
    { path: 'my-documents', label: 'My Documents', element: <ComingSoon feature="My Documents" purpose="Access only documents assigned to the signed-in employee." owner="HR" />, permission: 'hr.view', group: 'Employee Self-Service' },
    { path: 'my-leave', label: 'My Leave', element: <Leave initialView="requests" />, permission: 'hr.view', group: 'Employee Self-Service' },
    { path: 'my-attendance', label: 'My Attendance', element: <ComingSoon feature="My Attendance" purpose="View personal attendance history and working-time summaries." owner="HR" />, permission: 'hr.view', group: 'Employee Self-Service' },
    { path: 'my-payslips', label: 'My Payslips', element: <ComingSoon feature="My Payslips" purpose="View payslips permitted for the current employee." owner="HR" />, permission: 'hr.view', group: 'Employee Self-Service' },
    { path: 'my-requests', label: 'My Requests', element: <Leave initialView="requests" />, permission: 'hr.view', group: 'Employee Self-Service' },

    { path: 'headcount', label: 'Headcount', element: Reports, permission: 'hr.reports.view', group: 'HR Analytics' },
    { path: 'turnover', label: 'Employee Turnover', element: <ComingSoon feature="Employee Turnover" purpose="Analyse employee exits and turnover trends over time." owner="HR" />, permission: 'hr.reports.view', group: 'HR Analytics' },
    { path: 'recruitment-reports', label: 'Recruitment Reports', element: <RecruitmentLink area="Recruitment reports" />, permission: 'hr.reports.view', group: 'HR Analytics' },
    { path: 'payroll-reports', label: 'Payroll Reports', element: <ComingSoon feature="Payroll Reports" purpose="Review payroll totals and period comparisons." owner="HR" />, permission: 'hr.reports.view', group: 'HR Analytics' },
    { path: 'leave-reports', label: 'Leave Reports', element: Reports, permission: 'hr.reports.view', group: 'HR Analytics' },
    { path: 'reports', label: 'Attendance Reports', element: Reports, permission: 'hr.reports.view', group: 'HR Analytics' },

    { path: 'hr-settings', label: 'HR Settings', element: <ComingSoon feature="HR Settings" purpose="Configure HR-wide defaults and employee lifecycle settings." owner="HR" />, permission: 'hr.settings.manage', group: 'HR Administration' },
    { path: 'leave-types', label: 'Leave Types', element: <Leave initialView="types" />, permission: 'hr.settings.manage', group: 'HR Administration' },
    { path: 'approval-workflows', label: 'Approval Workflows', element: <ComingSoon feature="Approval Workflows" purpose="Configure leave and people approval routing." owner="HR" />, permission: 'hr.settings.manage', group: 'HR Administration' },
    { path: 'employment-types', label: 'Employment Types', element: <ComingSoon feature="Employment Types" purpose="Configure employment-type labels and rules." owner="HR" />, permission: 'hr.settings.manage', group: 'HR Administration' },
    { path: 'payroll-settings', label: 'Payroll Settings', element: <ComingSoon feature="Payroll Settings" purpose="Configure payroll periods, currencies and payroll access." owner="HR" />, permission: 'hr.payroll.manage', group: 'HR Administration' },
    { path: 'company-entities', label: 'Company Entities', element: <Organisation initialView="entities" />, permission: 'hr.settings.manage', group: 'HR Administration' },
    { path: 'permissions', label: 'Permissions', element: <ComingSoon feature="HR Permissions" purpose="Review role permissions for employee, salary and document access." owner="HR" />, permission: 'hr.settings.manage', group: 'HR Administration' },
  ],
  permissions: {
    hr_admin: ['hr.*'],
    management: [
      'hr.view',
      'hr.employees.view',
      'hr.leave.approve',
      'hr.leave.manage',
      'hr.attendance.manage',
      'hr.salary.view',
      'hr.reports.view',
      'hr.documents.sensitive.view',
    ],
    ops: ['hr.view', 'hr.employees.view', 'hr.leave.manage', 'hr.attendance.manage'],
  },
  HomeWidget: function HrHomeWidget() {
    const employees = useEmployees((state) => state.items)
    const requests = useLeaveRequests((state) => state.items)
    const active = employees.filter((employee) => employee.employmentStatus !== 'inactive' && employee.employmentStatus !== 'terminated').length
    const pending = requests.filter((request) => request.status === 'pending').length
    return (
      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Active employees" value={active} tone="green" />
        <StatCard label="Pending leave" value={pending} tone="orange" />
      </div>
    )
  },
})
