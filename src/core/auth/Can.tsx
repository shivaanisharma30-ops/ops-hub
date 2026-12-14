import type { ReactNode } from 'react'
import { useCan } from '@/core/auth/authStore'

/**
 * Hide anything the current user isn't allowed to see.
 *   <Can permission="recruitment.salary.view">{candidate.ctc}</Can>
 */
export function Can({
  permission,
  children,
  fallback = null,
}: {
  permission: string
  children: ReactNode
  fallback?: ReactNode
}) {
  return useCan(permission) ? <>{children}</> : <>{fallback}</>
}
