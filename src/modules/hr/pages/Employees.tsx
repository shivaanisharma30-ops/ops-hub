import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Board,
  BoardToolbar,
  Button,
  Field,
  Input,
  Modal,
  Select,
  Textarea,
  searchRows,
} from '@/components/ui'
import { useCan } from '@/core/auth/authStore'
import { todayStr } from '@/core/utils'
import { useDepartments, useEmployees, useLocations } from '@/modules/hr/data'
import type { Employee } from '@/modules/hr/types'
import { EmployeeImport } from '@/modules/hr/components/EmployeeImport'
import { hasDemoEmployees, removeHrDemoData, seedHrDemoData } from '@/modules/hr/lib/demoData'

const EMPLOYMENT_TYPES: { value: Employee['employmentType']; label: string }[] = [
  { value: 'full_time', label: 'Full time' },
  { value: 'part_time', label: 'Part time' },
  { value: 'contract', label: 'Contract' },
  { value: 'intern', label: 'Intern' },
  { value: 'consultant', label: 'Consultant' },
]

const EMPLOYMENT_STATUSES: { value: Employee['employmentStatus']; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'probation', label: 'Probation' },
  { value: 'notice', label: 'Notice' },
  { value: 'on_leave', label: 'On leave' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'terminated', label: 'Terminated' },
]

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active', tone: 'green' as const },
  { value: 'probation', label: 'Probation', tone: 'orange' as const },
  { value: 'notice', label: 'Notice', tone: 'red' as const },
  { value: 'on_leave', label: 'On leave', tone: 'blue' as const },
  { value: 'inactive', label: 'Inactive', tone: 'gray' as const },
  { value: 'terminated', label: 'Terminated', tone: 'gray' as const },
]

const emptyEmployee: Omit<Employee, 'id' | 'createdAt' | 'updatedAt'> = {
  employeeNumber: '',
  firstName: '',
  lastName: '',
  workEmail: '',
  jobTitle: '',
  employmentType: 'full_time',
  employmentStatus: 'active',
  workMode: 'office',
  joiningDate: todayStr(),
}

export default function Employees() {
  const employees = useEmployees((s) => s.items)
  const add = useEmployees((s) => s.add)
  const update = useEmployees((s) => s.update)
  const departments = useDepartments((s) => s.items)
  const locations = useLocations((s) => s.items)
  const canCreate = useCan('hr.employees.create')
  const canEdit = useCan('hr.employees.edit')
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [department, setDepartment] = useState('all')
  const [employmentType, setEmploymentType] = useState('all')
  const [sort, setSort] = useState('name')
  const [location, setLocation] = useState('all')
  const [page, setPage] = useState(1)
  const [importOpen, setImportOpen] = useState(false)
  const [saveError, setSaveError] = useState('')
  const pageSize = 10
  const [editing, setEditing] = useState<Employee | null | 'new'>(null)
  const [form, setForm] = useState(emptyEmployee)

  const openNew = () => {
    setSaveError('')
    setForm({ ...emptyEmployee, employeeNumber: `EMP-${String(employees.length + 1).padStart(4, '0')}` })
    setEditing('new')
  }
  const openEdit = (employee: Employee) => {
    setSaveError('')
    setForm(employee)
    setEditing(employee)
  }

  const rows = useMemo(() => {
    const filtered = employees.filter((e) =>
      (status === 'all' || e.employmentStatus === status) &&
      (department === 'all' || e.departmentId === department) &&
      (location === 'all' || e.workLocation === location) &&
      (employmentType === 'all' || e.employmentType === employmentType),
    )
    const found = searchRows(filtered, q, (e) =>
      `${e.employeeNumber} ${e.firstName} ${e.lastName} ${e.preferredName ?? ''} ${e.workEmail} ${e.jobTitle}`,
    )
    return [...found].sort((a, b) =>
      sort === 'joining'
        ? b.joiningDate.localeCompare(a.joiningDate)
        : `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`),
    )
  }, [department, employees, employmentType, location, q, sort, status])

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
  const pagedRows = rows.slice((page - 1) * pageSize, page * pageSize)

  const save = () => {
    if (!form.firstName.trim() || !form.lastName.trim() || !form.workEmail.trim() || !form.employeeNumber.trim()) return
    const editingId = editing !== null && editing !== 'new' ? editing.id : null
    const duplicateNumber = employees.some((employee) =>
      employee.employeeNumber.toLowerCase() === form.employeeNumber.trim().toLowerCase() &&
      (editingId === null || employee.id !== editingId),
    )
    const duplicateEmail = employees.some((employee) =>
      employee.workEmail.toLowerCase() === form.workEmail.trim().toLowerCase() &&
      (editingId === null || employee.id !== editingId),
    )
    if (duplicateNumber) {
      setSaveError('Employee number already exists.')
      return
    }
    if (duplicateEmail) {
      setSaveError('Work email already exists.')
      return
    }
    setSaveError('')
    if (editing === 'new') add(form)
    else if (editing) update(editing.id, form)
    setEditing(null)
  }

  return (
    <div>
      <BoardToolbar
        search={q}
        onSearch={setQ}
        onNew={canCreate ? openNew : undefined}
        newLabel="Add employee"
      >
        {canCreate && <Button size="sm" variant="secondary" onClick={() => setImportOpen(true)}>Import Employees</Button>}
        {canCreate && !hasDemoEmployees() && <Button size="sm" variant="ghost" onClick={() => { seedHrDemoData(); setPage(1) }}>Load demo data</Button>}
        {canCreate && hasDemoEmployees() && <Button size="sm" variant="ghost" onClick={removeHrDemoData}>Remove demo data</Button>}
        <Select
          aria-label="Employment type"
          value={employmentType}
          onChange={(e) => { setEmploymentType(e.target.value); setPage(1) }}
          className="w-40"
          options={[{ value: 'all', label: 'All types' }, ...EMPLOYMENT_TYPES]}
        />
        <Select
          aria-label="Location"
          value={location}
          onChange={(e) => { setLocation(e.target.value); setPage(1) }}
          className="w-44"
          options={[{ value: 'all', label: 'All locations' }, ...locations.map((item) => ({ value: item.id, label: item.name }))]}
        />
        <Select
          aria-label="Employment status"
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1) }}
          className="w-40"
          options={[{ value: 'all', label: 'All statuses' }, ...EMPLOYMENT_STATUSES]}
        />
        <Select
          aria-label="Department"
          value={department}
          onChange={(e) => { setDepartment(e.target.value); setPage(1) }}
          className="w-44"
          options={[{ value: 'all', label: 'All departments' }, ...departments.map((d) => ({ value: d.id, label: d.name }))]}
        />
        <Select
          aria-label="Sort"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="w-36"
          options={[
            { value: 'name', label: 'Name A-Z' },
            { value: 'joining', label: 'Latest joiners' },
          ]}
        />
      </BoardToolbar>
      <Board
        rows={pagedRows}
        title={(employee) => (
          <button onClick={() => navigate(`/hr/employees/${employee.id}`)} className="text-left">
            <span className="block">{employee.preferredName || `${employee.firstName} ${employee.lastName}`}</span>
            <span className="block text-xs font-normal text-ink-400">{employee.employeeNumber}</span>
          </button>
        )}
        titleHeader="Employee"
        onRowClick={(employee) => navigate(`/hr/employees/${employee.id}`)}
        columns={[
          { key: 'role', header: 'Job title', value: (employee) => employee.jobTitle },
          { key: 'department', header: 'Department', render: (employee) => departments.find((d) => d.id === employee.departmentId)?.name ?? '—' },
          { key: 'manager', header: 'Manager', type: 'person', value: (employee) => employee.managerId },
          { key: 'type', header: 'Type', render: (employee) => EMPLOYMENT_TYPES.find((t) => t.value === employee.employmentType)?.label ?? employee.employmentType },
          { key: 'status', header: 'Status', type: 'status', value: (employee) => employee.employmentStatus, options: STATUS_OPTIONS,
            onChange: canEdit ? (employee, value) => update(employee.id, { employmentStatus: value as Employee['employmentStatus'] }) : undefined,
          },
          { key: 'location', header: 'Location', render: (employee) => locations.find((l) => l.id === employee.workLocation)?.name ?? employee.workLocation ?? '—' },
          { key: 'joining', header: 'Joined', type: 'date', value: (employee) => employee.joiningDate, noOverdue: true },
          { key: 'actions', header: 'Actions', render: (employee) => canEdit ? (
            <div className="flex justify-center gap-1">
              <Button size="sm" variant="ghost" onClick={(event) => { event.stopPropagation(); openEdit(employee) }}>Edit</Button>
              {employee.employmentStatus !== 'inactive' && employee.employmentStatus !== 'terminated' && (
                <Button size="sm" variant="danger" onClick={(event) => { event.stopPropagation(); update(employee.id, { employmentStatus: 'inactive' }) }}>Deactivate</Button>
              )}
            </div>
          ) : null },
        ]}
        emptyText="No employees match this view"
      />
      {rows.length > pageSize && (
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs text-ink-400">{rows.length} employees · Page {Math.min(page, pageCount)} of {pageCount}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={page === 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</Button>
            <Button size="sm" variant="secondary" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next</Button>
          </div>
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add employee' : 'Edit employee'} width="max-w-2xl"
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={save}>Save employee</Button></>}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {saveError && <p className="sm:col-span-2 text-sm font-medium text-tone-red">{saveError}</p>}
          <Field label="Employee ID"><Input value={form.employeeNumber} onChange={(e) => setForm({ ...form, employeeNumber: e.target.value })} /></Field>
          <Field label="Work email"><Input type="email" value={form.workEmail} onChange={(e) => setForm({ ...form, workEmail: e.target.value })} /></Field>
          <Field label="First name"><Input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></Field>
          <Field label="Last name"><Input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></Field>
          <Field label="Preferred name"><Input value={form.preferredName ?? ''} onChange={(e) => setForm({ ...form, preferredName: e.target.value })} /></Field>
          <Field label="Job title"><Input value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} /></Field>
          <Field label="Department">
            <Select value={form.departmentId ?? ''} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} placeholder="Select department"
              options={departments.map((d) => ({ value: d.id, label: d.name }))} />
          </Field>
          <Field label="Reporting manager">
            <Select value={form.managerId ?? ''} onChange={(e) => setForm({ ...form, managerId: e.target.value })} placeholder="Select manager"
              options={employees.map((employee) => ({ value: employee.id, label: `${employee.firstName} ${employee.lastName}` }))} />
          </Field>
          <Field label="Work location">
            <Select value={form.workLocation ?? ''} onChange={(e) => setForm({ ...form, workLocation: e.target.value })} placeholder="Select location"
              options={locations.map((l) => ({ value: l.id, label: l.name }))} />
          </Field>
          <Field label="Employment type">
            <Select value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value as Employee['employmentType'] })} options={EMPLOYMENT_TYPES} />
          </Field>
          <Field label="Employment status">
            <Select value={form.employmentStatus} onChange={(e) => setForm({ ...form, employmentStatus: e.target.value as Employee['employmentStatus'] })} options={EMPLOYMENT_STATUSES} />
          </Field>
          <Field label="Work mode">
            <Select value={form.workMode} onChange={(e) => setForm({ ...form, workMode: e.target.value as Employee['workMode'] })} options={[
              { value: 'office', label: 'Office' }, { value: 'hybrid', label: 'Hybrid' }, { value: 'remote', label: 'Remote' },
            ]} />
          </Field>
          <Field label="Joining date"><Input type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} /></Field>
          <Field label="Probation end date"><Input type="date" value={form.probationEndDate ?? ''} onChange={(e) => setForm({ ...form, probationEndDate: e.target.value })} /></Field>
          <Field label="Notice start date"><Input type="date" value={form.noticeStartDate ?? ''} onChange={(e) => setForm({ ...form, noticeStartDate: e.target.value })} /></Field>
          <Field label="Last working date"><Input type="date" value={form.lastWorkingDate ?? ''} onChange={(e) => setForm({ ...form, lastWorkingDate: e.target.value })} /></Field>
          <Field label="Phone"><Input value={form.phone ?? ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="Date of birth"><Input type="date" value={form.dateOfBirth ?? ''} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} /></Field>
          <Field label="Personal email"><Input type="email" value={form.personalEmail ?? ''} onChange={(e) => setForm({ ...form, personalEmail: e.target.value })} /></Field>
          <Field label="Notes" className="sm:col-span-2"><Textarea value={form.notes ?? ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
        </div>
      </Modal>
      <EmployeeImport open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  )
}
