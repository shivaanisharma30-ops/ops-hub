import { BellRing } from 'lucide-react'
import { defineModule } from '@/core/registry'
import { RemindersDashboard } from '@/modules/reminders/pages/RemindersDashboard'
import { CategoriesPage } from '@/modules/reminders/pages/CategoriesPage'
import { ComingSoon } from '@/components/ui'

/** Section 2: Centralised Reminder Management System. Owner: Shivani */
export default defineModule({
  id: 'reminders',
  name: 'Reminders',
  description: 'Every legal, HR, visa, finance and compliance deadline in one place',
  icon: BellRing,
  tone: 'purple',
  owner: 'Shivani',
  section: 'Executive & Admin',
  pages: [
    { path: '', label: 'All reminders', element: RemindersDashboard },
    { path: 'categories', label: 'Categories & intervals', element: CategoriesPage },
    {
      path: 'email',
      label: 'Email notifications',
      element: (
        <ComingSoon
          feature="Email notifications & escalation"
          purpose="Send reminder and escalation emails on each alert date. Needs the backend (see docs/ROADMAP.md)."
          owner="Shivani"
        />
      ),
    },
  ],
  permissions: {
    management: ['reminders.view'],
    ops: ['reminders.*'],
    legal: ['reminders.*'],
    finance: ['reminders.view'],
    recruitment_manager: ['reminders.view'],
    hr_admin: ['reminders.*'],
  },
})
