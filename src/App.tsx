import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { MODULES } from '@/modules'
import { AppShell } from '@/layout/AppShell'
import { ModuleLayout } from '@/layout/ModuleLayout'
import { HomePage } from '@/pages/HomePage'
import { ActivityPage } from '@/pages/ActivityPage'
import { EmptyState } from '@/components/ui'

/** Routes are generated from the module registry, so modules never edit this file. */
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="activity" element={<ActivityPage />} />
          {MODULES.map((m) => (
            <Route key={m.id} path={`${m.id}/*`} element={<ModuleLayout module={m} />} />
          ))}
          <Route path="*" element={<EmptyState title="Page not found" />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
