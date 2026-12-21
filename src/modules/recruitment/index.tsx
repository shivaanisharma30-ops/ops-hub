import { Users } from 'lucide-react'
import { defineModule } from '@/core/registry'
import { Requirements } from '@/modules/recruitment/pages/Requirements'
import { Candidates } from '@/modules/recruitment/pages/Candidates'
import { Submissions } from '@/modules/recruitment/pages/Submissions'
import { Interviews } from '@/modules/recruitment/pages/Interviews'
import { Offers } from '@/modules/recruitment/pages/Offers'
import { Reports } from '@/modules/recruitment/pages/Reports'
import { Clients } from '@/modules/recruitment/pages/Clients'
import { useRequirements } from '@/modules/recruitment/data'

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
      element: Candidates,
    },
    {
      path: 'clients',
      label: 'Clients',
      element: Clients,
    },
    {
      path: 'submissions',
      label: 'Submissions',
      element: Submissions,
    },
    {
      path: 'interviews',
      label: 'Interviews',
      element: Interviews,
    },
    {
      path: 'offers',
      label: 'Offers & joining',
      element: Offers,
    },
    {
      path: 'reports',
      label: 'Reports',
      element: Reports,
    },
  ],
  // Role-based access from section 3.2 of the requirements doc.
  permissions: {
    recruiter: ['recruitment.view', 'recruitment.offer_letter.view', 'recruitment.candidate_document.view'],
    senior_recruiter: ['recruitment.view', 'recruitment.team.view', 'recruitment.offer_letter.view', 'recruitment.client.confidential.view', 'recruitment.candidate_document.view'],
    recruitment_manager: ['recruitment.*'],
    management: ['recruitment.view', 'recruitment.reports.view', 'recruitment.salary.view', 'recruitment.offer_letter.view', 'recruitment.client.confidential.view', 'recruitment.candidate_document.view'],
    hr_admin: ['recruitment.view', 'recruitment.salary.view', 'recruitment.offer_letter.view', 'recruitment.client.confidential.view', 'recruitment.candidate_document.view'],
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
