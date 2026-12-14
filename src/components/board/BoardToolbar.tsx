import type { ReactNode } from 'react'
import { Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'

/** Standard toolbar above a Board: search on the left, filters + "New" on the right. */
export function BoardToolbar({
  search,
  onSearch,
  onNew,
  newLabel = 'New item',
  children,
}: {
  search: string
  onSearch: (q: string) => void
  onNew?: () => void
  newLabel?: string
  /** Extra filters / buttons. */
  children?: ReactNode
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {onNew && (
        <Button icon={<Plus size={16} />} onClick={onNew}>
          {newLabel}
        </Button>
      )}
      <div className="relative">
        <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400" />
        <input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search"
          className="h-9 w-56 rounded-md border border-line bg-surface pl-8 pr-3 text-sm outline-none focus:border-brand-500"
        />
      </div>
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </div>
  )
}

/** Simple text search across the fields you choose. */
export function searchRows<T>(rows: T[], query: string, text: (row: T) => string) {
  const q = query.trim().toLowerCase()
  return q ? rows.filter((r) => text(r).toLowerCase().includes(q)) : rows
}
