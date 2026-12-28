import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { Tone } from '@/core/types'
import { cn } from '@/core/utils'
import { TONE_SOFT } from '@/components/ui/tones'

export function Card({
  title,
  action,
  children,
  className,
  padded = true,
}: {
  title?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  padded?: boolean
}) {
  return (
    <section className={cn('rounded-lg border border-line-subtle bg-surface', className)}>
      {(title || action) && (
        <header className="flex items-center justify-between border-b border-line-subtle px-4 py-3">
          <h3 className="text-sm font-semibold text-ink-900">{title}</h3>
          {action}
        </header>
      )}
      <div className={cn(padded && 'p-4')}>{children}</div>
    </section>
  )
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'blue',
}: {
  label: string
  value: ReactNode
  hint?: string
  icon?: LucideIcon
  tone?: Tone
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-line-subtle bg-surface p-4 shadow-[0_1px_2px_rgba(11,16,21,0.03)]">
      {Icon && (
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', TONE_SOFT[tone])}>
          <Icon size={18} />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-500">{label}</p>
        <p className="mt-0.5 text-2xl font-semibold text-ink-900">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-ink-400">{hint}</p>}
      </div>
    </div>
  )
}
