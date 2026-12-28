import { useState } from 'react'
import { Card, Board, StatCard, Badge, Button, Modal, Field, Select, Input, Textarea } from '@/components/ui'
import { useCurrentUser } from '@/core/auth/authStore'
import { useAttendance, useDocuments, useEmployees, useLeaveBalances, useLeaveRequests, useLeaveTypes } from '@/modules/hr/data'
import { formatDate } from '@/core/utils'

export default function SelfService() {
  const currentUser = useCurrentUser()
  const employees = useEmployees((s) => s.items)
  const employee = employees.find((item) => item.userId === currentUser.id)
  const leaveRequests = useLeaveRequests((s) => s.items)
  const leaveBalances = useLeaveBalances((s) => s.items)
  const leaveTypes = useLeaveTypes((s) => s.items)
  const attendance = useAttendance((s) => s.items)
  const documents = useDocuments((s) => s.items)
  const addLeaveRequest = useLeaveRequests((s) => s.add)
  const [leaveModal, setLeaveModal] = useState(false)
  const [leaveForm, setLeaveForm] = useState({ leaveTypeId: '', startDate: '', endDate: '', reason: '' })

  if (!employee) {
    return <Card padded><p className="text-sm text-ink-500">No employee profile is linked to this user account.</p></Card>
  }

  const ownLeaves = leaveRequests.filter((item) => item.employeeId === employee.id)
  const ownBalances = leaveBalances.filter((item) => item.employeeId === employee.id)
  const ownAttendance = attendance.filter((item) => item.employeeId === employee.id)
  const ownDocuments = documents.filter((item) => item.employeeId === employee.id && !item.confidential)

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Leave available" value={ownBalances.reduce((sum, balance) => sum + balance.entitlement + balance.carriedForward - balance.used, 0)} tone="green" />
        <StatCard label="Leave requests" value={ownLeaves.length} tone="orange" />
        <StatCard label="Attendance records" value={ownAttendance.length} tone="blue" />
      </div>
      <Card padded>
        <div className="flex justify-end">
          <Button onClick={() => setLeaveModal(true)}>Apply for leave</Button>
        </div>
      </Card>
      <Modal open={leaveModal} onClose={() => setLeaveModal(false)} title="Apply for leave"
        footer={<>
          <Button variant="ghost" onClick={() => setLeaveModal(false)}>Cancel</Button>
          <Button onClick={() => {
            if (!leaveForm.leaveTypeId || !leaveForm.startDate || !leaveForm.endDate) return
            addLeaveRequest({
              employeeId: employee.id,
              leaveTypeId: leaveForm.leaveTypeId,
              startDate: leaveForm.startDate,
              endDate: leaveForm.endDate,
              reason: leaveForm.reason,
              status: 'pending',
            })
            setLeaveModal(false)
          }}>Submit</Button>
        </>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Leave type" className="sm:col-span-2">
            <Select value={leaveForm.leaveTypeId} onChange={(event) => setLeaveForm({ ...leaveForm, leaveTypeId: event.target.value })} placeholder="Select leave type"
              options={leaveTypes.filter((type) => type.active).map((type) => ({ value: type.id, label: type.name }))} />
          </Field>
          <Field label="Start date"><Input type="date" value={leaveForm.startDate} onChange={(event) => setLeaveForm({ ...leaveForm, startDate: event.target.value })} /></Field>
          <Field label="End date"><Input type="date" value={leaveForm.endDate} onChange={(event) => setLeaveForm({ ...leaveForm, endDate: event.target.value })} /></Field>
          <Field label="Reason" className="sm:col-span-2"><Textarea value={leaveForm.reason} onChange={(event) => setLeaveForm({ ...leaveForm, reason: event.target.value })} /></Field>
        </div>
      </Modal>
      <Card title="My profile">
        <dl className="grid gap-3 sm:grid-cols-2">
          {[['Name', `${employee.firstName} ${employee.lastName}`], ['Employee ID', employee.employeeNumber], ['Job title', employee.jobTitle], ['Work email', employee.workEmail], ['Joining date', formatDate(employee.joiningDate)], ['Status', employee.employmentStatus]].map(([label, value]) => (
            <div key={label}><dt className="text-xs text-ink-400">{label}</dt><dd className="mt-1 text-sm font-medium">{value}</dd></div>
          ))}
        </dl>
      </Card>
      <Card title="Leave balances">
        {ownBalances.length === 0 ? <p className="py-6 text-center text-sm text-ink-400">No leave balances configured</p> : (
          <div className="grid gap-2 sm:grid-cols-2">{ownBalances.map((balance) => <div key={balance.id} className="flex justify-between rounded-md border border-line px-3 py-2 text-sm"><span>{leaveTypes.find((type) => type.id === balance.leaveTypeId)?.name ?? 'Leave'}</span><Badge tone="green">{balance.entitlement + balance.carriedForward - balance.used} days</Badge></div>)}</div>
        )}
      </Card>
      <Board rows={ownLeaves} title={(leave) => formatDate(leave.startDate)} titleHeader="Leave start" columns={[
        { key: 'end', header: 'End', type: 'date', value: (leave) => leave.endDate, noOverdue: true },
        { key: 'status', header: 'Status', render: (leave) => <Badge tone={leave.status === 'approved' ? 'green' : leave.status === 'rejected' ? 'red' : 'orange'}>{leave.status}</Badge> },
      ]} emptyText="No leave applications" />
      <Board rows={ownAttendance} title={(record) => formatDate(record.date)} titleHeader="Date" columns={[
        { key: 'checkin', header: 'Check in', render: (record) => record.checkIn || '—' },
        { key: 'checkout', header: 'Check out', render: (record) => record.checkOut || '—' },
        { key: 'status', header: 'Status', render: (record) => <Badge tone={record.status === 'present' ? 'green' : record.status === 'late' ? 'orange' : 'gray'}>{record.status}</Badge> },
      ]} emptyText="No attendance records" />
      <Board rows={ownDocuments} title={(document) => document.name} titleHeader="Permitted document" columns={[
        { key: 'category', header: 'Category', render: (document) => document.category.replace('_', ' ') },
      ]} emptyText="No permitted documents" />
    </div>
  )
}
