import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User } from '@/core/types'
import { USERS } from '@/core/auth/users'
import { setActivityUserGetter } from '@/core/activity/activityStore'
import { roleHasPermission } from '@/core/auth/permissions'

interface AuthState {
  userId: string
  setUser: (id: string) => void
}

export const useAuth = create<AuthState>()(
  persist((set) => ({ userId: USERS[0].id, setUser: (userId) => set({ userId }) }), {
    name: 'opshub:auth',
  }),
)

setActivityUserGetter(() => useAuth.getState().userId)

export const useCurrentUser = (): User => {
  const id = useAuth((s) => s.userId)
  return USERS.find((u) => u.id === id) ?? USERS[0]
}

/** Hook: const canSeeSalary = useCan('recruitment.salary.view') */
export const useCan = (permission: string) => {
  const user = useCurrentUser()
  return roleHasPermission(user.role, permission)
}
