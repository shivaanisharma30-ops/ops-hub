import { useState } from 'react'
import {
  Badge,
  Board,
  BoardToolbar,
  Button,
  Field,
  Input,
  Modal,
  PersonChip,
  Textarea,
  searchRows,
} from '@/components/ui'
import { daysUntil, formatDate } from '@/core/utils'
import {
  useExecTasks,
  useMeetingPreps,
  type ExecTask,
  type MeetingPrep as MeetingPrepRecord,
} from '@/modules/executive/data'

/** Meeting Preparation Assistant: upcoming meetings + editable agenda, attendees and linked docs. */
export function MeetingPrep() {
  const tasks = useExecTasks((s) => s.items)
  const preps = useMeetingPreps((s) => s.items)
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<ExecTask | null>(null)

  const prepByMeeting = new Map(preps.map((p) => [p.meetingId, p]))

  const upcomingMeetings = tasks
    .filter((t) => t.kind === 'meeting' && t.status !== 'done' && (!t.dueDate || daysUntil(t.dueDate) >= 0))
    .sort((a, b) => {
      const byDate = (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31')
      return byDate !== 0 ? byDate : (a.time ?? '99:99').localeCompare(b.time ?? '99:99')
    })

  const rows = searchRows(upcomingMeetings, q, (m) => m.title)

  return (
    <>
      <BoardToolbar search={q} onSearch={setQ} />
      <Board
        rows={rows}
        titleHeader="Upcoming meeting"
        title={(m) => m.title}
        emptyText="No upcoming meetings."
        onRowClick={setSelected}
        columns={[
          { key: 'date', header: 'Date', type: 'date', value: (m) => m.dueDate },
          { key: 'time', header: 'Time', width: 90, value: (m) => m.time ?? '—' },
          { key: 'by', header: 'Requested by', type: 'person', value: (m) => m.requestedBy },
          {
            key: 'prep',
            header: 'Prep status',
            type: 'custom',
            width: 130,
            render: (m) => {
              const prep = prepByMeeting.get(m.id)
              return prep?.agenda.trim() ? (
                <Badge tone="green">Prepared</Badge>
              ) : (
                <Badge tone="orange">Needs prep</Badge>
              )
            },
          },
          {
            key: 'attendees',
            header: 'Attendees',
            type: 'number',
            value: (m) => prepByMeeting.get(m.id)?.attendees.length ?? 0,
          },
          {
            key: 'docs',
            header: 'Linked docs',
            type: 'number',
            value: (m) => prepByMeeting.get(m.id)?.linkedDocs.length ?? 0,
          },
        ]}
      />
      {selected && (
        <MeetingPrepModal
          meeting={selected}
          existing={prepByMeeting.get(selected.id)}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  )
}

function MeetingPrepModal({
  meeting,
  existing,
  onClose,
}: {
  meeting: ExecTask
  existing?: MeetingPrepRecord
  onClose: () => void
}) {
  const { add, update, remove } = useMeetingPreps.getState()
  const [agenda, setAgenda] = useState(existing?.agenda ?? '')
  const [attendeesText, setAttendeesText] = useState(existing?.attendees.join(', ') ?? '')
  const [docsText, setDocsText] = useState(existing?.linkedDocs.join('\n') ?? '')

  const save = () => {
    const payload = {
      meetingId: meeting.id,
      agenda: agenda.trim(),
      attendees: attendeesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      linkedDocs: docsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    }
    if (existing) update(existing.id, payload)
    else add(payload)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Meeting prep: ${meeting.title}`}
      width="max-w-xl"
      footer={
        <>
          {existing && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={() => {
                remove(existing.id)
                onClose()
              }}
            >
              Clear prep
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Save prep</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-4 rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink-500">
          <span>
            Date: <strong className="text-ink-900">{formatDate(meeting.dueDate)}</strong>
            {meeting.time ? ` at ${meeting.time}` : ''}
          </span>
          <span className="inline-flex items-center gap-1.5">
            Requested by: <PersonChip userId={meeting.requestedBy} />
          </span>
        </div>
        <Field label="Agenda">
          <Textarea
            autoFocus
            rows={5}
            placeholder="1. Key discussion items&#10;2. Decisions required&#10;3. Next steps"
            value={agenda}
            onChange={(e) => setAgenda(e.target.value)}
          />
        </Field>
        <Field label="Attendees" hint="Comma-separated names or roles">
          <Input
            placeholder="CEO, COO, Shivani"
            value={attendeesText}
            onChange={(e) => setAttendeesText(e.target.value)}
          />
        </Field>
        <Field label="Linked documents" hint="One document title or URL per line">
          <Textarea
            rows={3}
            placeholder="Q1 Board Pack — https://..."
            value={docsText}
            onChange={(e) => setDocsText(e.target.value)}
          />
        </Field>
      </div>
    </Modal>
  )
}
