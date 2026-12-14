import { UserRound } from 'lucide-react'
import { defineModule } from '@/core/registry'
import { ComingSoon } from '@/components/ui'

const todo = (feature: string, purpose: string) => (
  <ComingSoon feature={feature} purpose={purpose} owner="HR" />
)

export default defineModule({
  id: 'hr',
  name: 'HR',
  description: 'People operations, leave, attendance and employee records',
  icon: UserRound,
  tone: 'purple',
  owner: 'HR',
  section: 'Departments',
  pages: [
    { path: '', label: 'Overview', element: todo('HR Overview', 'View workforce summaries and open people operations.') },
    { path: 'employees', label: 'Employees', element: todo('Employee Directory', 'Manage employee profiles and employment details.') },
    { path: 'leave', label: 'Leave', element: todo('Leave Management', 'Track leave requests, approvals and balances.') },
    { path: 'attendance', label: 'Attendance', element: todo('Attendance', 'Review attendance records and exceptions.') },
  ],
  permissions: {
    hr_admin: ['hr.*'],
    management: ['hr.view'],
  },
})
