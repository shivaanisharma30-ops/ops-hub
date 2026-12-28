import { useState } from 'react'
import { Board, BoardToolbar, Button, Card, Field, Input, Modal, Select, Badge } from '@/components/ui'
import { useCan } from '@/core/auth/authStore'
import { useEmployees, usePayrollPeriods, usePayrollRecords, useSalaryRecords } from '@/modules/hr/data'
import type { PayrollPeriod, SalaryRecord } from '@/modules/hr/types'
import { formatMoney } from '@/core/utils'

export default function Compensation() {
  const employees = useEmployees((s) => s.items)
  const salaries = useSalaryRecords((s) => s.items)
  const salaryAdd = useSalaryRecords((s) => s.add)
  const periods = usePayrollPeriods((s) => s.items)
  const periodAdd = usePayrollPeriods((s) => s.add)
  const payroll = usePayrollRecords((s) => s.items)
  const canView = useCan('hr.salary.view')
  const canManage = useCan('hr.payroll.manage')
  const [view, setView] = useState<'salary' | 'periods' | 'payroll'>('salary')
  const [salaryModal, setSalaryModal] = useState(false)
  const [periodModal, setPeriodModal] = useState(false)
  const [salaryForm, setSalaryForm] = useState({ employeeId: '', effectiveDate: '', currency: 'GBP' as SalaryRecord['currency'], baseSalary: 0, payFrequency: 'monthly' as SalaryRecord['payFrequency'], revisionReason: '' })
  const [periodForm, setPeriodForm] = useState({ name: '', startDate: '', endDate: '', payDate: '', status: 'draft' as PayrollPeriod['status'] })

  if (!canView) return <Card padded><p className="text-sm text-ink-500">Salary information is restricted to authorised HR and management users.</p></Card>

  return (
    <div className="space-y-4">
      <Card padded><div className="flex gap-2">
        <Button size="sm" variant={view === 'salary' ? 'primary' : 'ghost'} onClick={() => setView('salary')}>Salary records</Button>
        <Button size="sm" variant={view === 'periods' ? 'primary' : 'ghost'} onClick={() => setView('periods')}>Payroll periods</Button>
        <Button size="sm" variant={view === 'payroll' ? 'primary' : 'ghost'} onClick={() => setView('payroll')}>Payroll records</Button>
      </div></Card>
      {view === 'salary' && <>
        <BoardToolbar search="" onSearch={() => undefined} onNew={canManage ? () => setSalaryModal(true) : undefined} newLabel="Add salary revision" />
        <Board rows={salaries} title={(record) => employees.find((employee) => employee.id === record.employeeId)?.firstName ?? 'Employee'} titleHeader="Employee" columns={[
          { key: 'effective', header: 'Effective', type: 'date', value: (record) => record.effectiveDate, noOverdue: true },
          { key: 'salary', header: 'Base salary', render: (record) => formatMoney(record.baseSalary, record.currency) },
          { key: 'frequency', header: 'Frequency', render: (record) => record.payFrequency },
          { key: 'reason', header: 'Revision reason', value: (record) => record.revisionReason || '—' },
        ]} emptyText="No salary records" />
      </>}
      {view === 'periods' && <>
        <BoardToolbar search="" onSearch={() => undefined} onNew={canManage ? () => setPeriodModal(true) : undefined} newLabel="Create period" />
        <Board rows={periods} title={(period) => period.name} titleHeader="Period" columns={[
          { key: 'start', header: 'Start', type: 'date', value: (period) => period.startDate, noOverdue: true },
          { key: 'end', header: 'End', type: 'date', value: (period) => period.endDate, noOverdue: true },
          { key: 'pay', header: 'Pay date', type: 'date', value: (period) => period.payDate, noOverdue: true },
          { key: 'status', header: 'Status', render: (period) => <Badge tone={period.status === 'paid' ? 'green' : period.status === 'draft' ? 'gray' : 'orange'}>{period.status}</Badge> },
        ]} emptyText="No payroll periods" />
      </>}
      {view === 'payroll' && (
        <Board rows={payroll} title={(record) => employees.find((employee) => employee.id === record.employeeId)?.firstName ?? 'Employee'} titleHeader="Employee" columns={[
          { key: 'period', header: 'Period', render: (record) => periods.find((period) => period.id === record.periodId)?.name ?? '—' },
          { key: 'gross', header: 'Gross', render: (record) => formatMoney(record.grossPay, record.currency) },
          { key: 'deductions', header: 'Deductions', render: (record) => formatMoney(record.deductions, record.currency) },
          { key: 'net', header: 'Net', render: (record) => formatMoney(record.netPay, record.currency) },
          { key: 'status', header: 'Status', render: (record) => <Badge tone={record.status === 'paid' ? 'green' : record.status === 'held' ? 'red' : 'orange'}>{record.status}</Badge> },
        ]} emptyText="No payroll records" />
      )}

      <Modal open={salaryModal} onClose={() => setSalaryModal(false)} title="Add salary revision" footer={<><Button variant="ghost" onClick={() => setSalaryModal(false)}>Cancel</Button><Button onClick={() => {
        if (!salaryForm.employeeId || !salaryForm.effectiveDate) return
        salaryAdd(salaryForm)
        setSalaryModal(false)
      }}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Employee"><Select value={salaryForm.employeeId} onChange={(e) => setSalaryForm({ ...salaryForm, employeeId: e.target.value })} placeholder="Select employee" options={employees.map((e) => ({ value: e.id, label: `${e.firstName} ${e.lastName}` }))} /></Field>
          <Field label="Effective date"><Input type="date" value={salaryForm.effectiveDate} onChange={(e) => setSalaryForm({ ...salaryForm, effectiveDate: e.target.value })} /></Field>
          <Field label="Base salary"><Input type="number" value={salaryForm.baseSalary} onChange={(e) => setSalaryForm({ ...salaryForm, baseSalary: Number(e.target.value) })} /></Field>
          <Field label="Currency"><Select value={salaryForm.currency} onChange={(e) => setSalaryForm({ ...salaryForm, currency: e.target.value as SalaryRecord['currency'] })} options={[
            { value: 'GBP', label: 'GBP' }, { value: 'INR', label: 'INR' }, { value: 'USD', label: 'USD' }, { value: 'EUR', label: 'EUR' },
          ]} /></Field>
          <Field label="Revision reason" className="sm:col-span-2"><Input value={salaryForm.revisionReason} onChange={(e) => setSalaryForm({ ...salaryForm, revisionReason: e.target.value })} /></Field>
        </div>
      </Modal>

      <Modal open={periodModal} onClose={() => setPeriodModal(false)} title="Create payroll period" footer={<><Button variant="ghost" onClick={() => setPeriodModal(false)}>Cancel</Button><Button onClick={() => {
        if (!periodForm.name.trim()) return
        periodAdd(periodForm)
        setPeriodModal(false)
      }}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Period name"><Input value={periodForm.name} onChange={(e) => setPeriodForm({ ...periodForm, name: e.target.value })} /></Field>
          <Field label="Pay date"><Input type="date" value={periodForm.payDate} onChange={(e) => setPeriodForm({ ...periodForm, payDate: e.target.value })} /></Field>
          <Field label="Start date"><Input type="date" value={periodForm.startDate} onChange={(e) => setPeriodForm({ ...periodForm, startDate: e.target.value })} /></Field>
          <Field label="End date"><Input type="date" value={periodForm.endDate} onChange={(e) => setPeriodForm({ ...periodForm, endDate: e.target.value })} /></Field>
        </div>
      </Modal>
    </div>
  )
}
