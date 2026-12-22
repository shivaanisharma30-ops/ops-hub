import type { ComponentType, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { RoleId, Tone } from '@/core/types'

/**
 * A department module plugs into the app by exporting one ModuleDef.
 * The shell (sidebar, routing, permissions, page header, tabs) is built
 * automatically from it, so every team gets the same UI for free.
 */
export interface ModulePage {
  /** Path relative to the module, '' = module home. e.g. 'candidates' */
  path: string
  /** Tab label. Omit to hide from tabs (e.g. a detail page 'candidates/:id'). */
  label?: string
  /** Optional navigation group. Used by large umbrella modules to group tabs. */
  group?: string
  element: ReactNode | ComponentType
  /** Optional extra permission needed for this page. */
  permission?: string
}

export interface ModuleDef {
  /** Short, lowercase, unique. Used in URLs, storage keys and permissions. */
  id: string
  name: string
  description: string
  icon: LucideIcon
  tone: Tone
  /** Who owns this folder in the repo. */
  owner: string
  /** Sidebar group heading. */
  section: 'Executive & Admin' | 'Departments'
  pages: ModulePage[]
  /** Which roles can do what in this module. See core/auth/permissions.ts */
  permissions: Partial<Record<RoleId, string[]>>
  /** Optional: small widget shown on the Home overview page. */
  HomeWidget?: ComponentType
}

export const defineModule = (m: ModuleDef) => m
