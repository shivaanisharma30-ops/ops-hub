import { useState } from 'react'
import {
  Board,
  BoardToolbar,
  Button,
  Card,
  Field,
  Input,
  Modal,
  Badge,
} from '@/components/ui'
import { useCan } from '@/core/auth/authStore'
import { useDepartments, useEntities, useLocations, useEmployees } from '@/modules/hr/data'
import type { Department, WorkLocation } from '@/modules/hr/types'

export default function Organisation({ initialView = 'departments' }: { initialView?: 'departments' | 'locations' | 'entities' } = {}) {
  const departments = useDepartments((s) => s.items)
  const departmentAdd = useDepartments((s) => s.add)
  const departmentUpdate = useDepartments((s) => s.update)
  const locations = useLocations((s) => s.items)
  const locationAdd = useLocations((s) => s.add)
  const locationUpdate = useLocations((s) => s.update)
  const entities = useEntities((s) => s.items)
  const entityAdd = useEntities((s) => s.add)
  const employees = useEmployees((s) => s.items)
  const canManage = useCan('hr.settings.manage')
  const [view, setView] = useState<'departments' | 'locations' | 'entities'>(initialView)
  const [departmentModal, setDepartmentModal] = useState<Department | 'new' | null>(null)
  const [departmentForm, setDepartmentForm] = useState({ name: '', code: '', headUserId: '', active: true })
  const [locationModal, setLocationModal] = useState<WorkLocation | 'new' | null>(null)
  const [locationForm, setLocationForm] = useState({ name: '', city: '', country: '', address: '', active: true })
  const [entityModal, setEntityModal] = useState(false)
  const [entityForm, setEntityForm] = useState({ name: '', country: '', registrationNumber: '', active: true })

  const openDepartment = (item?: Department) => {
    setDepartmentForm(item ? { name: item.name, code: item.code, headUserId: item.headUserId ?? '', active: item.active } : { name: '', code: '', headUserId: '', active: true })
    setDepartmentModal(item ?? 'new')
  }
  const openLocation = (item?: WorkLocation) => {
    setLocationForm(item ? { name: item.name, city: item.city, country: item.country, address: item.address ?? '', active: item.active } : { name: '', city: '', country: '', address: '', active: true })
    setLocationModal(item ?? 'new')
  }

  return (
    <div className="space-y-4">
      <Card padded>
        <div className="flex gap-2">
          {(['departments', 'locations', 'entities'] as const).map((item) => (
            <Button key={item} size="sm" variant={view === item ? 'primary' : 'ghost'} onClick={() => setView(item)}>
              {item[0].toUpperCase() + item.slice(1)}
            </Button>
          ))}
        </div>
      </Card>

      {view === 'departments' && (
        <>
          <BoardToolbar search="" onSearch={() => undefined} onNew={canManage ? () => openDepartment() : undefined} newLabel="Add department" />
          <Board
            rows={departments}
            title={(item) => item.name}
            titleHeader="Department"
            columns={[
              { key: 'code', header: 'Code', value: (item) => item.code },
              { key: 'head', header: 'Department head', type: 'person', value: (item) => item.headUserId },
              { key: 'employees', header: 'Employees', type: 'number', value: (item) => employees.filter((e) => e.departmentId === item.id).length },
              { key: 'status', header: 'Status', render: (item) => <Badge tone={item.active ? 'green' : 'gray'}>{item.active ? 'Active' : 'Inactive'}</Badge> },
              { key: 'actions', header: 'Actions', render: (item) => canManage ? <Button size="sm" variant="ghost" onClick={() => openDepartment(item)}>Edit</Button> : null },
            ]}
            emptyText="No departments configured"
          />
        </>
      )}

      {view === 'locations' && (
        <>
          <BoardToolbar search="" onSearch={() => undefined} onNew={canManage ? () => openLocation() : undefined} newLabel="Add location" />
          <Board rows={locations} title={(item) => item.name} titleHeader="Location" columns={[
            { key: 'city', header: 'City', value: (item) => item.city },
            { key: 'country', header: 'Country', value: (item) => item.country },
            { key: 'employees', header: 'Employees', type: 'number', value: (item) => employees.filter((e) => e.workLocation === item.id).length },
            { key: 'status', header: 'Status', render: (item) => <Badge tone={item.active ? 'green' : 'gray'}>{item.active ? 'Active' : 'Inactive'}</Badge> },
            { key: 'actions', header: 'Actions', render: (item) => canManage ? <Button size="sm" variant="ghost" onClick={() => openLocation(item)}>Edit</Button> : null },
          ]} emptyText="No work locations configured" />
        </>
      )}

      {view === 'entities' && (
        <>
          <BoardToolbar search="" onSearch={() => undefined} onNew={canManage ? () => setEntityModal(true) : undefined} newLabel="Add entity" />
          <Board rows={entities} title={(item) => item.name} titleHeader="Company entity" columns={[
            { key: 'country', header: 'Country', value: (item) => item.country },
            { key: 'registration', header: 'Registration', value: (item) => item.registrationNumber || '—' },
            { key: 'status', header: 'Status', render: (item) => <Badge tone={item.active ? 'green' : 'gray'}>{item.active ? 'Active' : 'Inactive'}</Badge> },
          ]} emptyText="No company entities configured" />
        </>
      )}

      <Modal open={departmentModal !== null} onClose={() => setDepartmentModal(null)} title={departmentModal === 'new' ? 'Add department' : 'Edit department'}
        footer={<><Button variant="ghost" onClick={() => setDepartmentModal(null)}>Cancel</Button><Button onClick={() => {
          if (!departmentForm.name.trim() || !departmentForm.code.trim()) return
          if (departmentModal === 'new') departmentAdd(departmentForm)
          else if (departmentModal) departmentUpdate(departmentModal.id, departmentForm)
          setDepartmentModal(null)
        }}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Department name"><Input value={departmentForm.name} onChange={(e) => setDepartmentForm({ ...departmentForm, name: e.target.value })} /></Field>
          <Field label="Department code"><Input value={departmentForm.code} onChange={(e) => setDepartmentForm({ ...departmentForm, code: e.target.value })} /></Field>
          <Field label="Department head" className="sm:col-span-2"><Input value={departmentForm.headUserId} placeholder="User ID, e.g. u-ceo" onChange={(e) => setDepartmentForm({ ...departmentForm, headUserId: e.target.value })} /></Field>
        </div>
      </Modal>

      <Modal open={locationModal !== null} onClose={() => setLocationModal(null)} title={locationModal === 'new' ? 'Add location' : 'Edit location'}
        footer={<><Button variant="ghost" onClick={() => setLocationModal(null)}>Cancel</Button><Button onClick={() => {
          if (!locationForm.name.trim()) return
          if (locationModal === 'new') locationAdd(locationForm)
          else if (locationModal) locationUpdate(locationModal.id, locationForm)
          setLocationModal(null)
        }}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Location name"><Input value={locationForm.name} onChange={(e) => setLocationForm({ ...locationForm, name: e.target.value })} /></Field>
          <Field label="City"><Input value={locationForm.city} onChange={(e) => setLocationForm({ ...locationForm, city: e.target.value })} /></Field>
          <Field label="Country"><Input value={locationForm.country} onChange={(e) => setLocationForm({ ...locationForm, country: e.target.value })} /></Field>
          <Field label="Address"><Input value={locationForm.address} onChange={(e) => setLocationForm({ ...locationForm, address: e.target.value })} /></Field>
        </div>
      </Modal>

      <Modal open={entityModal} onClose={() => setEntityModal(false)} title="Add company entity"
        footer={<><Button variant="ghost" onClick={() => setEntityModal(false)}>Cancel</Button><Button onClick={() => {
          if (!entityForm.name.trim()) return
          entityAdd(entityForm)
          setEntityModal(false)
        }}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Entity name"><Input value={entityForm.name} onChange={(e) => setEntityForm({ ...entityForm, name: e.target.value })} /></Field>
          <Field label="Country"><Input value={entityForm.country} onChange={(e) => setEntityForm({ ...entityForm, country: e.target.value })} /></Field>
          <Field label="Registration number" className="sm:col-span-2"><Input value={entityForm.registrationNumber} onChange={(e) => setEntityForm({ ...entityForm, registrationNumber: e.target.value })} /></Field>
        </div>
      </Modal>
    </div>
  )
}
