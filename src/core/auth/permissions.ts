import type { RoleId } from '@/core/types'
import { MODULES } from '@/modules'

/**
 * Permissions are plain strings: '<module>.<thing>.<action>'
 *   e.g. 'finance.view', 'recruitment.salary.view', 'executive.vault.edit'
 *
 * Each module declares which roles get which permissions in its own
 * index.ts (the `permissions` field), so teams never edit this file.
 * 'admin' always has everything. '*' grants everything in a module:
 *   'recruitment.*'
 */
const CORE_PERMISSIONS: Partial<Record<RoleId, string[]>> = {
  management: ['home.view'],
}

export function roleHasPermission(role: RoleId, permission: string): boolean {
  if (role === 'admin') return true
  if (permission === 'home.view') return true
  const granted = [
    ...(CORE_PERMISSIONS[role] ?? []),
    ...MODULES.flatMap((m) => m.permissions[role] ?? []),
  ]
  return granted.some(
    (p) => p === permission || (p.endsWith('.*') && permission.startsWith(p.slice(0, -1))),
  )
}
