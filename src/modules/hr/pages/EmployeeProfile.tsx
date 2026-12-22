import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Badge, Board, Card, EmptyState } from '@/components/ui'
import { useCan } from '@/core/auth/authStore'
import { formatDate } from '@/core/utils'
import {
  useAttendance,
  useDepartments,
  useDocuments,
  useEmployees,
  useLeaveRequests,
  useLocations,
  useOnboardingTasks,
  useOffboardingTasks,
  useSalaryRecords,
  useGoals,
  usePerformanceReviews,
} from '@/modules/hr/data'
import { formatMoney } from '@/core/utils'

export default function EmployeeProfile() {
  const { id } = useParams()
  const employees = useEmployees((s) => s.items)
  const employee = employees.find((item) => item.id === id)
  const departments = useDepartments((s) => s.items)
  const locations = useLocations((s) => s.items)
  const leaves = useLeaveRequests((s) => s.items)
  const attendance = useAttendance((s) => s.items)
  const documents = useDocuments((s) => s.items)
  const onboarding = useOnboardingTasks((s) => s.items)
  const offboarding = useOffboardingTasks((s) => s.items)
  const salaryRecords = useSalaryRecords((s) => s.items)
  const goals = useGoals((s) => s.items)
  const performanceReviews = usePerformanceReviews((s) => s.items)
  const canSensitive = useCan('hr.documents.sensitive.view')
  const canViewSalary = useCan('hr.salary.view')
  const [tab, setTab] = useState('Personal')
  const tabs = ['Overview', 'Personal', 'Employment', 'Organisation', 'Documents', 'Leave', 'Attendance', 'Compensation', 'Performance', 'Activity']

  if (!employee) return <EmptyState title="Employee not found" description="The employee record may have been removed." />

  const manager = employees.find((item) => item.id === employee.managerId)
  const department = departments.find((item) => item.id === employee.departmentId)
  const location = locations.find((item) => item.id === employee.workLocation)
  const data = [
    ['Preferred name', employee.preferredName || '—'],
    ['Work email', employee.workEmail],
    ['Personal email', employee.personalEmail || '—'],
    ['Phone', employee.phone || '—'],
    ['Country', employee.country || '—'],
  ]

  return (
    <div className="space-y-4">
      <Card padded>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-lg font-semibold text-ink-900">{employee.preferredName || `${employee.firstName} ${employee.lastName}`}</p>
            <p className="text-sm text-ink-500">{employee.employeeNumber} · {employee.jobTitle}</p>
          </div>
          <Badge tone={employee.employmentStatus === 'active' ? 'green' : employee.employmentStatus === 'notice' ? 'red' : 'orange'}>
            {employee.employmentStatus.replace('_', ' ')}
          </Badge>
        </div>
      </Card>
      <div className="flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((item) => (
          <button key={item} onClick={() => setTab(item)} className={`border-b-2 px-3 py-2 text-sm ${tab === item ? 'border-brand-600 text-brand-700' : 'border-transparent text-ink-500'}`}>{item}</button>
        ))}
      </div>

      {tab === 'Overview' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card title="Employment"><p className="text-sm font-medium">{employee.jobTitle}</p><p className="mt-1 text-xs text-ink-400">{department?.name || 'No department'} · {employee.workMode}</p></Card>
          <Card title="Reporting"><p className="text-sm">{manager ? `${manager.firstName} ${manager.lastName}` : 'No reporting manager'}</p></Card>
          <Card title="Documents & activity"><p className="text-sm">{documents.filter((item) => item.employeeId === employee.id).length} documents · {onboarding.filter((item) => item.employeeId === employee.id).length + offboarding.filter((item) => item.employeeId === employee.id).length} lifecycle tasks</p></Card>
        </div>
      )}
      {(tab === 'Personal' || tab === 'Employment' || tab === 'Organisation') && (
        <Card title={`${tab} information`}>
          <dl className="grid gap-4 sm:grid-cols-2">
            {(tab === 'Personal' ? data : tab === 'Employment' ? [
              ['Employee ID', employee.employeeNumber],
              ['Employment type', employee.employmentType.replace('_', ' ')],
              ['Employment status', employee.employmentStatus.replace('_', ' ')],
              ['Work mode', employee.workMode],
              ['Joining date', formatDate(employee.joiningDate)],
              ['Probation end', formatDate(employee.probationEndDate)],
              ['Notice start', formatDate(employee.noticeStartDate)],
              ['Last working date', formatDate(employee.lastWorkingDate)],
            ] : [
              ['Department', department?.name || '—'],
              ['Reporting manager', manager ? `${manager.firstName} ${manager.lastName}` : '—'],
              ['Company entity', employee.entityId || '—'],
              ['Location', location?.name || employee.workLocation || '—'],
              ['Country', employee.country || '—'],
            ]).map(([label, value]) => (
              <div key={label}><dt className="text-xs text-ink-400">{label}</dt><dd className="mt-1 text-sm font-medium">{value}</dd></div>
            ))}
          </dl>
        </Card>
      )}
      {tab === 'Documents' && (
        <Card title="Employee documents">
          {documents.filter((item) => item.employeeId === employee.id && (canSensitive || !item.confidential)).length === 0
            ? <EmptyState title="No permitted documents" />
            : <Board rows={documents.filter((item) => item.employeeId === employee.id && (canSensitive || !item.confidential))}
                title={(document) => document.name} titleHeader="Document"
                columns={[
                  { key: 'category', header: 'Category', render: (document) => document.category.replace('_', ' ') },
                  { key: 'sensitive', header: 'Access', render: (document) => <Badge tone={document.confidential ? 'red' : 'green'}>{document.confidential ? 'Restricted' : 'Permitted'}</Badge> },
                  { key: 'date', header: 'Uploaded', type: 'date', value: (document) => document.createdAt.slice(0, 10), noOverdue: true },
                ]} />}
        </Card>
      )}
      {tab === 'Leave' && (
        <Board rows={leaves.filter((item) => item.employeeId === employee.id)}
          title={(leave) => leave.reason || 'Leave request'} titleHeader="Request"
          columns={[
            { key: 'start', header: 'Start', type: 'date', value: (leave) => leave.startDate, noOverdue: true },
            { key: 'end', header: 'End', type: 'date', value: (leave) => leave.endDate, noOverdue: true },
            { key: 'status', header: 'Status', type: 'status', value: (leave) => leave.status, options: [
              { value: 'pending', label: 'Pending', tone: 'orange' }, { value: 'approved', label: 'Approved', tone: 'green' },
              { value: 'rejected', label: 'Rejected', tone: 'red' }, { value: 'cancelled', label: 'Cancelled', tone: 'gray' },
            ] },
          ]} emptyText="No leave history" />
      )}
      {tab === 'Attendance' && (
        <Board rows={attendance.filter((item) => item.employeeId === employee.id)}
          title={(record) => formatDate(record.date)} titleHeader="Date"
          columns={[
            { key: 'checkin', header: 'Check in', render: (record) => record.checkIn || '—' },
            { key: 'checkout', header: 'Check out', render: (record) => record.checkOut || '—' },
            { key: 'status', header: 'Status', type: 'status', value: (record) => record.status, options: [
              { value: 'present', label: 'Present', tone: 'green' }, { value: 'late', label: 'Late', tone: 'orange' },
              { value: 'absent', label: 'Absent', tone: 'red' }, { value: 'remote', label: 'Remote', tone: 'blue' },
            ] },
          ]} emptyText="No attendance history" />
      )}
      {tab === 'Compensation' && (
        <Card title="Compensation">
          {canViewSalary ? (
            <Board rows={salaryRecords.filter((item) => item.employeeId === employee.id)}
              title={(record) => formatDate(record.effectiveDate)} titleHeader="Effective"
              columns={[
                { key: 'salary', header: 'Base salary', render: (record) => formatMoney(record.baseSalary, record.currency) },
                { key: 'frequency', header: 'Frequency', value: (record) => record.payFrequency },
                { key: 'reason', header: 'Reason', value: (record) => record.revisionReason || '—' },
              ]} emptyText="No compensation records" />
          ) : <EmptyState title="Salary information restricted" />}
        </Card>
      )}
      {tab === 'Performance' && (
        <div className="space-y-4">
          <Board rows={goals.filter((item) => item.employeeId === employee.id)}
            title={(goal) => goal.title} titleHeader="Goal"
            columns={[
              { key: 'progress', header: 'Progress', value: (goal) => `${goal.progress}%` },
              { key: 'status', header: 'Status', render: (goal) => goal.status.replace('_', ' ') },
            ]} emptyText="No goals" />
          <Board rows={performanceReviews.filter((item) => item.employeeId === employee.id)}
            title={(review) => review.cycleName} titleHeader="Review cycle"
            columns={[
              { key: 'period', header: 'Period', render: (review) => `${formatDate(review.periodStart)} - ${formatDate(review.periodEnd)}` },
              { key: 'status', header: 'Status', value: (review) => review.status },
            ]} emptyText="No performance reviews" />
        </div>
      )}
      {tab === 'Activity' && (
        <Card title="Notes and activity">
          <p className="text-sm text-ink-700">{employee.notes || 'No notes recorded.'}</p>
          <div className="mt-4 space-y-2 text-xs text-ink-400">
            <p>Onboarding tasks: {onboarding.filter((item) => item.employeeId === employee.id).length}</p>
            <p>Offboarding tasks: {offboarding.filter((item) => item.employeeId === employee.id).length}</p>
          </div>
        </Card>
      )}
    </div>
  )
}
