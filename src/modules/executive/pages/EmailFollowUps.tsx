import { useState } from 'react'
import { Board, BoardToolbar, searchRows } from '@/components/ui'
import { daysFromToday } from '@/core/utils'
import { useCurrentUser } from '@/core/auth/authStore'
import { FOLLOWUP_STATUS, useFollowUps, type FollowUp } from '@/modules/executive/data'

/**
 * Email Follow-up Tracker. Manual entry for now; later the backend can read
 * Outlook inbox/sent items to fill this automatically (Finance needs the
 * same thing, so build that once in core).
 */
export function EmailFollowUps() {
  const items = useFollowUps((s) => s.items)
  const { update, add } = useFollowUps.getState()
  const me = useCurrentUser()
  const [q, setQ] = useState('')

  const quickAdd = () => {
    const subject = prompt('Email subject?')
    if (subject)
      add({
        subject,
        contact: '',
        direction: 'we_reply',
        ownerId: me.id,
        dueDate: daysFromToday(1),
        status: 'open',
      })
  }

  return (
    <>
      <BoardToolbar search={q} onSearch={setQ} onNew={quickAdd} newLabel="Track email" />
      <Board
        rows={searchRows(items, q, (f) => f.subject + f.contact)}
        groups={[
          { id: 'we_reply', label: 'We need to reply', tone: 'orange' },
          { id: 'awaiting_them', label: 'Waiting on them', tone: 'blue' },
        ]}
        groupOf={(f) => f.direction}
        titleHeader="Email subject"
        title={(f) => f.subject}
        columns={[
          { key: 'contact', header: 'Contact', width: 220, value: (f) => f.contact },
          { key: 'owner', header: 'Owner', type: 'person', value: (f) => f.ownerId },
          { key: 'due', header: 'Follow up by', type: 'date', value: (f) => f.dueDate },
          {
            key: 'status',
            header: 'Status',
            type: 'status',
            options: FOLLOWUP_STATUS,
            value: (f) => f.status,
            onChange: (f, v) => update(f.id, { status: v as FollowUp['status'] }),
          },
        ]}
      />
    </>
  )
}
