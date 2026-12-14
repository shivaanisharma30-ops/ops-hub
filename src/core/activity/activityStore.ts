import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { nowIso, uid } from '@/core/utils'

/**
 * Activity log (audit trail). Every add/update/delete made through
 * createCollection is recorded automatically. The recruitment doc asks for
 * user activity to be recorded for security; this covers every module.
 */
export interface ActivityEntry {
  id: string
  at: string
  userId: string
  module: string
  action: 'created' | 'updated' | 'deleted' | string
  entity: string
  entityId?: string
  detail?: string
}

interface ActivityState {
  entries: ActivityEntry[]
  log: (e: Omit<ActivityEntry, 'id' | 'at' | 'userId'>) => void
}

let currentUserIdGetter: () => string = () => 'system'
/** Called once by the auth store so the log knows who is acting. */
export const setActivityUserGetter = (fn: () => string) => {
  currentUserIdGetter = fn
}

export const useActivity = create<ActivityState>()(
  persist(
    (set, get) => ({
      entries: [],
      log: (e) =>
        set({
          entries: [
            { ...e, id: uid(), at: nowIso(), userId: currentUserIdGetter() },
            ...get().entries,
          ].slice(0, 500),
        }),
    }),
    { name: 'opshub:activity' },
  ),
)

export const logActivity = (e: Omit<ActivityEntry, 'id' | 'at' | 'userId'>) =>
  useActivity.getState().log(e)
