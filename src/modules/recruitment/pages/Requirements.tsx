import { useState } from 'react'
import { Board, BoardToolbar, searchRows } from '@/components/ui'
import { daysFromToday } from '@/core/utils'
import { useCurrentUser } from '@/core/auth/authStore'
import {
  REQUIREMENT_STAGES,
  useRequirements,
  useSubmissions,
  type Requirement,
} from '@/modules/recruitment/data'

/**
 * EXAMPLE PAGE: Requirement Tracker.
 * Soundarya: use this as the pattern for Candidates, Submissions, Interviews etc.
 */
export function Requirements() {
  const items = useRequirements((s) => s.items)
  const submissions = useSubmissions((s) => s.items)
  const { update, add } = useRequirements.getState()
  const me = useCurrentUser()
  const [q, setQ] = useState('')

  // Recruiters only see their own requirements (role-based access from the doc).
  const visible = me.role === 'recruiter' ? items.filter((r) => r.recruiterId === me.id) : items

  return (
    <>
      <BoardToolbar
        search={q}
        onSearch={setQ}
        newLabel="New requirement"
        onNew={() => {
          const title = prompt('Role title?')
          if (title)
            add({
              title,
              client: '',
              clientId: '',
              recruiterId: me.id,
              openings: 1,
              stage: 'open',
              priority: 'medium',
              targetDate: daysFromToday(30),
            })
        }}
      />
      <Board
        rows={searchRows(visible, q, (r) => r.title + r.client)}
        groups={REQUIREMENT_STAGES.map(({ value, label, tone }) => ({ id: value, label, tone }))}
        groupOf={(r) => r.stage}
        titleHeader="Role"
        title={(r) => r.title}
        columns={[
          { key: 'client', header: 'Client', value: (r) => r.client },
          { key: 'recruiter', header: 'Recruiter', type: 'person', value: (r) => r.recruiterId },
          { key: 'openings', header: 'Openings', type: 'number', value: (r) => r.openings },
          {
            key: 'submitted',
            header: 'Submitted',
            type: 'number',
            value: (r) => submissions.filter((submission) => submission.requirementId === r.id).length,
          },
          {
            key: 'stage',
            header: 'Stage',
            type: 'status',
            options: REQUIREMENT_STAGES,
            value: (r) => r.stage,
            onChange: (r, v) => update(r.id, { stage: v as Requirement['stage'] }),
          },
          { key: 'prio', header: 'Priority', type: 'priority', value: (r) => r.priority },
          { key: 'target', header: 'Target date', type: 'date', value: (r) => r.targetDate },
        ]}
      />
    </>
  )
}
