import { useState, type ReactNode } from 'react'
import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import { Check, CheckCircle2, Clock, Copy, Mail, Stamp } from 'lucide-react'
import { Badge, Button, Card, PersonChip, PriorityBadge, StatCard } from '@/components/ui'
import { userById } from '@/core/auth/users'
import {
  REMINDER_STATE_META,
  reminderState,
  useReminders,
} from '@/core/reminders/reminderStore'
import { daysUntil, formatDate } from '@/core/utils'
import {
  FOLLOWUP_STATUS,
  TASK_STATUS,
  useExecTasks,
  useFollowUps,
} from '@/modules/executive/data'

/** Weekly Executive Report: 7-day completed work, pending approvals and next 7-day priorities. */
export function WeeklyReport() {
  const tasks = useExecTasks((s) => s.items)
  const followUps = useFollowUps((s) => s.items)
  const reminders = useReminders((s) => s.items)
  const [copied, setCopied] = useState(false)

  const today = new Date()
  const completedTasks = tasks
    .filter((t) => {
      if (t.status !== 'done') return false
      const age = differenceInCalendarDays(today, parseISO(t.updatedAt))
      return age >= 0 && age <= 7
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  const pendingDecisions = tasks.filter((t) => t.kind === 'approval' && t.status !== 'done')

  const upcomingTasks = tasks
    .filter((t) => {
      if (t.status === 'done' || !t.dueDate) return false
      const d = daysUntil(t.dueDate)
      return d >= 0 && d <= 7
    })
    .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))

  const upcomingReminders = reminders
    .filter((r) => {
      if (r.status !== 'open') return false
      const d = daysUntil(r.dueDate)
      return d >= 0 && d <= 7
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  const openFollowUps = followUps
    .filter((f) => f.status !== 'closed')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  const buildPlainText = () => {
    const lines: string[] = [
      `WEEKLY EXECUTIVE REPORT — ${format(today, 'EEEE, d MMMM yyyy')}`,
      '',
      `SUMMARY`,
      `- Completed (last 7 days): ${completedTasks.length}`,
      `- Pending decisions: ${pendingDecisions.length}`,
      `- Upcoming priorities (next 7 days): ${upcomingTasks.length + upcomingReminders.length}`,
      `- Open email follow-ups: ${openFollowUps.length}`,
      '',
      `1. COMPLETED TASKS (LAST 7 DAYS)`,
      ...(completedTasks.length
        ? completedTasks.map(
            (t) => `- ${t.title} (${userById(t.assigneeId)?.name ?? 'Unassigned'})`,
          )
        : ['- None recorded in the last 7 days']),
      '',
      `2. PENDING DECISIONS (OPEN APPROVALS)`,
      ...(pendingDecisions.length
        ? pendingDecisions.map(
            (t) =>
              `- ${t.title} [${t.priority.toUpperCase()}] — Owner: ${userById(t.assigneeId)?.name ?? 'Unassigned'}${t.dueDate ? ` (Due ${formatDate(t.dueDate)})` : ''}`,
          )
        : ['- No pending approvals']),
      '',
      `3. UPCOMING PRIORITIES (NEXT 7 DAYS)`,
      ...(upcomingTasks.length || upcomingReminders.length
        ? [
            ...upcomingTasks.map(
              (t) =>
                `- [${t.kind === 'meeting' ? 'Meeting' : 'Task'}] ${t.title} — Due ${formatDate(t.dueDate)} (${userById(t.assigneeId)?.name ?? 'Unassigned'})`,
            ),
            ...upcomingReminders.map(
              (r) =>
                `- [Reminder] ${r.title} — Due ${formatDate(r.dueDate)} (${userById(r.ownerId)?.name ?? 'Unassigned'})`,
            ),
          ]
        : ['- Nothing due in the next 7 days']),
      '',
      `4. OPEN EMAIL FOLLOW-UPS`,
      ...(openFollowUps.length
        ? openFollowUps.map(
            (f) =>
              `- ${f.subject} (${f.contact || 'No contact'}) — ${f.direction === 'we_reply' ? 'We reply' : 'Awaiting them'}, due ${formatDate(f.dueDate)}`,
          )
        : ['- No open follow-ups']),
    ]
    return lines.join('\n')
  }

  const copyAsText = async () => {
    const text = buildPlainText()
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-500">
          Report period: {format(today, 'd MMM yyyy')} (7-day lookback &amp; 7-day outlook)
        </p>
        <Button
          variant={copied ? 'secondary' : 'primary'}
          icon={copied ? <Check size={16} /> : <Copy size={16} />}
          onClick={() => void copyAsText()}
        >
          {copied ? 'Copied to clipboard' : 'Copy as text'}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Completed (last 7d)"
          value={completedTasks.length}
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          label="Pending decisions"
          value={pendingDecisions.length}
          icon={Stamp}
          tone="purple"
        />
        <StatCard
          label="Upcoming priorities (7d)"
          value={upcomingTasks.length + upcomingReminders.length}
          icon={Clock}
          tone="orange"
        />
        <StatCard
          label="Open email follow-ups"
          value={openFollowUps.length}
          icon={Mail}
          tone="blue"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ReportCard title="Completed in the last 7 days" empty="No tasks completed in the last 7 days">
          {completedTasks.map((t) => (
            <ReportRow
              key={t.id}
              left={t.title}
              right={
                <>
                  <Badge tone="green">Done</Badge>
                  <PersonChip userId={t.assigneeId} />
                </>
              }
            />
          ))}
        </ReportCard>

        <ReportCard title="Pending decisions (open approvals)" empty="No pending approvals">
          {pendingDecisions.map((t) => {
            const st = TASK_STATUS.find((s) => s.value === t.status)
            return (
              <ReportRow
                key={t.id}
                left={t.title}
                right={
                  <>
                    <PriorityBadge priority={t.priority} />
                    {st && <Badge tone={st.tone}>{st.label}</Badge>}
                    <span className="text-xs text-ink-500">{formatDate(t.dueDate)}</span>
                  </>
                }
              />
            )
          })}
        </ReportCard>

        <ReportCard
          title="Upcoming priorities (next 7 days)"
          empty="No tasks or reminders due in the next 7 days"
        >
          {[
            ...upcomingTasks.map((t) => (
              <ReportRow
                key={`task-${t.id}`}
                left={
                  <>
                    <Badge tone={t.kind === 'meeting' ? 'teal' : 'blue'}>
                      {t.kind === 'meeting' ? 'Meeting' : 'Task'}
                    </Badge>
                    <span className="truncate">{t.title}</span>
                  </>
                }
                right={
                  <>
                    <PriorityBadge priority={t.priority} />
                    <span className="text-xs text-ink-500">{formatDate(t.dueDate)}</span>
                  </>
                }
              />
            )),
            ...upcomingReminders.map((r) => {
              const meta = REMINDER_STATE_META[reminderState(r)]
              return (
                <ReportRow
                  key={`rem-${r.id}`}
                  left={
                    <>
                      <Badge tone="purple">Reminder</Badge>
                      <span className="truncate">{r.title}</span>
                    </>
                  }
                  right={<Badge tone={meta.tone}>{formatDate(r.dueDate)}</Badge>}
                />
              )
            }),
          ]}
        </ReportCard>

        <ReportCard title="Open email follow-ups" empty="No open email follow-ups">
          {openFollowUps.map((f) => {
            const st = FOLLOWUP_STATUS.find((s) => s.value === f.status)
            return (
              <ReportRow
                key={f.id}
                left={
                  <span className="truncate">
                    {f.subject}
                    {f.contact ? <span className="text-ink-400"> · {f.contact}</span> : null}
                  </span>
                }
                right={
                  <>
                    <Badge tone={f.direction === 'we_reply' ? 'orange' : 'blue'}>
                      {f.direction === 'we_reply' ? 'We reply' : 'Awaiting them'}
                    </Badge>
                    {st && <Badge tone={st.tone}>{st.label}</Badge>}
                    <span className="text-xs text-ink-500">{formatDate(f.dueDate)}</span>
                  </>
                }
              />
            )
          })}
        </ReportCard>
      </div>
    </div>
  )
}

function ReportCard({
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

function ReportRow({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2 text-sm">
      <span className="flex min-w-0 items-center gap-2">{left}</span>
      <span className="flex shrink-0 items-center gap-2">{right}</span>
    </li>
  )
}
