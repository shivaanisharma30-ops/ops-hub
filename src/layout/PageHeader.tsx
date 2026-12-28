import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { Tone } from '@/core/types'
import { cn } from '@/core/utils'
import { TONE_SOFT } from '@/components/ui/tones'

export function PageHeader({
  title,
  description,
  icon: Icon,
  tone = 'blue',
  actions,
  children,
}: {
  title: string
  description?: string
  icon?: LucideIcon
  tone?: Tone
  actions?: ReactNode
  /** Tabs go here. */
  children?: ReactNode
}) {
  return (
    <div className="border-b border-line-subtle bg-surface px-4 pt-5 md:px-8 md:pt-6">
      <div className="flex items-start gap-3 pb-4">
        {Icon && (
          <span className={cn('grid size-9 shrink-0 place-items-center rounded-md', TONE_SOFT[tone])}>
            <Icon size={20} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold tracking-[-0.02em] text-ink-900">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-sm text-ink-500">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  )
}
