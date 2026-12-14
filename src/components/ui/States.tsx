import type { ReactNode } from 'react'
import { Hammer, Inbox } from 'lucide-react'
import { Badge } from '@/components/ui/Badges'

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <span className="grid size-11 place-items-center rounded-full bg-canvas text-ink-400">
        <Inbox size={20} />
      </span>
      <p className="text-sm font-semibold">{title}</p>
      {description && <p className="max-w-sm text-sm text-ink-500">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

/** Placeholder for a feature that's planned but not built yet. */
export function ComingSoon({
  feature,
  purpose,
  owner,
}: {
  feature: string
  purpose: string
  owner?: string
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-line bg-surface px-6 py-16 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-brand-50 text-brand-600">
        <Hammer size={22} />
      </span>
      <Badge tone="purple">To build</Badge>
      <h2 className="text-lg font-semibold">{feature}</h2>
      <p className="max-w-md text-sm text-ink-500">{purpose}</p>
      {owner && <p className="text-xs text-ink-400">Owner: {owner}</p>}
    </div>
  )
}
