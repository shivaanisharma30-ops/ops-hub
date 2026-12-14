import { Briefcase } from 'lucide-react'
import { defineModule } from '@/core/registry'
import { useExecTasks } from '@/modules/executive/data'
import { DailyBriefing } from '@/modules/executive/pages/DailyBriefing'
import { TaskDelegation } from '@/modules/executive/pages/TaskDelegation'
import { EmailFollowUps } from '@/modules/executive/pages/EmailFollowUps'
import { ImportantDates } from '@/modules/executive/pages/ImportantDates'
import { Vault } from '@/modules/executive/pages/Vault'
import { MeetingPrep } from '@/modules/executive/pages/MeetingPrep'
import { WeeklyReport } from '@/modules/executive/pages/WeeklyReport'

/** Executive Assistance department. Owner: Shivani */
export default defineModule({
  id: 'executive',
  name: 'Executive Assistance',
  description: 'CEO / COO briefing, delegation, follow-ups and key dates',
  icon: Briefcase,
  tone: 'blue',
  owner: 'Shivani',
  section: 'Departments',
  pages: [
    { path: '', label: 'Daily briefing', element: DailyBriefing },
    { path: 'delegation', label: 'Task delegation', element: TaskDelegation },
    { path: 'followups', label: 'Email follow-ups', element: EmailFollowUps },
    { path: 'dates', label: 'Important dates', element: ImportantDates },
    {
      path: 'vault',
      label: 'Information vault',
      permission: 'executive.vault.view',
      element: Vault,
    },
    {
      path: 'meeting-prep',
      label: 'Meeting prep',
      element: MeetingPrep,
    },
    {
      path: 'weekly-report',
      label: 'Weekly report',
      element: WeeklyReport,
    },
  ],
  permissions: {
    management: ['executive.*'],
    ops: ['executive.*'],
    legal: ['executive.view'],
  },
  HomeWidget: () => {
    const open = useExecTasks((s) => s.items).filter((t) => t.status !== 'done')
    return (
      <p className="text-sm text-ink-500">
        <span className="text-2xl font-semibold text-ink-900">{open.length}</span> open executive
        requests
      </p>
    )
  },
})
