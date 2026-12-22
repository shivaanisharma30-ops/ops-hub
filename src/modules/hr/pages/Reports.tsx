import { Card, StatCard, Board } from '@/components/ui'
import { useAttendance, useDepartments, useEmployees, useLeaveRequests } from '@/modules/hr/data'

export default function Reports() {
  const employees = useEmployees((s) => s.items)
  const departments = useDepartments((s) => s.items)
  const leaveRequests = useLeaveRequests((s) => s.items)
  const attendance = useAttendance((s) => s.items)
  const active = employees.filter((employee) => employee.employmentStatus === 'active' || employee.employmentStatus === 'probation')
  const terminations = employees.filter((employee) => employee.employmentStatus === 'terminated')

  const departmentRows = departments.map((department) => ({
    id: department.id,
    name: department.name,
    count: employees.filter((employee) => employee.departmentId === department.id).length,
  }))

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Headcount" value={employees.length} tone="purple" />
        <StatCard label="Active / probation" value={active.length} tone="green" />
        <StatCard label="Exits" value={terminations.length} tone="red" />
        <StatCard label="Leave applications" value={leaveRequests.length} tone="orange" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Department-wise headcount">
          <Board rows={departmentRows} title={(row) => row.name} titleHeader="Department" columns={[
            { key: 'count', header: 'Employees', type: 'number', value: (row) => row.count },
          ]} emptyText="No department data" />
        </Card>
        <Card title="Employment status">
          <Board rows={['active', 'probation', 'notice', 'on_leave', 'inactive', 'terminated'].map((status) => ({
            id: status,
            status,
            count: employees.filter((employee) => employee.employmentStatus === status).length,
          }))} title={(row) => row.status.replace('_', ' ')} titleHeader="Status" columns={[
            { key: 'count', header: 'Employees', type: 'number', value: (row) => row.count },
          ]} />
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Leave report">
          <div className="grid grid-cols-3 gap-3 text-center">
            {(['pending', 'approved', 'rejected'] as const).map((status) => <div key={status}><p className="text-xl font-semibold">{leaveRequests.filter((item) => item.status === status).length}</p><p className="text-xs text-ink-400">{status}</p></div>)}
          </div>
        </Card>
        <Card title="Attendance report">
          <div className="grid grid-cols-3 gap-3 text-center">
            {(['present', 'late', 'absent'] as const).map((status) => <div key={status}><p className="text-xl font-semibold">{attendance.filter((item) => item.status === status).length}</p><p className="text-xs text-ink-400">{status}</p></div>)}
          </div>
        </Card>
      </div>
    </div>
  )
}
