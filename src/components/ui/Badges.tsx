import type { ReactNode } from 'react'
import type { Priority, Tone } from '@/core/types'
import { cn, initials } from '@/core/utils'
import { TONE_SOFT, TONE_SOLID } from '@/components/ui/tones'
import { userById } from '@/core/auth/users'

/** Soft rounded badge. */
export function Badge({ tone = 'gray', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        TONE_SOFT[tone],
      )}
    >
      {children}
    </span>
  )
}

/** Solid status pill (monday-style). */
export function StatusPill({
  tone,
  label,
  className,
}: {
  tone: Tone
  label: string
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex h-7 min-w-24 items-center justify-center rounded px-2 text-xs font-medium',
        TONE_SOLID[tone],
        className,
      )}
    >
      {label}
    </span>
  )
}

export const PRIORITY_META: Record<Priority, { label: string; tone: Tone }> = {
  critical: { label: 'Critical', tone: 'red' },
  high: { label: 'High', tone: 'orange' },
  medium: { label: 'Medium', tone: 'blue' },
  low: { label: 'Low', tone: 'gray' },
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const m = PRIORITY_META[priority]
  return <Badge tone={m.tone}>{m.label}</Badge>
}

const AVATAR_TONES: Tone[] = ['blue', 'purple', 'teal', 'orange', 'green', 'red']

export function Avatar({
  userId,
  name,
  size = 26,
}: {
  userId?: string
  name?: string
  size?: number
}) {
  const n = name ?? userById(userId)?.name ?? '?'
  const tone = AVATAR_TONES[n.charCodeAt(0) % AVATAR_TONES.length]
  return (
    <span
      title={n}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-full font-semibold',
        TONE_SOLID[tone],
      )}
    >
      {initials(n)}
    </span>
  )
}

export function PersonChip({ userId }: { userId?: string }) {
  const u = userById(userId)
  if (!u) return <span className="text-ink-400">Unassigned</span>
  return (
    <span className="inline-flex items-center gap-1.5">
      <Avatar userId={userId} size={22} />
      <span className="truncate">{u.name}</span>
    </span>
  )
}
