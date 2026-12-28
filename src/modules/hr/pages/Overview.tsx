import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Cake,
  CalendarClock,
  CalendarDays,
  Clock3,
  FileCheck2,
  UserPlus,
  Users,
} from 'lucide-react'
import { Badge, Board, Button, Card, StatCard } from '@/components/ui'
import { todayStr } from '@/core/utils'
import { useCurrentUser } from '@/core/auth/authStore'
import {
  useAttendance,
  useEmployees,
  useLeaveRequests,
  useDepartments,
  useOnboardingTasks,
  useOffboardingTasks,
} from '@/modules/hr/data'

function daysAhead(date: string, days: number) {
  const from = new Date(`${date}T00:00:00`)
  const target = new Date(from)
  target.setDate(target.getDate() + days)
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(target.getDate()).padStart(2, '0')}`
}

function upcomingMonthDay(date: string | undefined, today: string, days = 30) {
  if (!date) return false
  const from = new Date(`${today}T00:00:00`)
  const end = new Date(from)
  end.setDate(end.getDate() + days)
  const monthDay = date.slice(5)
  for (let year = from.getFullYear(); year <= end.getFullYear(); year += 1) {
    const target = new Date(`${year}-${monthDay}T00:00:00`)
    if (!Number.isNaN(target.getTime()) && target >= from && target <= end) return true
  }
  return false
}

export default function Overview() {
  const employees = useEmployees((s) => s.items)
  const leaveRequests = useLeaveRequests((s) => s.items)
  const attendance = useAttendance((s) => s.items)
  const departments = useDepartments((s) => s.items)
  const onboarding = useOnboardingTasks((s) => s.items)
  const offboarding = useOffboardingTasks((s) => s.items)
  const navigate = useNavigate()
  const currentUser = useCurrentUser()
  const today = todayStr()
  const total = employees.length
  const active = employees.filter((e) => e.employmentStatus !== 'inactive' && e.employmentStatus !== 'terminated').length
  const probation = employees.filter((e) => e.employmentStatus === 'probation').length
  const notice = employees.filter((e) => e.employmentStatus === 'notice').length
  const joiners30 = employees.filter((e) => e.joiningDate >= today && e.joiningDate <= daysAhead(today, 30)).length
  const birthdays = employees.filter((e) => upcomingMonthDay(e.dateOfBirth, today)).length
  const anniversaries = employees.filter((e) => upcomingMonthDay(e.joiningDate, today)).length
  const pendingLeaves = leaveRequests.filter((r) =>
    r.status === 'pending' &&
    (!r.approverUserId || r.approverUserId === currentUser.id),
  ).length
  const onLeaveIds = new Set(
    leaveRequests
      .filter((r) => r.status === 'approved' && r.startDate <= today && r.endDate >= today)
      .map((r) => r.employeeId),
  )
  const recent = useMemo(
    () =>
      [...employees]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 5),
    [employees],
  )
  const todayAttendance = attendance.filter((r) => r.date === today)

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total employees" value={total} icon={Users} tone="purple" />
        <StatCard label="Active employees" value={active} icon={UserPlus} tone="green" />
        <StatCard label="On probation" value={probation} icon={Clock3} tone="orange" />
        <StatCard label="Serving notice" value={notice} icon={FileCheck2} tone="red" />
        <StatCard label="New joiners" value={joiners30} icon={CalendarClock} tone="blue" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Upcoming birthdays" value={birthdays} icon={Cake} tone="purple" />
        <StatCard label="Work anniversaries" value={anniversaries} icon={CalendarDays} tone="teal" />
        <StatCard label="Pending leave requests" value={pendingLeaves} icon={CalendarClock} tone="orange" />
        <StatCard label="Employees on leave" value={onLeaveIds.size} icon={CalendarDays} tone="blue" />
        <StatCard label="Pending HR tasks" value={
          onboarding.filter((task) => task.status !== 'completed').length +
          offboarding.filter((task) => task.status !== 'completed').length
        } icon={Clock3} tone="orange" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card title="People at a glance" action={<Button variant="ghost" onClick={() => navigate('/hr/employees')}>View directory</Button>}>
          {employees.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-400">No employee records yet.</p>
          ) : (
            <Board
              rows={recent}
              title={(employee) => (
                <button className="text-left" onClick={() => navigate(`/hr/employees/${employee.id}`)}>
                  {employee.preferredName || `${employee.firstName} ${employee.lastName}`}
                </button>
              )}
              titleHeader="Employee"
              columns={[
                { key: 'job', header: 'Role', type: 'text', value: (employee) => employee.jobTitle },
                { key: 'status', header: 'Status', type: 'status', value: (employee) => employee.employmentStatus,
                  options: [
                    { value: 'active', label: 'Active', tone: 'green' },
                    { value: 'probation', label: 'Probation', tone: 'orange' },
                    { value: 'notice', label: 'Notice', tone: 'red' },
                    { value: 'on_leave', label: 'On leave', tone: 'blue' },
                    { value: 'inactive', label: 'Inactive', tone: 'gray' },
                    { value: 'terminated', label: 'Terminated', tone: 'gray' },
                  ],
                },
                { key: 'joining', header: 'Joined', type: 'date', value: (employee) => employee.joiningDate },
              ]}
              emptyText="No employee records"
            />
          )}
        </Card>
        <Card title="Today's attendance">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-500">Records logged</span>
              <Badge tone="blue">{todayAttendance.length}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-500">Present / remote</span>
              <Badge tone="green">{todayAttendance.filter((r) => r.status === 'present' || r.status === 'remote').length}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-500">Late arrivals</span>
              <Badge tone="orange">{todayAttendance.filter((r) => r.status === 'late').length}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-500">Absences</span>
              <Badge tone="red">{todayAttendance.filter((r) => r.status === 'absent').length}</Badge>
            </div>
          </div>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Department headcount">
          {departments.length === 0 ? <p className="py-6 text-center text-sm text-ink-400">No departments configured</p> : (
            <div className="space-y-2">
              {departments.map((department) => (
                <div key={department.id} className="flex items-center justify-between rounded-md border border-line px-3 py-2 text-sm">
                  <span>{department.name}</span>
                  <Badge tone="purple">{employees.filter((employee) => employee.departmentId === department.id).length}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card title="Employment status distribution">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {(['active', 'probation', 'notice', 'on_leave', 'inactive', 'terminated'] as const).map((status) => (
              <div key={status} className="rounded-md border border-line p-3">
                <p className="text-xl font-semibold">{employees.filter((employee) => employee.employmentStatus === status).length}</p>
                <p className="text-xs text-ink-400">{status.replace('_', ' ')}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}
