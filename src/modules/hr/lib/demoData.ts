import { useDepartments, useEmployees, useLocations, useEntities } from '@/modules/hr/data'
import type { Employee } from '@/modules/hr/types'

export function hasDemoEmployees() {
  return useEmployees.getState().items.some((employee) => employee.demoData)
}

export function seedHrDemoData() {
  const employeeStore = useEmployees.getState()
  if (employeeStore.items.some((employee) => employee.demoData)) return

  const departments = [
    useDepartments.getState().add({ name: 'Executive', code: 'EXE', active: true, demoData: true }),
    useDepartments.getState().add({ name: 'Engineering', code: 'ENG', active: true, demoData: true }),
    useDepartments.getState().add({ name: 'People & Operations', code: 'PPO', active: true, demoData: true }),
    useDepartments.getState().add({ name: 'Finance', code: 'FIN', active: true, demoData: true }),
    useDepartments.getState().add({ name: 'Sales', code: 'SLS', active: true, demoData: true }),
    useDepartments.getState().add({ name: 'Legal', code: 'LEG', active: true, demoData: true }),
  ]

  const locations = [
    useLocations.getState().add({ name: 'London Office', city: 'London', country: 'United Kingdom', active: true, demoData: true }),
    useLocations.getState().add({ name: 'Bangalore Office', city: 'Bangalore', country: 'India', active: true, demoData: true }),
    useLocations.getState().add({ name: 'Remote', city: 'Remote', country: 'Global', active: true, demoData: true }),
  ]

  const entity = useEntities.getState().add({
    name: 'Example Derisk360 UK Ltd',
    country: 'United Kingdom',
    registrationNumber: 'DEMO-0001',
    active: true,
    demoData: true,
  })

  const [executive, engineering, people, finance, sales, legal] = departments
  const [london, bangalore, remote] = locations

  const ceo = employeeStore.add({
    employeeNumber: 'DEMO-001',
    firstName: 'Avery',
    lastName: 'Morgan',
    preferredName: 'Avery',
    workEmail: 'avery.morgan@example.com',
    personalEmail: 'avery.personal@example.com',
    phone: '+44 0000 000001',
    jobTitle: 'Chief Executive Officer',
    departmentId: executive.id,
    employmentType: 'full_time',
    employmentStatus: 'active',
    workMode: 'hybrid',
    entityId: entity.id,
    country: 'United Kingdom',
    workLocation: london.id,
    joiningDate: '2021-04-12',
    dateOfBirth: '1986-08-14',
    notes: 'Fictional demo record.',
    demoData: true,
  })

  const employees: Omit<Employee, 'id' | 'createdAt' | 'updatedAt'>[] = [
    { employeeNumber: 'DEMO-002', firstName: 'Rowan', lastName: 'Ellis', workEmail: 'rowan.ellis@example.com', jobTitle: 'VP Engineering', departmentId: engineering.id, managerId: ceo.id, employmentType: 'full_time', employmentStatus: 'active', workMode: 'hybrid', entityId: entity.id, country: 'United Kingdom', workLocation: london.id, joiningDate: '2021-09-06', dateOfBirth: '1988-03-18', demoData: true },
    { employeeNumber: 'DEMO-003', firstName: 'Priya', lastName: 'Nair', workEmail: 'priya.nair@example.com', jobTitle: 'People Operations Lead', departmentId: people.id, managerId: ceo.id, employmentType: 'full_time', employmentStatus: 'active', workMode: 'hybrid', entityId: entity.id, country: 'India', workLocation: bangalore.id, joiningDate: '2022-02-14', dateOfBirth: '1990-11-09', demoData: true },
    { employeeNumber: 'DEMO-004', firstName: 'Theo', lastName: 'Williams', workEmail: 'theo.williams@example.com', jobTitle: 'Finance Director', departmentId: finance.id, managerId: ceo.id, employmentType: 'full_time', employmentStatus: 'active', workMode: 'office', entityId: entity.id, country: 'United Kingdom', workLocation: london.id, joiningDate: '2020-10-19', dateOfBirth: '1985-06-22', demoData: true },
    { employeeNumber: 'DEMO-005', firstName: 'Maya', lastName: 'Patel', workEmail: 'maya.patel@example.com', jobTitle: 'Head of Sales', departmentId: sales.id, managerId: ceo.id, employmentType: 'full_time', employmentStatus: 'active', workMode: 'hybrid', entityId: entity.id, country: 'United Kingdom', workLocation: london.id, joiningDate: '2022-01-10', dateOfBirth: '1989-12-03', demoData: true },
    { employeeNumber: 'DEMO-006', firstName: 'Imogen', lastName: 'Clark', workEmail: 'imogen.clark@example.com', jobTitle: 'Head of Legal', departmentId: legal.id, managerId: ceo.id, employmentType: 'full_time', employmentStatus: 'active', workMode: 'office', entityId: entity.id, country: 'United Kingdom', workLocation: london.id, joiningDate: '2021-05-24', dateOfBirth: '1987-09-28', demoData: true },
  ]
  const headRecords = employees.map((employee) => employeeStore.add(employee))
  const [vp, peopleLead, financeDirector, salesHead] = headRecords

  const rest: Omit<Employee, 'id' | 'createdAt' | 'updatedAt'>[] = [
    { employeeNumber: 'DEMO-007', firstName: 'Sam', lastName: 'Rivera', workEmail: 'sam.rivera@example.com', jobTitle: 'Senior Software Engineer', departmentId: engineering.id, managerId: vp.id, employmentType: 'full_time', employmentStatus: 'active', workMode: 'remote', entityId: entity.id, country: 'United Kingdom', workLocation: remote.id, joiningDate: '2023-03-13', probationEndDate: '2023-09-13', dateOfBirth: '1993-07-11', demoData: true },
    { employeeNumber: 'DEMO-008', firstName: 'Neel', lastName: 'Shah', workEmail: 'neel.shah@example.com', jobTitle: 'Backend Engineer', departmentId: engineering.id, managerId: vp.id, employmentType: 'full_time', employmentStatus: 'probation', workMode: 'office', entityId: entity.id, country: 'India', workLocation: bangalore.id, joiningDate: '2026-10-05', probationEndDate: '2027-01-05', dateOfBirth: '1998-02-16', demoData: true },
    { employeeNumber: 'DEMO-009', firstName: 'Harper', lastName: 'Lee', workEmail: 'harper.lee@example.com', jobTitle: 'Frontend Engineer', departmentId: engineering.id, managerId: vp.id, employmentType: 'contract', employmentStatus: 'active', workMode: 'remote', entityId: entity.id, country: 'United Kingdom', workLocation: remote.id, joiningDate: '2024-08-19', dateOfBirth: '1996-10-07', demoData: true },
    { employeeNumber: 'DEMO-010', firstName: 'Dylan', lastName: 'Brown', workEmail: 'dylan.brown@example.com', jobTitle: 'QA Engineer', departmentId: engineering.id, managerId: vp.id, employmentType: 'full_time', employmentStatus: 'notice', workMode: 'hybrid', entityId: entity.id, country: 'United Kingdom', workLocation: london.id, joiningDate: '2022-06-20', noticeStartDate: '2026-12-01', lastWorkingDate: '2027-01-31', dateOfBirth: '1994-04-25', demoData: true },
    { employeeNumber: 'DEMO-011', firstName: 'Anika', lastName: 'Rao', workEmail: 'anika.rao@example.com', jobTitle: 'HR Coordinator', departmentId: people.id, managerId: peopleLead.id, employmentType: 'full_time', employmentStatus: 'active', workMode: 'office', entityId: entity.id, country: 'India', workLocation: bangalore.id, joiningDate: '2024-01-15', dateOfBirth: '1997-12-12', demoData: true },
    { employeeNumber: 'DEMO-012', firstName: 'Luca', lastName: 'Martin', workEmail: 'luca.martin@example.com', jobTitle: 'Talent Acquisition Partner', departmentId: people.id, managerId: peopleLead.id, employmentType: 'full_time', employmentStatus: 'active', workMode: 'hybrid', entityId: entity.id, country: 'United Kingdom', workLocation: london.id, joiningDate: '2023-11-06', dateOfBirth: '1995-05-30', demoData: true },
    { employeeNumber: 'DEMO-013', firstName: 'Zara', lastName: 'Khan', workEmail: 'zara.khan@example.com', jobTitle: 'Payroll Specialist', departmentId: finance.id, managerId: financeDirector.id, employmentType: 'full_time', employmentStatus: 'probation', workMode: 'hybrid', entityId: entity.id, country: 'United Kingdom', workLocation: london.id, joiningDate: '2026-11-17', probationEndDate: '2027-02-17', dateOfBirth: '1999-01-21', demoData: true },
    { employeeNumber: 'DEMO-014', firstName: 'Arjun', lastName: 'Mehta', workEmail: 'arjun.mehta@example.com', jobTitle: 'Financial Analyst', departmentId: finance.id, managerId: financeDirector.id, employmentType: 'full_time', employmentStatus: 'on_leave', workMode: 'office', entityId: entity.id, country: 'India', workLocation: bangalore.id, joiningDate: '2023-07-03', dateOfBirth: '1996-08-19', demoData: true },
    { employeeNumber: 'DEMO-015', firstName: 'Nora', lastName: 'Taylor', workEmail: 'nora.taylor@example.com', jobTitle: 'Account Executive', departmentId: sales.id, managerId: salesHead.id, employmentType: 'full_time', employmentStatus: 'active', workMode: 'hybrid', entityId: entity.id, country: 'United Kingdom', workLocation: london.id, joiningDate: '2025-09-01', dateOfBirth: '1994-12-27', demoData: true },
    { employeeNumber: 'DEMO-016', firstName: 'Owen', lastName: 'Evans', workEmail: 'owen.evans@example.com', jobTitle: 'Sales Development Representative', departmentId: sales.id, managerId: salesHead.id, employmentType: 'full_time', employmentStatus: 'active', workMode: 'remote', entityId: entity.id, country: 'United Kingdom', workLocation: remote.id, joiningDate: '2026-12-14', dateOfBirth: '2000-03-09', demoData: true },
    { employeeNumber: 'DEMO-017', firstName: 'Grace', lastName: 'Hughes', workEmail: 'grace.hughes@example.com', jobTitle: 'Legal Counsel', departmentId: legal.id, managerId: ceo.id, employmentType: 'part_time', employmentStatus: 'active', workMode: 'remote', entityId: entity.id, country: 'United Kingdom', workLocation: remote.id, joiningDate: '2024-02-12', dateOfBirth: '1991-10-31', demoData: true },
    { employeeNumber: 'DEMO-018', firstName: 'Ishan', lastName: 'Gupta', workEmail: 'ishan.gupta@example.com', jobTitle: 'Product Intern', departmentId: engineering.id, managerId: vp.id, employmentType: 'intern', employmentStatus: 'probation', workMode: 'office', entityId: entity.id, country: 'India', workLocation: bangalore.id, joiningDate: '2026-12-22', probationEndDate: '2027-03-22', dateOfBirth: '2003-01-13', demoData: true },
    { employeeNumber: 'DEMO-019', firstName: 'Elena', lastName: 'Santos', workEmail: 'elena.santos@example.com', jobTitle: 'Consulting Partner', departmentId: executive.id, managerId: ceo.id, employmentType: 'consultant', employmentStatus: 'inactive', workMode: 'remote', entityId: entity.id, country: 'United Kingdom', workLocation: remote.id, joiningDate: '2024-04-08', dateOfBirth: '1983-06-05', demoData: true },
    { employeeNumber: 'DEMO-020', firstName: 'Jonah', lastName: 'Price', workEmail: 'jonah.price@example.com', jobTitle: 'Operations Analyst', departmentId: people.id, managerId: peopleLead.id, employmentType: 'full_time', employmentStatus: 'active', workMode: 'hybrid', entityId: entity.id, country: 'United Kingdom', workLocation: london.id, joiningDate: '2025-12-22', dateOfBirth: '1997-09-24', demoData: true },
  ]
  for (const employee of rest) employeeStore.add(employee)
}

export function removeHrDemoData() {
  const demoEmployees = useEmployees.getState().items.filter((employee) => employee.demoData)
  const demoIds = new Set(demoEmployees.map((employee) => employee.id))
  for (const employee of useEmployees.getState().items) {
    if (demoIds.has(employee.id)) useEmployees.getState().remove(employee.id)
  }
  for (const department of useDepartments.getState().items) {
    if (department.demoData) useDepartments.getState().remove(department.id)
  }
  for (const location of useLocations.getState().items) {
    if (location.demoData) useLocations.getState().remove(location.id)
  }
  for (const entity of useEntities.getState().items) {
    if (entity.demoData) useEntities.getState().remove(entity.id)
  }
}
