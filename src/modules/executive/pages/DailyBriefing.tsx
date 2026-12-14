import { format } from 'date-fns'
import { CalendarDays, CheckSquare, Mail, Siren, Stamp } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge, Card, PersonChip, PriorityBadge, StatCard } from '@/components/ui'
import { daysUntil, formatDate } from '@/core/utils'
import {
  isActive,
  reminderState,
  REMINDER_STATE_META,
  useReminders,
} from '@/core/reminders/reminderStore'
import { TASK_STATUS, useExecTasks, useFollowUps } from '@/modules/executive/data'

/** "Daily Executive Briefing" + "Priority Alerts" from the requirements doc. */
export function DailyBriefing() {
  const tasks = useExecTasks((s) => s.items)
  const followUps = useFollowUps((s) => s.items)
  const reminders = useReminders((s) => s.items)

  const open = tasks.filter((t) => t.status !== 'done')
  const meetings = open
    .filter((t) => t.kind === 'meeting' && t.dueDate && daysUntil(t.dueDate) === 0)
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))
  const approvals = open.filter((t) => t.kind === 'approval')
  const dueTasks = open.filter((t) => t.kind === 'task' && t.dueDate && daysUntil(t.dueDate) <= 2)
  const emails = followUps.filter((f) => f.status !== 'closed' && daysUntil(f.dueDate) <= 0)
  const alerts = [
    ...open
      .filter(
        (t) =>
          t.priority === 'critical' ||
          t.status === 'stuck' ||
          (t.dueDate && daysUntil(t.dueDate) < 0),
      )
      .map((t) => ({
        id: t.id,
        title: t.title,
        why: t.status === 'stuck' ? 'Stuck' : t.priority === 'critical' ? 'Critical' : 'Overdue',
      })),
    ...reminders
      .filter((r) => isActive(r) && (r.priority === 'critical' || reminderState(r) === 'overdue'))
      .map((r) => ({ id: r.id, title: r.title, why: REMINDER_STATE_META[reminderState(r)].label })),
  ]

  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-500">{format(new Date(), 'EEEE, d MMMM yyyy')}</p>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Meetings today" value={meetings.length} icon={CalendarDays} tone="blue" />
        <StatCard label="Pending approvals" value={approvals.length} icon={Stamp} tone="purple" />
        <StatCard
          label="Tasks due (48h)"
          value={dueTasks.length}
          icon={CheckSquare}
          tone="orange"
        />
        <StatCard label="Emails to action" value={emails.length} icon={Mail} tone="teal" />
      </div>

      {alerts.length > 0 && (
        <Card
          title={
            <span className="flex items-center gap-2 text-tone-red">
              <Siren size={16} /> Priority alerts
            </span>
          }
          className="border-tone-red/40"
        >
          <ul className="space-y-2">
            {alerts.map((a) => (
              <li key={a.id} className="flex items-center justify-between text-sm">
                <span>{a.title}</span>
                <Badge tone="red">{a.why}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <ListCard title="Today's meetings" empty="No meetings today">
          {meetings.map((m) => (
            <Row
              key={m.id}
              left={
                <>
                  <span className="w-12 font-semibold tabular-nums text-brand-600">{m.time}</span>
                  {m.title}
                </>
              }
              right={<PersonChip userId={m.requestedBy} />}
            />
          ))}
        </ListCard>
        <ListCard title="Pending approvals" empty="Nothing waiting">
          {approvals.map((t) => (
            <Row
              key={t.id}
              left={t.title}
              right={
                <>
                  <PriorityBadge priority={t.priority} />
                  <span className="text-xs text-ink-500">{formatDate(t.dueDate)}</span>
                </>
              }
            />
          ))}
        </ListCard>
        <ListCard title="Tasks due soon" empty="No urgent tasks">
          {dueTasks.map((t) => (
            <Row
              key={t.id}
              left={t.title}
              right={
                <>
                  <Badge tone={TASK_STATUS.find((s) => s.value === t.status)?.tone}>
                    {TASK_STATUS.find((s) => s.value === t.status)?.label}
                  </Badge>
                  <PersonChip userId={t.assigneeId} />
                </>
              }
            />
          ))}
        </ListCard>
        <ListCard title="Reminders this week" empty="No reminders this week">
          {reminders
            .filter((r) => r.status === 'open' && daysUntil(r.dueDate) <= 7)
            .map((r) => (
              <Row
                key={r.id}
                left={r.title}
                right={
                  <Badge tone={REMINDER_STATE_META[reminderState(r)].tone}>
                    {formatDate(r.dueDate)}
                  </Badge>
                }
              />
            ))}
        </ListCard>
      </div>
    </div>
  )
}

function ListCard({
  title,
  empty,
  children,
}: {
  title: string
  empty: string
  children: ReactNode[]
}) {
  return (
    <Card title={title}>
      {children.length ? (
        <ul className="divide-y divide-line">{children}</ul>
      ) : (
        <p className="text-sm text-ink-400">{empty}</p>
      )}
    </Card>
  )
}

function Row({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2 text-sm">
      <span className="flex min-w-0 items-center gap-2">{left}</span>
      <span className="flex shrink-0 items-center gap-2">{right}</span>
    </li>
  )
}
