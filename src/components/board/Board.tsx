import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { Priority, StatusOption, Tone } from '@/core/types'
import { cn, daysUntil, formatDate, formatMoney } from '@/core/utils'
import { PersonChip, PRIORITY_META, PriorityBadge } from '@/components/ui/Badges'
import { TONE_SOLID, TONE_TEXT, TONE_BORDER } from '@/components/ui/tones'

/**
 * <Board> — the monday.com-style table every module uses for its trackers.
 *
 * Give it rows + column definitions; it handles grouping, colours, status
 * dropdowns, dates (overdue in red), people and money formatting.
 *
 *   <Board
 *     rows={candidates}
 *     title={(c) => c.name}
 *     groupOf={(c) => c.stage}
 *     groups={STAGES}
 *     columns={[
 *       { key: 'stage', header: 'Stage', type: 'status', options: STAGES,
 *         value: (c) => c.stage, onChange: (c, v) => update(c.id, { stage: v }) },
 *       { key: 'owner', header: 'Recruiter', type: 'person', value: (c) => c.recruiterId },
 *       { key: 'joining', header: 'Joining', type: 'date', value: (c) => c.joiningDate },
 *     ]}
 *   />
 */
export type ColumnType =
  'text' | 'status' | 'person' | 'date' | 'priority' | 'number' | 'currency' | 'custom'

export interface BoardColumn<T> {
  key: string
  header: string
  type?: ColumnType
  /** Column width in px. */
  width?: number
  value?: (row: T) => unknown
  /** For type 'custom' (or to override any type). */
  render?: (row: T) => ReactNode
  /** For type 'status'. */
  options?: StatusOption[]
  /** For type 'status': makes the pill clickable to change value. */
  onChange?: (row: T, value: string) => void
  /** For type 'date': don't colour overdue dates red. */
  noOverdue?: boolean
  currency?: string
}

export interface BoardGroup {
  id: string
  label: string
  tone: Tone
}

interface BoardProps<T extends { id: string }> {
  rows: T[]
  columns: BoardColumn<T>[]
  /** The main (first) column, e.g. task name. */
  title: (row: T) => ReactNode
  titleHeader?: string
  groups?: BoardGroup[]
  groupOf?: (row: T) => string
  onRowClick?: (row: T) => void
  emptyText?: string
}

const DEFAULT_WIDTH: Record<ColumnType, number> = {
  text: 180,
  status: 140,
  person: 150,
  date: 120,
  priority: 110,
  number: 100,
  currency: 120,
  custom: 160,
}

export function Board<T extends { id: string }>({
  rows,
  columns,
  title,
  titleHeader = 'Item',
  groups,
  groupOf,
  onRowClick,
  emptyText = 'Nothing here yet.',
}: BoardProps<T>) {
  if (groups && groupOf) {
    const known = new Set(groups.map((g) => g.id))
    const other = rows.filter((r) => !known.has(groupOf(r)))
    return (
      <div className="space-y-6">
        {groups.map((g) => (
          <BoardGroupTable
            key={g.id}
            group={g}
            rows={rows.filter((r) => groupOf(r) === g.id)}
            {...{ columns, title, titleHeader, onRowClick }}
          />
        ))}
        {other.length > 0 && (
          <BoardGroupTable
            group={{ id: '_other', label: 'Other', tone: 'gray' }}
            rows={other}
            {...{ columns, title, titleHeader, onRowClick }}
          />
        )}
      </div>
    )
  }
  return (
    <BoardGroupTable
      group={{ id: '_all', label: '', tone: 'blue' }}
      rows={rows}
      emptyText={emptyText}
      {...{ columns, title, titleHeader, onRowClick }}
    />
  )
}

function BoardGroupTable<T extends { id: string }>({
  group,
  rows,
  columns,
  title,
  titleHeader,
  onRowClick,
  emptyText,
}: {
  group: BoardGroup
  rows: T[]
  columns: BoardColumn<T>[]
  title: (row: T) => ReactNode
  titleHeader: string
  onRowClick?: (row: T) => void
  emptyText?: string
}) {
  const [open, setOpen] = useState(true)
  const showHeader = group.label !== ''

  return (
    <div>
      {showHeader && (
        <button
          onClick={() => setOpen(!open)}
          className={cn(
            'mb-2 flex items-center gap-1.5 text-sm font-semibold',
            TONE_TEXT[group.tone],
          )}
        >
          {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          {group.label}
          <span className="font-normal text-ink-400">({rows.length})</span>
        </button>
      )}
      {open && (
        <div className="overflow-x-auto rounded-lg border border-line-subtle bg-surface">
          <table
            className="w-full table-fixed border-collapse text-sm"
            style={{
              minWidth:
                280 + columns.reduce((t, c) => t + (c.width ?? DEFAULT_WIDTH[c.type ?? 'text']), 0),
            }}
          >
            <thead>
              <tr className="border-b border-line-subtle bg-canvas/60 text-left text-xs font-medium text-ink-500">
                <th className={cn('border-l-4 px-3 py-2 font-medium', TONE_BORDER[group.tone])}>
                  {titleHeader}
                </th>
                {columns.map((c) => (
                  <th
                    key={c.key}
                    style={{ width: c.width ?? DEFAULT_WIDTH[c.type ?? 'text'] }}
                    className="border-l border-line px-2 py-2 text-center font-medium"
                  >
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className={cn(
                      'border-l-4 px-3 py-4 text-center text-ink-400',
                      TONE_BORDER[group.tone],
                    )}
                  >
                    {emptyText ?? 'No items'}
                  </td>
                </tr>
              )}
              {rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => onRowClick?.(row)}
                  className={cn(
                    'border-b border-line last:border-0 hover:bg-canvas/70',
                    onRowClick && 'cursor-pointer',
                  )}
                >
                  <td
                    className={cn(
                      'border-l-4 px-3 py-2 font-medium text-ink-900',
                      TONE_BORDER[group.tone],
                    )}
                  >
                    {title(row)}
                  </td>
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className="border-l border-line px-1.5 py-1 text-center text-ink-700"
                    >
                      <Cell column={c} row={row} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function Cell<T>({ column: c, row }: { column: BoardColumn<T>; row: T }) {
  if (c.render) return <>{c.render(row)}</>
  const v = c.value?.(row)
  switch (c.type ?? 'text') {
    case 'status':
      return <StatusCell column={c} row={row} value={String(v ?? '')} />
    case 'person':
      return (
        <span className="flex justify-center">
          <PersonChip userId={v as string} />
        </span>
      )
    case 'date': {
      if (!v) return <span className="text-ink-400">—</span>
      const overdue = !c.noOverdue && daysUntil(v as string) < 0
      return (
        <span className={cn('whitespace-nowrap', overdue && 'font-medium text-tone-red')}>
          {formatDate(v as string)}
        </span>
      )
    }
    case 'priority':
      return typeof v === 'string' && v in PRIORITY_META ? (
        <PriorityBadge priority={v as Priority} />
      ) : null
    case 'currency':
      return (
        <span className="tabular-nums">
          {typeof v === 'number' ? formatMoney(v, c.currency) : '—'}
        </span>
      )
    case 'number':
      return <span className="tabular-nums">{v as number}</span>
    default:
      return <span className="block truncate">{(v as ReactNode) ?? '—'}</span>
  }
}

function StatusCell<T>({ column, row, value }: { column: BoardColumn<T>; row: T; value: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const opt = column.options?.find((o) => o.value === value)
  const editable = !!column.onChange

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  return (
    <div ref={ref} className="relative" onClick={(e) => editable && e.stopPropagation()}>
      <button
        disabled={!editable}
        onClick={() => setOpen(!open)}
        className={cn(
          'flex h-8 w-full items-center justify-center rounded text-xs font-medium',
          TONE_SOLID[opt?.tone ?? 'gray'],
          editable && 'cursor-pointer hover:opacity-90',
        )}
      >
        {opt?.label ?? (value || '—')}
      </button>
      {open && (
        <div className="absolute left-1/2 top-9 z-20 w-44 -translate-x-1/2 space-y-1 rounded-lg border border-line bg-surface p-2 shadow-lg">
          {column.options?.map((o) => (
            <button
              key={o.value}
              onClick={() => {
                column.onChange?.(row, o.value)
                setOpen(false)
              }}
              className={cn(
                'flex h-7 w-full items-center justify-center rounded text-xs font-medium',
                TONE_SOLID[o.tone],
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
