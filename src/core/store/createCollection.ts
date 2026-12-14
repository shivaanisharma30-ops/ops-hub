import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Entity } from '@/core/types'
import { nowIso, uid } from '@/core/utils'
import { logActivity } from '@/core/activity/activityStore'

/**
 * createCollection — the ONE way modules store data.
 *
 * Today it saves to the browser (localStorage) so we can build the UI without
 * a backend. Later we swap the inside of this file for real API calls and
 * every module keeps working unchanged.
 *
 * Usage (inside your module):
 *   export const useInvoices = createCollection<Invoice>('finance.invoices', seedInvoices)
 *   const invoices = useInvoices((s) => s.items)
 *   useInvoices.getState().add({ ... })
 *
 * Key naming rule: '<moduleId>.<thing>'  e.g. 'recruitment.candidates'
 */
export type NewItem<T extends Entity> = Omit<T, 'id' | 'createdAt' | 'updatedAt'>

export interface CollectionState<T extends Entity> {
  items: T[]
  add: (input: NewItem<T>) => T
  update: (id: string, patch: Partial<NewItem<T>>) => void
  remove: (id: string) => void
  /** Restore the seed data (useful while developing). */
  reset: () => void
}

export function createCollection<T extends Entity>(key: string, seed: T[] = []) {
  const [moduleId] = key.split('.')
  return create<CollectionState<T>>()(
    persist(
      (set, get) => ({
        items: seed,
        add: (input) => {
          const now = nowIso()
          const item = { ...input, id: uid(), createdAt: now, updatedAt: now } as T
          set({ items: [item, ...get().items] })
          logActivity({ module: moduleId, action: 'created', entity: key, entityId: item.id })
          return item
        },
        update: (id, patch) => {
          set({
            items: get().items.map((i) =>
              i.id === id ? { ...i, ...patch, updatedAt: nowIso() } : i,
            ),
          })
          logActivity({
            module: moduleId,
            action: 'updated',
            entity: key,
            entityId: id,
            detail: Object.keys(patch).join(', '),
          })
        },
        remove: (id) => {
          set({ items: get().items.filter((i) => i.id !== id) })
          logActivity({ module: moduleId, action: 'deleted', entity: key, entityId: id })
        },
        reset: () => set({ items: seed }),
      }),
      { name: `opshub:${key}`, version: 1 },
    ),
  )
}

/** Helper for seed data so you don't have to type id/createdAt/updatedAt. */
export const seedItem = <T extends Entity>(data: NewItem<T>): T => {
  const now = nowIso()
  return { ...data, id: uid(), createdAt: now, updatedAt: now } as T
}
