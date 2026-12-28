import { useState } from 'react'
import {
  Board,
  BoardToolbar,
  Button,
  Card,
  Field,
  Input,
  Modal,
  Select,
  Textarea,
  Badge,
  searchRows,
} from '@/components/ui'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { formatDate, todayStr } from '@/core/utils'
import { useEmployees, useLeaveRequests, useLeaveTypes, useLeaveBalances } from '@/modules/hr/data'
import type { LeaveRequest } from '@/modules/hr/types'

export default function Leave({ initialView = 'requests' }: { initialView?: 'requests' | 'balances' | 'types' | 'calendar' } = {}) {
  const employees = useEmployees((s) => s.items)
  const types = useLeaveTypes((s) => s.items)
  const balances = useLeaveBalances((s) => s.items)
  const requests = useLeaveRequests((s) => s.items)
  const addRequest = useLeaveRequests((s) => s.add)
  const updateRequest = useLeaveRequests((s) => s.update)
  const addType = useLeaveTypes((s) => s.add)
  const canManage = useCan('hr.leave.manage')
  const canApprove = useCan('hr.leave.approve')
  const currentUser = useCurrentUser()
  const [q, setQ] = useState('')
  const [view, setView] = useState<'requests' | 'balances' | 'types' | 'calendar'>(initialView)
  const [requestModal, setRequestModal] = useState(false)
  const [requestForm, setRequestForm] = useState({ employeeId: '', leaveTypeId: '', startDate: todayStr(), endDate: todayStr(), reason: '', approverUserId: '' })
  const [typeModal, setTypeModal] = useState(false)
  const [typeForm, setTypeForm] = useState({ name: '', code: '', paid: true, annualAllowance: 0, active: true, color: 'green' as const })

  const visibleRequests = requests.filter((request) => {
    if (canManage) return true
    if (canApprove) return !request.approverUserId || request.approverUserId === currentUser.id
    const employee = employees.find((item) => item.id === request.employeeId)
    return employee?.userId === currentUser.id
  })
  const rows = searchRows(visibleRequests, q, (request) => {
    const employee = employees.find((item) => item.id === request.employeeId)
    return `${employee?.firstName ?? ''} ${employee?.lastName ?? ''} ${request.reason ?? ''}`
  })

  const decide = (request: LeaveRequest, status: 'approved' | 'rejected') => {
    updateRequest(request.id, {
      status,
      decisionByUserId: currentUser.id,
      decisionDate: todayStr(),
    })
  }

  return (
    <div className="space-y-4">
      <Card padded>
        <div className="flex flex-wrap gap-2">
          {(['requests', 'balances', 'types', 'calendar'] as const).map((item) => (
            <Button key={item} size="sm" variant={view === item ? 'primary' : 'ghost'} onClick={() => setView(item)}>
              {item === 'calendar' ? 'Team calendar' : item[0].toUpperCase() + item.slice(1)}
            </Button>
          ))}
        </div>
      </Card>

      {view === 'requests' && (
        <>
          <BoardToolbar search={q} onSearch={setQ} onNew={canManage ? () => setRequestModal(true) : undefined} newLabel="New leave request">
            <Badge tone="orange">Pending: {visibleRequests.filter((r) => r.status === 'pending').length}</Badge>
          </BoardToolbar>
          <Board rows={rows} title={(request) => {
            const employee = employees.find((item) => item.id === request.employeeId)
            return employee ? `${employee.firstName} ${employee.lastName}` : 'Unknown employee'
          }} titleHeader="Employee" columns={[
            { key: 'type', header: 'Leave type', render: (request) => types.find((type) => type.id === request.leaveTypeId)?.name ?? '—' },
            { key: 'start', header: 'Start', type: 'date', value: (request) => request.startDate, noOverdue: true },
            { key: 'end', header: 'End', type: 'date', value: (request) => request.endDate, noOverdue: true },
            { key: 'status', header: 'Status', type: 'status', value: (request) => request.status, options: [
              { value: 'pending', label: 'Pending', tone: 'orange' }, { value: 'approved', label: 'Approved', tone: 'green' },
              { value: 'rejected', label: 'Rejected', tone: 'red' }, { value: 'cancelled', label: 'Cancelled', tone: 'gray' },
            ] },
            { key: 'actions', header: 'Actions', render: (request) => canApprove && request.status === 'pending' ? (
              <div className="flex justify-center gap-1"><Button size="sm" onClick={() => decide(request, 'approved')}>Approve</Button><Button size="sm" variant="danger" onClick={() => decide(request, 'rejected')}>Reject</Button></div>
            ) : '—' },
          ]} emptyText="No leave requests" />
        </>
      )}

      {view === 'balances' && (
        <Board rows={balances} title={(balance) => employees.find((employee) => employee.id === balance.employeeId)?.firstName ?? 'Employee'} titleHeader="Employee" columns={[
          { key: 'type', header: 'Leave type', render: (balance) => types.find((type) => type.id === balance.leaveTypeId)?.name ?? '—' },
          { key: 'year', header: 'Year', value: (balance) => balance.year },
          { key: 'entitlement', header: 'Entitlement', type: 'number', value: (balance) => balance.entitlement },
          { key: 'used', header: 'Used', type: 'number', value: (balance) => balance.used },
          { key: 'remaining', header: 'Remaining', type: 'number', value: (balance) => balance.entitlement + balance.carriedForward - balance.used },
        ]} emptyText="No leave balances configured" />
      )}

      {view === 'types' && (
        <>
          <BoardToolbar search="" onSearch={() => undefined} onNew={canManage ? () => setTypeModal(true) : undefined} newLabel="Add leave type" />
          <Board rows={types} title={(type) => type.name} titleHeader="Leave type" columns={[
            { key: 'code', header: 'Code', value: (type) => type.code },
            { key: 'allowance', header: 'Annual allowance', type: 'number', value: (type) => type.annualAllowance },
            { key: 'paid', header: 'Type', render: (type) => <Badge tone={type.paid ? 'green' : 'gray'}>{type.paid ? 'Paid' : 'Unpaid'}</Badge> },
            { key: 'status', header: 'Status', render: (type) => <Badge tone={type.active ? 'green' : 'gray'}>{type.active ? 'Active' : 'Inactive'}</Badge> },
          ]} emptyText="No leave types configured" />
        </>
      )}

      {view === 'calendar' && (
        <Card title="Team leave calendar">
          {visibleRequests.filter((request) => request.status === 'approved').length === 0
            ? <p className="py-8 text-center text-sm text-ink-400">No approved team leave</p>
            : <div className="space-y-2">{visibleRequests.filter((request) => request.status === 'approved').map((request) => {
              const employee = employees.find((item) => item.id === request.employeeId)
              return <div key={request.id} className="flex justify-between rounded-md border border-line px-3 py-2 text-sm"><span>{employee ? `${employee.firstName} ${employee.lastName}` : 'Employee'}</span><span>{formatDate(request.startDate)} - {formatDate(request.endDate)}</span></div>
            })}</div>}
        </Card>
      )}

      <Modal open={requestModal} onClose={() => setRequestModal(false)} title="New leave request" footer={<><Button variant="ghost" onClick={() => setRequestModal(false)}>Cancel</Button><Button onClick={() => {
        if (!requestForm.employeeId || !requestForm.leaveTypeId) return
        addRequest({ ...requestForm, status: 'pending' })
        setRequestModal(false)
      }}>Submit request</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Employee"><Select value={requestForm.employeeId} onChange={(e) => setRequestForm({ ...requestForm, employeeId: e.target.value })} placeholder="Select employee" options={employees.map((e) => ({ value: e.id, label: `${e.firstName} ${e.lastName}` }))} /></Field>
          <Field label="Leave type"><Select value={requestForm.leaveTypeId} onChange={(e) => setRequestForm({ ...requestForm, leaveTypeId: e.target.value })} placeholder="Select type" options={types.map((t) => ({ value: t.id, label: t.name }))} /></Field>
          <Field label="Start date"><Input type="date" value={requestForm.startDate} onChange={(e) => setRequestForm({ ...requestForm, startDate: e.target.value })} /></Field>
          <Field label="End date"><Input type="date" value={requestForm.endDate} onChange={(e) => setRequestForm({ ...requestForm, endDate: e.target.value })} /></Field>
          <Field label="Approver user ID" className="sm:col-span-2"><Input value={requestForm.approverUserId} onChange={(e) => setRequestForm({ ...requestForm, approverUserId: e.target.value })} /></Field>
          <Field label="Reason" className="sm:col-span-2"><Textarea value={requestForm.reason} onChange={(e) => setRequestForm({ ...requestForm, reason: e.target.value })} /></Field>
        </div>
      </Modal>

      <Modal open={typeModal} onClose={() => setTypeModal(false)} title="Add leave type" footer={<><Button variant="ghost" onClick={() => setTypeModal(false)}>Cancel</Button><Button onClick={() => {
        if (!typeForm.name.trim()) return
        addType(typeForm)
        setTypeModal(false)
      }}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><Input value={typeForm.name} onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })} /></Field>
          <Field label="Code"><Input value={typeForm.code} onChange={(e) => setTypeForm({ ...typeForm, code: e.target.value })} /></Field>
          <Field label="Annual allowance"><Input type="number" value={typeForm.annualAllowance} onChange={(e) => setTypeForm({ ...typeForm, annualAllowance: Number(e.target.value) })} /></Field>
          <Field label="Paid type"><Select value={typeForm.paid ? 'paid' : 'unpaid'} onChange={(e) => setTypeForm({ ...typeForm, paid: e.target.value === 'paid' })} options={[{ value: 'paid', label: 'Paid' }, { value: 'unpaid', label: 'Unpaid' }]} /></Field>
        </div>
      </Modal>
    </div>
  )
}
