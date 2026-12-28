import { Link } from 'react-router-dom'
import { AlarmClock, ArrowRight, CalendarClock, CircleAlert } from 'lucide-react'
import { MODULES } from '@/modules'
import { useCurrentUser } from '@/core/auth/authStore'
import { roleHasPermission } from '@/core/auth/permissions'
import {
  isActive,
  reminderState,
  REMINDER_STATE_META,
  useReminders,
} from '@/core/reminders/reminderStore'
import { Badge, Card, PersonChip, StatCard } from '@/components/ui'
import { TONE_SOFT } from '@/components/ui/tones'
import { cn, daysUntil, formatDate } from '@/core/utils'

export function HomePage() {
  const user = useCurrentUser()
  const reminders = useReminders((s) => s.items)
  const modules = MODULES.filter((m) => roleHasPermission(user.role, `${m.id}.view`))
  const mineOnly = user.role !== 'admin' && user.role !== 'management'
  const relevant = reminders.filter(
    (r) => !mineOnly || r.ownerId === user.id || r.escalateToId === user.id,
  )

  const attention = relevant.filter(isActive).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const overdue = relevant.filter((r) => reminderState(r) === 'overdue').length
  const week = relevant.filter(
    (r) => r.status === 'open' && daysUntil(r.dueDate) >= 0 && daysUntil(r.dueDate) <= 7,
  ).length
  const hour = new Date().getHours()

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 md:px-8 md:py-8">
      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-brand-600">Operations overview</p>
        <h1 className="text-2xl font-semibold tracking-[-0.025em]">
          Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, {user.name}
        </h1>
        <p className="text-sm text-ink-500">Here's what needs attention across operations.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Overdue" value={overdue} icon={CircleAlert} tone="red" />
        <StatCard
          label="Needs attention now"
          value={attention.length}
          icon={AlarmClock}
          tone="purple"
        />
        <StatCard label="Due in next 7 days" value={week} icon={CalendarClock} tone="blue" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          title="Needs attention"
          className="lg:col-span-2"
          action={
            <Link to="/reminders" className="text-xs font-medium text-brand-600">
              All reminders
            </Link>
          }
          padded={false}
        >
          {attention.length === 0 ? (
            <p className="p-6 text-center text-sm text-ink-400">Nothing urgent. Nice.</p>
          ) : (
            <ul className="divide-y divide-line">
              {attention.map((r) => {
                const s = REMINDER_STATE_META[reminderState(r)]
                return (
                  <li key={r.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <Badge tone={s.tone}>{s.label}</Badge>
                    <span className="flex-1 truncate font-medium">{r.title}</span>
                    <span className="text-xs text-ink-500">{formatDate(r.dueDate)}</span>
                    <PersonChip userId={r.ownerId} />
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-3">
          {modules.map((m) => {
            const Icon = m.icon
            return (
              <Link
                key={m.id}
                to={`/${m.id}`}
                className="group block rounded-xl border border-line bg-surface p-4 transition-shadow hover:shadow-md"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn('grid size-8 place-items-center rounded-lg', TONE_SOFT[m.tone])}
                  >
                    <Icon size={16} />
                  </span>
                  <span className="flex-1 text-sm font-semibold">{m.name}</span>
                  <ArrowRight
                    size={15}
                    className="text-ink-400 transition-transform group-hover:translate-x-0.5"
                  />
                </div>
                {m.HomeWidget && (
                  <div className="mt-2">
                    <m.HomeWidget />
                  </div>
                )}
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
