import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bell, ChevronRight, Search } from 'lucide-react'
import { useAuth, useCurrentUser } from '@/core/auth/authStore'
import { USERS } from '@/core/auth/users'
import {
  isActive,
  reminderState,
  REMINDER_STATE_META,
  useReminders,
} from '@/core/reminders/reminderStore'
import { Avatar, Badge } from '@/components/ui'
import { formatDate } from '@/core/utils'

export function Topbar() {
  const user = useCurrentUser()
  const setUser = useAuth((s) => s.setUser)
  const location = useLocation()
  const segments = location.pathname.split('/').filter(Boolean)

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line-subtle bg-surface px-4 pl-14 md:px-6 md:pl-6">
      <nav className="hidden min-w-0 items-center gap-1 text-xs text-ink-400 sm:flex" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-ink-700">Ops Hub</Link>
        {segments.map((segment, index) => (
          <span key={`${segment}-${index}`} className="flex min-w-0 items-center gap-1">
            <ChevronRight size={12} />
            <span className="truncate capitalize">{segment.replace(/-/g, ' ')}</span>
          </span>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        <label className="relative hidden lg:block">
          <span className="sr-only">Search</span>
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            type="search"
            placeholder="Search"
            className="h-8 w-52 rounded-md border border-line-subtle bg-canvas pl-9 pr-3 text-sm outline-none placeholder:text-ink-400 focus:border-brand-500 focus:bg-surface focus:ring-2 focus:ring-brand-100"
          />
        </label>
        <NotificationBell />
        {/* DEV ONLY: switch user to test role permissions. Replace with real login later. */}
        <label className="flex items-center gap-2 text-xs text-ink-500">
          View as
          <select
            value={user.id}
            onChange={(e) => setUser(e.target.value)}
            className="h-8 rounded-md border border-line bg-surface px-2 text-sm text-ink-900"
          >
            {USERS.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.role.replace('_', ' ')})
              </option>
            ))}
          </select>
        </label>
        <Avatar userId={user.id} size={32} />
      </div>
    </header>
  )
}

function NotificationBell() {
  const user = useCurrentUser()
  const reminders = useReminders((s) => s.items)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const mine = reminders
    .filter(isActive)
    .filter((r) => user.role === 'admin' || r.ownerId === user.id || r.escalateToId === user.id)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative rounded-md p-2 text-ink-500 hover:bg-canvas"
        aria-label="Notifications"
      >
        <Bell size={19} />
        {mine.length > 0 && (
          <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-tone-red px-1 text-[10px] font-semibold text-white">
            {mine.length}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-30 w-80 rounded-xl border border-line bg-surface shadow-xl">
          <p className="border-b border-line px-4 py-2.5 text-sm font-semibold">
            Reminders needing attention
          </p>
          <ul className="max-h-96 overflow-y-auto">
            {mine.length === 0 && (
              <li className="px-4 py-6 text-center text-sm text-ink-400">All clear</li>
            )}
            {mine.map((r) => {
              const s = REMINDER_STATE_META[reminderState(r)]
              return (
                <li key={r.id} className="border-b border-line px-4 py-2.5 last:border-0">
                  <Link
                    to={r.link ?? '/reminders'}
                    onClick={() => setOpen(false)}
                    className="block"
                  >
                    <p className="text-sm font-medium">{r.title}</p>
                    <p className="mt-1 flex items-center gap-2 text-xs text-ink-500">
                      <Badge tone={s.tone}>{s.label}</Badge> Due {formatDate(r.dueDate)}
                    </p>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
