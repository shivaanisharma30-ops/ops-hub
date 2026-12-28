import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Activity, LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { MODULES } from '@/modules'
import { useCurrentUser } from '@/core/auth/authStore'
import { roleHasPermission } from '@/core/auth/permissions'
import { cn } from '@/core/utils'
import type { ModuleDef } from '@/core/registry'

const linkCls = ({ isActive }: { isActive: boolean }) =>
  cn(
    'group flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium transition-colors',
    isActive
      ? 'bg-brand-50 text-brand-700'
      : 'text-ink-700 hover:bg-canvas hover:text-ink-900',
  )

export function Sidebar() {
  const user = useCurrentUser()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const visible = MODULES.filter((m) => roleHasPermission(user.role, `${m.id}.view`))
  const sections = [...new Set(visible.map((m) => m.section))]

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="fixed left-3 top-3 z-40 grid size-9 place-items-center rounded-md border border-line bg-surface text-ink-700 shadow-sm md:hidden"
        aria-label="Open navigation"
      >
        <Menu size={18} />
      </button>
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-ink-900/30 backdrop-blur-[2px] md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        />
      )}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex shrink-0 flex-col border-r border-line bg-sidebar px-3 py-3 transition-[width,transform] duration-150 md:relative md:z-auto md:translate-x-0',
          collapsed ? 'md:w-[72px]' : 'md:w-[240px]',
          mobileOpen ? 'w-[240px] translate-x-0' : 'w-[240px] -translate-x-full',
        )}
      >
        <div className={cn('mb-5 flex h-10 items-center', collapsed ? 'md:justify-center' : 'justify-between px-1')}>
          <NavLink to="/" end className="flex min-w-0 items-center gap-2" onClick={() => setMobileOpen(false)}>
            <img
              src="/assets/derisk360-logo.png"
              alt=""
              className="size-7 shrink-0 object-contain"
            />
            <div className={cn('min-w-0', collapsed && 'md:hidden')}>
              <p className="truncate text-sm font-semibold text-ink-900">Ops Hub</p>
              <p className="truncate text-[10px] font-medium uppercase tracking-[0.08em] text-ink-400">
                by Derisk360
              </p>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="grid size-8 place-items-center rounded-md text-ink-500 hover:bg-canvas md:hidden"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-0.5">
          <div className="space-y-1">
            <NavLink to="/" end className={linkCls} title="Home" onClick={() => setMobileOpen(false)}>
              <LayoutDashboard size={17} className="shrink-0" />
              <span className={cn(collapsed && 'md:hidden')}>Home</span>
            </NavLink>
          </div>
          {sections.map((section) => (
            <div key={section}>
              <p className={cn('mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-400', collapsed && 'md:hidden')}>
                {section}
              </p>
              <div className="space-y-1">
                {visible
                  .filter((m) => m.section === section)
                  .map((m) => (
                    <ModuleLink key={m.id} m={m} collapsed={collapsed} onNavigate={() => setMobileOpen(false)} />
                  ))}
              </div>
            </div>
          ))}
        </nav>

        {user.role === 'admin' && (
          <NavLink to="/activity" className={cn(linkCls, 'mb-1')} title="Activity log" onClick={() => setMobileOpen(false)}>
            <Activity size={17} className="shrink-0" />
            <span className={cn(collapsed && 'md:hidden')}>Activity log</span>
          </NavLink>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className="hidden h-9 items-center justify-center rounded-md text-ink-400 hover:bg-canvas hover:text-ink-700 md:flex"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </aside>
    </>
  )
}

function ModuleLink({ m, collapsed, onNavigate }: { m: ModuleDef; collapsed: boolean; onNavigate: () => void }) {
  const Icon = m.icon
  return (
    <NavLink to={`/${m.id}`} className={linkCls} title={m.name} onClick={onNavigate}>
      <Icon size={17} className="shrink-0" />
      <span className={cn('truncate', collapsed && 'md:hidden')}>{m.name}</span>
    </NavLink>
  )
}
