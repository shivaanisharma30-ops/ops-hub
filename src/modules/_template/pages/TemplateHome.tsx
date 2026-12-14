import { useState } from 'react'
import type { Entity, StatusOption } from '@/core/types'
import { createCollection } from '@/core/store/createCollection'
import { Board, BoardToolbar, searchRows } from '@/components/ui'
import { daysFromToday } from '@/core/utils'
import { useCurrentUser } from '@/core/auth/authStore'

// 1. Describe your record
interface Item extends Entity {
  title: string
  ownerId: string
  status: 'todo' | 'doing' | 'done'
  dueDate: string
}

// 2. Define the status colours
const STATUS: StatusOption[] = [
  { value: 'todo', label: 'To do', tone: 'gray' },
  { value: 'doing', label: 'Doing', tone: 'orange' },
  { value: 'done', label: 'Done', tone: 'green' },
]

// 3. Create the collection (key = '<moduleId>.<thing>'). Usually lives in ../data.ts
const useItems = createCollection<Item>('template.items')

// 4. Render a Board
export function TemplateHome() {
  const items = useItems((s) => s.items)
  const { add, update } = useItems.getState()
  const me = useCurrentUser()
  const [q, setQ] = useState('')

  return (
    <>
      <BoardToolbar
        search={q}
        onSearch={setQ}
        onNew={() =>
          add({ title: 'New item', ownerId: me.id, status: 'todo', dueDate: daysFromToday(7) })
        }
      />
      <Board
        rows={searchRows(items, q, (i) => i.title)}
        title={(i) => i.title}
        columns={[
          { key: 'owner', header: 'Owner', type: 'person', value: (i) => i.ownerId },
          {
            key: 'status',
            header: 'Status',
            type: 'status',
            options: STATUS,
            value: (i) => i.status,
            onChange: (i, v) => update(i.id, { status: v as Item['status'] }),
          },
          { key: 'due', header: 'Due', type: 'date', value: (i) => i.dueDate },
        ]}
      />
    </>
  )
}
