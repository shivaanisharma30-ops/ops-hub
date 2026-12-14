import {
  Component,
  createElement,
  isValidElement,
  type ComponentType,
  type ErrorInfo,
  type ReactNode,
} from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import { ShieldAlert, TriangleAlert } from 'lucide-react'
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
  if (!canView) return <NoAccess />

  const tabs = m.pages.filter(
    (p) => p.label && (!p.permission || roleHasPermission(user.role, p.permission)),
  )
  return (
    <div className="min-h-full">
      <PageHeader title={m.name} description={m.description} icon={m.icon} tone={m.tone}>
        {tabs.length > 1 && (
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
        )}
      </PageHeader>
      <div className="px-8 py-6">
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
