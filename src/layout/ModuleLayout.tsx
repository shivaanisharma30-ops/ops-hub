import {
  Component,
  createElement,
  isValidElement,
  useEffect,
  useState,
  type ComponentType,
  type ErrorInfo,
  type ReactNode,
} from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { ChevronDown, ShieldAlert, TriangleAlert } from 'lucide-react'
import type { ModuleDef, ModulePage } from '@/core/registry'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { roleHasPermission } from '@/core/auth/permissions'
import { cn } from '@/core/utils'
import { PageHeader } from '@/layout/PageHeader'
import { EmptyState } from '@/components/ui'

/**
 * Wraps every module: header + tabs + routing + permission check + error
 * boundary. Modules never need to build their own page chrome.
 */
export function ModuleLayout({ module: m }: { module: ModuleDef }) {
  const user = useCurrentUser()
  const canView = useCan(`${m.id}.view`)
  const location = useLocation()

  const tabs = m.pages.filter(
    (p) => p.label && (!p.permission || roleHasPermission(user.role, p.permission)),
  )
  const grouped = tabs.some((page) => page.group)
  const groups = grouped
    ? [...new Set(tabs.map((page) => page.group ?? 'General'))]
    : []
  const activeGroup = tabs.find((page) => {
    const target = page.path ? `/${m.id}/${page.path}` : `/${m.id}`
    return location.pathname === target
  })?.group ?? (location.pathname === `/${m.id}` ? tabs[0]?.group : undefined)
  const storageKey = `opshub:${m.id}:expanded-navigation-group`
  const [expandedGroup, setExpandedGroup] = useState<string | null>(() => {
    if (activeGroup) return activeGroup
    if (typeof window === 'undefined') return null
    return window.sessionStorage.getItem(storageKey)
  })

  useEffect(() => {
    if (activeGroup) {
      setExpandedGroup(activeGroup)
      window.sessionStorage.setItem(storageKey, activeGroup)
    }
  }, [activeGroup, storageKey])

  const toggleGroup = (group: string) => {
    setExpandedGroup((current) => {
      const next = current === group ? null : group
      if (next) window.sessionStorage.setItem(storageKey, next)
      else window.sessionStorage.removeItem(storageKey)
      return next
    })
  }

  if (!canView) return <NoAccess />

  return (
    <div className="min-h-full">
      <PageHeader title={m.name} description={m.description} icon={m.icon} tone={m.tone}>
        {tabs.length > 1 && (
          grouped ? (
            <ModuleGroupNavigation
              moduleId={m.id}
              tabs={tabs}
              groups={groups}
              activeGroup={activeGroup}
              expandedGroup={expandedGroup}
              onToggle={toggleGroup}
            />
          ) : (
            <nav className="-mb-px flex gap-5 overflow-x-auto">
              {tabs.map((p) => (
                <NavLink
                  key={p.path}
                  to={p.path === '' ? `/${m.id}` : `/${m.id}/${p.path}`}
                  end
                  className={({ isActive }) =>
                    cn(
                      'whitespace-nowrap border-b-2 pb-2.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'border-brand-600 text-brand-600'
                        : 'border-transparent text-ink-500 hover:text-ink-900',
                    )
                  }
                >
                  {p.label}
                </NavLink>
              ))}
            </nav>
          )
        )}
      </PageHeader>
      <div className="mx-auto w-full max-w-[1600px] px-4 py-5 md:px-8 md:py-6">
        <ModuleErrorBoundary moduleName={m.name} owner={m.owner}>
          <Routes>
            {m.pages.map((p) => (
              <Route
                key={p.path}
                {...(p.path === '' ? { index: true } : { path: p.path })}
                element={<GatedPage page={p} />}
              />
            ))}
            <Route path="*" element={<EmptyState title="Page not found" />} />
          </Routes>
        </ModuleErrorBoundary>
      </div>
    </div>
  )
}

function ModuleGroupNavigation({
  moduleId,
  tabs,
  groups,
  activeGroup,
  expandedGroup,
  onToggle,
}: {
  moduleId: string
  tabs: ModulePage[]
  groups: string[]
  activeGroup?: string
  expandedGroup: string | null
  onToggle: (group: string) => void
}) {
  const visibleGroup = expandedGroup
  return (
    <nav aria-label={`${moduleId} sections`} className="-mb-px border-t border-line pt-2">
      <div className="flex flex-wrap gap-2">
        {groups.map((group) => {
          const expanded = visibleGroup === group
          const containsActivePage = activeGroup === group
          return (
            <button
              key={group}
              type="button"
              aria-expanded={expanded}
              onClick={() => onToggle(group)}
              className={cn(
                'inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors',
                expanded || containsActivePage
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-ink-500 hover:bg-canvas hover:text-ink-900',
              )}
            >
              {group}
              <ChevronDown size={15} className={cn('transition-transform', expanded && 'rotate-180')} />
            </button>
          )
        })}
      </div>
      {visibleGroup && (
        <div className="mt-2 flex flex-wrap gap-1.5 pb-2" aria-label={`${visibleGroup} pages`}>
          {tabs
            .filter((page) => (page.group ?? 'General') === visibleGroup)
            .map((page) => (
              <NavLink
                key={page.path}
                to={page.path ? `/${moduleId}/${page.path}` : `/${moduleId}`}
                end
                className={({ isActive }) =>
                  cn(
                    'inline-flex min-h-9 items-center rounded-md px-3 text-sm transition-colors',
                    isActive
                      ? 'bg-brand-600 font-medium text-white'
                      : 'text-ink-700 hover:bg-canvas',
                  )
                }
              >
                {page.label}
              </NavLink>
            ))}
        </div>
      )}
    </nav>
  )
}

function GatedPage({ page }: { page: ModulePage }) {
  const allowed = useCan(page.permission ?? 'home.view')
  if (!allowed) return <NoAccess />
  return isValidElement(page.element) ? page.element : createElement(page.element as ComponentType)
}

function NoAccess() {
  return (
    <div className="grid h-full place-items-center p-12 text-center">
      <div>
        <ShieldAlert className="mx-auto mb-2 text-ink-400" />
        <p className="font-semibold">You don't have access to this area</p>
        <p className="text-sm text-ink-500">Ask an admin if you think you should.</p>
      </div>
    </div>
  )
}

class ModuleErrorBoundary extends Component<
  { moduleName: string; owner: string; children: ReactNode },
  { error?: Error }
> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[${this.props.moduleName}]`, error, info)
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="rounded-xl border border-tone-red/30 bg-tone-red/5 p-6">
        <p className="flex items-center gap-2 font-semibold text-tone-red">
          <TriangleAlert size={18} /> Something broke in {this.props.moduleName}
        </p>
        <p className="mt-1 text-sm text-ink-700">
          The rest of the app still works. Module owner: {this.props.owner}.
        </p>
        <pre className="mt-3 overflow-x-auto rounded bg-surface p-3 text-xs text-ink-500">
          {this.state.error.message}
        </pre>
      </div>
    )
  }
}
