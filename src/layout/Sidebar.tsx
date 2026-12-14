import { NavLink } from 'react-router-dom'
import { Activity, LayoutDashboard } from 'lucide-react'
import { MODULES } from '@/modules'
import { useCurrentUser } from '@/core/auth/authStore'
import { roleHasPermission } from '@/core/auth/permissions'
import { cn } from '@/core/utils'
import { TONE_TEXT } from '@/components/ui/tones'
import type { ModuleDef } from '@/core/registry'

const linkCls = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors',
    isActive ? 'bg-white/10 text-white' : 'text-white/65 hover:bg-white/5 hover:text-white',
  )

export function Sidebar() {
  const user = useCurrentUser()
  const visible = MODULES.filter((m) => roleHasPermission(user.role, `${m.id}.view`))
  const sections = [...new Set(visible.map((m) => m.section))]

  return (
    <aside className="flex w-60 shrink-0 flex-col bg-sidebar px-3 py-4">
      <div className="mb-6 flex items-center gap-2 px-2">
        <span className="grid size-8 place-items-center rounded-lg bg-brand-500 text-sm font-bold text-white">
          O
        </span>
        <div>
          <p className="text-sm font-semibold text-white">Ops Hub</p>
          <p className="text-[11px] text-white/50">Derisk360 Operations</p>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto">
        <div className="space-y-0.5">
          <NavLink to="/" end className={linkCls}>
            <LayoutDashboard size={17} /> Home
          </NavLink>
        </div>
        {sections.map((section) => (
          <div key={section}>
            <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-white/40">
              {section}
            </p>
            <div className="space-y-0.5">
              {visible
                .filter((m) => m.section === section)
                .map((m) => (
                  <ModuleLink key={m.id} m={m} />
                ))}
            </div>
          </div>
        ))}
      </nav>

      {user.role === 'admin' && (
        <NavLink to="/activity" className={linkCls}>
          <Activity size={17} /> Activity log
        </NavLink>
      )}
    </aside>
  )
}

function ModuleLink({ m }: { m: ModuleDef }) {
  const Icon = m.icon
  return (
    <NavLink to={`/${m.id}`} className={linkCls}>
      <Icon size={17} className={TONE_TEXT[m.tone]} />
      {m.name}
    </NavLink>
  )
}
