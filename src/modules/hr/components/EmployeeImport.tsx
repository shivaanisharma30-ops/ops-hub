import { useMemo, useState } from 'react'
import { Board, Button, Card, Field, Modal, Select, Badge } from '@/components/ui'
import { useDepartments, useEmployees, useLocations } from '@/modules/hr/data'
import type { Employee } from '@/modules/hr/types'
import {
  EMPLOYEE_IMPORT_FIELDS,
  downloadCsvReport,
  downloadEmployeeCsvTemplate,
  parseCsv,
  type EmployeeImportField,
  type ImportPreviewRow,
  type ImportRow,
  type ImportSummary,
  type ImportError,
} from '@/modules/hr/lib/employeeImport'

const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contract', 'intern', 'consultant']
const EMPLOYMENT_STATUSES = ['active', 'probation', 'notice', 'on_leave', 'inactive', 'terminated']
const WORK_MODES = ['office', 'hybrid', 'remote']

function isDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export function EmployeeImport({ open, onClose }: { open: boolean; onClose: () => void }) {
  const employees = useEmployees((state) => state.items)
  const addEmployee = useEmployees((state) => state.add)
  const departments = useDepartments((state) => state.items)
  const locations = useLocations((state) => state.items)
  const [step, setStep] = useState(1)
  const [fileName, setFileName] = useState('')
  const [headers, setHeaders] = useState<string[]>([])
  const [rows, setRows] = useState<ImportRow[]>([])
  const [mapping, setMapping] = useState<Record<string, EmployeeImportField | ''>>({})
  const [summary, setSummary] = useState<ImportSummary | null>(null)

  const close = () => {
    setStep(1)
    setFileName('')
    setHeaders([])
    setRows([])
    setMapping({})
    setSummary(null)
    onClose()
  }

  const upload = (file?: File) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const parsed = parseCsv(typeof reader.result === 'string' ? reader.result : '')
      setFileName(file.name)
      setHeaders(parsed.headers)
      setRows(parsed.rows)
      const nextMapping: Record<string, EmployeeImportField | ''> = {}
      for (const header of parsed.headers) {
        const normal = header.toLowerCase().replace(/[^a-z]/g, '')
        const aliases: Record<string, EmployeeImportField> = {
          employeenumber: 'employeeNumber',
          employeeid: 'employeeNumber',
          firstname: 'firstName',
          lastname: 'lastName',
          preferredname: 'preferredName',
          workemail: 'workEmail',
          personalemail: 'personalEmail',
          phone: 'phone',
          jobtitle: 'jobTitle',
          department: 'department',
          departmentid: 'department',
          manager: 'manager',
          managerid: 'manager',
          employmenttype: 'employmentType',
          employmentstatus: 'employmentStatus',
          workmode: 'workMode',
          worklocation: 'workLocation',
          location: 'workLocation',
          country: 'country',
          joiningdate: 'joiningDate',
          probationenddate: 'probationEndDate',
          noticestartdate: 'noticeStartDate',
          lastworkingdate: 'lastWorkingDate',
          dateofbirth: 'dateOfBirth',
        }
        nextMapping[header] = aliases[normal] ?? ''
      }
      setMapping(nextMapping)
      setStep(3)
    }
    reader.readAsText(file)
  }

  const preview = useMemo<ImportPreviewRow[]>(() => {
    const numberSet = new Set(employees.map((employee) => employee.employeeNumber.trim().toLowerCase()))
    const emailSet = new Set(employees.map((employee) => employee.workEmail.trim().toLowerCase()))
    const fileNumbers = new Set<string>()
    const fileEmails = new Set<string>()

    return rows.map((row) => {
      const get = (field: EmployeeImportField) => {
        const header = Object.keys(mapping).find((key) => mapping[key] === field)
        return header ? (row.values[header] ?? '').trim() : ''
      }
      const errors: ImportError[] = []
      const employeeNumber = get('employeeNumber')
      const firstName = get('firstName')
      const lastName = get('lastName')
      const workEmail = get('workEmail')
      const jobTitle = get('jobTitle')
      const employmentType = get('employmentType')
      const employmentStatus = get('employmentStatus')
      const workMode = get('workMode')
      const joiningDate = get('joiningDate')
      const departmentValue = get('department')
      const managerValue = get('manager')
      const locationValue = get('workLocation')

      const addError = (field: string, message: string) => errors.push({ rowNumber: row.rowNumber, field, message })
      if (!employeeNumber) addError('employeeNumber', 'Employee number is required')
      if (!firstName) addError('firstName', 'First name is required')
      if (!lastName) addError('lastName', 'Last name is required')
      if (!workEmail) addError('workEmail', 'Work email is required')
      else if (!isEmail(workEmail)) addError('workEmail', 'Invalid work email address')
      if (!jobTitle) addError('jobTitle', 'Job title is required')
      if (!employmentType) addError('employmentType', 'Employment type is required')
      else if (!EMPLOYMENT_TYPES.includes(employmentType)) addError('employmentType', `Must be one of: ${EMPLOYMENT_TYPES.join(', ')}`)
      if (!employmentStatus) addError('employmentStatus', 'Employment status is required')
      else if (!EMPLOYMENT_STATUSES.includes(employmentStatus)) addError('employmentStatus', `Must be one of: ${EMPLOYMENT_STATUSES.join(', ')}`)
      if (workMode && !WORK_MODES.includes(workMode)) addError('workMode', `Must be one of: ${WORK_MODES.join(', ')}`)
      if (!joiningDate) addError('joiningDate', 'Joining date is required')
      else if (!isDate(joiningDate)) addError('joiningDate', 'Joining date must use yyyy-MM-dd')
      for (const [field, value] of [
        ['probationEndDate', get('probationEndDate')],
        ['noticeStartDate', get('noticeStartDate')],
        ['lastWorkingDate', get('lastWorkingDate')],
        ['dateOfBirth', get('dateOfBirth')],
      ] as [string, string][] ) {
        if (value && !isDate(value)) addError(field, 'Date must use yyyy-MM-dd')
      }

      const department = departments.find((item) =>
        item.id === departmentValue ||
        item.code.toLowerCase() === departmentValue.toLowerCase() ||
        item.name.toLowerCase() === departmentValue.toLowerCase(),
      )
      if (departmentValue && !department) addError('department', 'Department reference was not found')

      const manager = employees.find((item) =>
        item.employeeNumber.toLowerCase() === managerValue.toLowerCase() ||
        item.workEmail.toLowerCase() === managerValue.toLowerCase() ||
        `${item.firstName} ${item.lastName}`.toLowerCase() === managerValue.toLowerCase(),
      )
      if (managerValue && !manager) addError('manager', 'Manager reference was not found')

      const location = locations.find((item) =>
        item.id === locationValue ||
        item.name.toLowerCase() === locationValue.toLowerCase(),
      )
      if (locationValue && !location) addError('workLocation', 'Work location reference was not found')

      const duplicateNumber = numberSet.has(employeeNumber.toLowerCase()) || fileNumbers.has(employeeNumber.toLowerCase())
      const duplicateEmail = emailSet.has(workEmail.toLowerCase()) || fileEmails.has(workEmail.toLowerCase())
      if (employeeNumber) {
        if (duplicateNumber) addError('employeeNumber', 'Duplicate employee number')
        fileNumbers.add(employeeNumber.toLowerCase())
      }
      if (workEmail) {
        if (duplicateEmail) addError('workEmail', 'Duplicate work email address')
        fileEmails.add(workEmail.toLowerCase())
      }

      const employee: Omit<Employee, 'id' | 'createdAt' | 'updatedAt'> = {
        employeeNumber,
        firstName,
        lastName,
        preferredName: get('preferredName') || undefined,
        workEmail,
        personalEmail: get('personalEmail') || undefined,
        phone: get('phone') || undefined,
        jobTitle,
        departmentId: department?.id,
        managerId: manager?.id,
        employmentType: employmentType as Employee['employmentType'],
        employmentStatus: employmentStatus as Employee['employmentStatus'],
        workMode: (workMode || 'office') as Employee['workMode'],
        workLocation: location?.id,
        country: get('country') || undefined,
        joiningDate,
        probationEndDate: get('probationEndDate') || undefined,
        noticeStartDate: get('noticeStartDate') || undefined,
        lastWorkingDate: get('lastWorkingDate') || undefined,
        dateOfBirth: get('dateOfBirth') || undefined,
      }
      return { id: `row-${row.rowNumber}`, rowNumber: row.rowNumber, employee, errors, duplicateNumber, duplicateEmail }
    })
  }, [departments, employees, locations, mapping, rows])

  const importRows = () => {
    const valid = preview.filter((row) => row.errors.length === 0)
    const failed = preview.filter((row) => row.errors.some((error) =>
      !['Duplicate employee number', 'Duplicate work email address'].includes(error.message),
    ))
    const duplicates = preview.filter((row) => row.errors.some((error) =>
      error.message === 'Duplicate employee number' || error.message === 'Duplicate work email address',
    ))
    for (const row of valid) addEmployee(row.employee)
    const errors = preview.flatMap((row) => row.errors)
    setSummary({
      totalRows: preview.length,
      imported: valid.length,
      failed: failed.length,
      skippedDuplicates: duplicates.length,
      errors,
    })
    setStep(7)
  }

  return (
    <Modal open={open} onClose={close} title="Import employees" width="max-w-5xl">
      <div className="mb-4 flex gap-2 text-xs">
        {[1, 2, 3, 4, 5, 6, 7].map((item) => (
          <span key={item} className={`rounded-full px-2 py-1 ${step === item ? 'bg-brand-600 text-white' : 'bg-canvas text-ink-500'}`}>Step {item}</span>
        ))}
      </div>

      {step === 1 && (
        <Card title="Download CSV template" padded>
          <p className="mb-4 text-sm text-ink-500">Download the supported column template, then fill in employee records.</p>
          <Button onClick={downloadEmployeeCsvTemplate}>Download CSV template</Button>
          <div className="mt-4 flex justify-end"><Button onClick={() => setStep(2)}>Continue</Button></div>
        </Card>
      )}
      {step === 2 && (
        <Card title="Upload CSV" padded>
          <Field label="Employee CSV file"><input type="file" accept=".csv,text/csv" className="block w-full text-sm" onChange={(event) => upload(event.target.files?.[0])} /></Field>
          {fileName && <p className="mt-3 text-sm text-ink-500">Selected: {fileName}</p>}
        </Card>
      )}
      {step === 3 && (
        <Card title="Map CSV columns" padded>
          <div className="grid gap-3 sm:grid-cols-2">
            {headers.map((header) => (
              <Field key={header} label={header}>
                <Select value={mapping[header] ?? ''} onChange={(event) => setMapping({ ...mapping, [header]: event.target.value as EmployeeImportField | '' })}
                  options={EMPLOYEE_IMPORT_FIELDS.map((field) => ({ value: field.value, label: field.label }))} />
              </Field>
            ))}
          </div>
          <div className="mt-4 flex justify-between"><Button variant="ghost" onClick={() => setStep(2)}>Back</Button><Button onClick={() => setStep(4)}>Preview records</Button></div>
        </Card>
      )}
      {(step === 4 || step === 5) && (
        <div className="space-y-3">
          <div className="flex gap-3 text-sm"><Badge tone="blue">{preview.length} rows</Badge><Badge tone="green">{preview.filter((row) => row.errors.length === 0).length} valid</Badge><Badge tone="red">{preview.filter((row) => row.errors.length > 0).length} with issues</Badge></div>
          <Board rows={preview} title={(row) => `${row.employee.firstName} ${row.employee.lastName}`} titleHeader="Employee" columns={[
            { key: 'number', header: 'Employee number', value: (row) => row.employee.employeeNumber || '—' },
            { key: 'email', header: 'Work email', value: (row) => row.employee.workEmail || '—' },
            { key: 'job', header: 'Job title', value: (row) => row.employee.jobTitle || '—' },
            { key: 'status', header: 'Validation', render: (row) => row.errors.length ? <Badge tone="red">{row.errors.length} error(s)</Badge> : <Badge tone="green">Valid</Badge> },
          ]} emptyText="No CSV rows found" />
          {preview.some((row) => row.errors.length > 0) && (
            <Card title="Validation errors" padded>
              <div className="max-h-48 space-y-1 overflow-y-auto text-sm">
                {preview.flatMap((row) => row.errors).map((error, index) => (
                  <p key={`${error.rowNumber}-${error.field}-${index}`} className="text-tone-red">Row {error.rowNumber} · {error.field}: {error.message}</p>
                ))}
              </div>
            </Card>
          )}
          <div className="flex justify-between"><Button variant="ghost" onClick={() => setStep(3)}>Back</Button>{step === 4 ? <Button onClick={() => setStep(5)}>Review validation</Button> : <Button onClick={importRows} disabled={!preview.some((row) => row.errors.length === 0)}>Import valid records</Button>}</div>
        </div>
      )}
      {step === 6 && <div />}
      {step === 7 && summary && (
        <Card title="Import summary" padded>
          <div className="grid gap-3 sm:grid-cols-4">
            {[['Total rows', summary.totalRows], ['Imported', summary.imported], ['Failed', summary.failed], ['Skipped duplicates', summary.skippedDuplicates]].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg border border-line p-3"><p className="text-xs text-ink-400">{label}</p><p className="mt-1 text-xl font-semibold">{value}</p></div>
            ))}
          </div>
          <div className="mt-4 flex justify-between">
            <Button variant="ghost" onClick={close}>Close</Button>
            {summary.errors.length > 0 && <Button variant="secondary" onClick={() => downloadCsvReport(summary)}>Download failed-record report</Button>}
          </div>
        </Card>
      )}
    </Modal>
  )
}
