import { Users } from 'lucide-react'
import { defineModule } from '@/core/registry'
import { ComingSoon } from '@/components/ui'
import { Requirements } from '@/modules/recruitment/pages/Requirements'
import { useRequirements } from '@/modules/recruitment/data'

/**
 * Section 3: Recruitment Management. Owner: Soundarya
 * Replace each <ComingSoon> with your real page as you build it.
 */
const todo = (feature: string, purpose: string) => (
  <ComingSoon feature={feature} purpose={purpose} owner="Soundarya" />
)

export default defineModule({
  id: 'recruitment',
  name: 'Recruitment',
  description: 'Candidates, clients, requirements, submissions, interviews and offers',
  icon: Users,
  tone: 'teal',
  owner: 'Soundarya',
  section: 'Departments',
  pages: [
    { path: '', label: 'Requirements', element: Requirements },
    {
      path: 'candidates',
      label: 'Candidates',
      element: todo(
        'Candidate CV Database',
        'Upload, parse, store, search and manage candidate profiles, with duplicate detection and CV history.',
      ),
    },
    {
      path: 'clients',
      label: 'Clients',
      element: todo('Client Database', 'Maintain client details and associated requirements.'),
    },
    {
      path: 'submissions',
      label: 'Submissions',
      element: todo(
        'Candidate Submission Tracker',
        'Client-wise submission history; prevent duplicate submissions.',
      ),
    },
    {
      path: 'interviews',
      label: 'Interviews',
      element: todo('Interview Tracker', 'Schedule interviews and record feedback and status.'),
    },
    {
      path: 'offers',
      label: 'Offers & joining',
      permission: 'recruitment.salary.view',
      element: todo(
        'Offer & Joining Tracker',
        'Track CTC, offer status, joining dates and documents. Restricted: salary data.',
      ),
    },
    {
      path: 'reports',
      label: 'Reports',
      permission: 'recruitment.reports.view',
      element: todo(
        'Recruiter Dashboard & Reports',
        'Recruiter performance: submissions, interviews, selections and closures.',
      ),
    },
  ],
  // Role-based access from section 3.2 of the requirements doc.
  permissions: {
    recruiter: ['recruitment.view'],
    senior_recruiter: ['recruitment.view', 'recruitment.team.view'],
    recruitment_manager: ['recruitment.*'],
    management: ['recruitment.view', 'recruitment.reports.view', 'recruitment.salary.view'],
    hr_admin: ['recruitment.view', 'recruitment.salary.view'],
  },
  HomeWidget: () => {
    const open = useRequirements((s) => s.items).filter((r) => r.stage !== 'closed')
    return (
      <p className="text-sm text-ink-500">
        <span className="text-2xl font-semibold text-ink-900">{open.length}</span> open requirements
      </p>
    )
  },
})
