import { useState } from 'react'
import { Board, BoardToolbar, Button, Card, Field, Input, Modal, Select, Badge } from '@/components/ui'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { todayStr } from '@/core/utils'
import { useAttendance, useEmployees } from '@/modules/hr/data'
import type { AttendanceRecord } from '@/modules/hr/types'

export default function Attendance() {
  const records = useAttendance((s) => s.items)
  const add = useAttendance((s) => s.add)
  const update = useAttendance((s) => s.update)
  const employees = useEmployees((s) => s.items)
  const canManage = useCan('hr.attendance.manage')
  const currentUser = useCurrentUser()
  const [q, setQ] = useState('')
  const [date, setDate] = useState(todayStr())
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState({ employeeId: '', date: todayStr(), checkIn: '', checkOut: '', status: 'present' as AttendanceRecord['status'], source: 'manual' as const, notes: '' })

  const visible = records.filter((record) =>
    record.date === date &&
    (!q || employees.find((e) => e.id === record.employeeId)?.firstName.toLowerCase().includes(q.toLowerCase())),
  )
  const employeeRecord = employees.find((employee) => employee.userId === currentUser.id)
  const ownRecord = employeeRecord ? records.find((record) => record.employeeId === employeeRecord.id && record.date === todayStr()) : undefined
  const checkIn = () => {
    if (!employeeRecord || !canManage) return
    if (ownRecord) update(ownRecord.id, { checkIn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })
    else add({ employeeId: employeeRecord.id, date: todayStr(), checkIn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), status: 'present', source: 'manual' })
  }
  const checkOut = () => {
    if (!ownRecord) return
    update(ownRecord.id, { checkOut: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })
  }

  return (
    <div className="space-y-4">
      {employeeRecord && (
        <Card padded>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-sm font-medium">My attendance</p><p className="text-xs text-ink-400">{todayStr()}</p></div>
            <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={checkIn} disabled={!!ownRecord?.checkIn}>Check in</Button><Button size="sm" onClick={checkOut} disabled={!ownRecord?.checkIn || !!ownRecord?.checkOut}>Check out</Button></div>
          </div>
        </Card>
      )}
      <BoardToolbar search={q} onSearch={setQ} onNew={canManage ? () => setModal(true) : undefined} newLabel="Add attendance">
        <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </BoardToolbar>
      <Board rows={visible} title={(record) => {
        const employee = employees.find((item) => item.id === record.employeeId)
        return employee ? `${employee.firstName} ${employee.lastName}` : 'Unknown employee'
      }} titleHeader="Employee" columns={[
        { key: 'checkin', header: 'Check in', render: (record) => record.checkIn || '—' },
        { key: 'checkout', header: 'Check out', render: (record) => record.checkOut || '—' },
        { key: 'hours', header: 'Hours', type: 'number', value: (record) => record.workingMinutes ? Math.round(record.workingMinutes / 60 * 10) / 10 : '—' },
        { key: 'status', header: 'Status', type: 'status', value: (record) => record.status, options: [
          { value: 'present', label: 'Present', tone: 'green' }, { value: 'late', label: 'Late', tone: 'orange' },
          { value: 'absent', label: 'Absent', tone: 'red' }, { value: 'half_day', label: 'Half day', tone: 'blue' },
          { value: 'holiday', label: 'Holiday', tone: 'purple' }, { value: 'remote', label: 'Remote', tone: 'teal' },
        ], onChange: canManage ? (record, value) => update(record.id, { status: value as AttendanceRecord['status'] }) : undefined },
        { key: 'source', header: 'Source', render: (record) => <Badge tone={record.source === 'manual' ? 'blue' : 'purple'}>{record.source}</Badge> },
      ]} emptyText="No attendance records for this date" />

      <Modal open={modal} onClose={() => setModal(false)} title="Add attendance record" footer={<><Button variant="ghost" onClick={() => setModal(false)}>Cancel</Button><Button onClick={() => {
        if (!form.employeeId) return
        add(form)
        setModal(false)
      }}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Employee"><Select value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} placeholder="Select employee" options={employees.map((e) => ({ value: e.id, label: `${e.firstName} ${e.lastName}` }))} /></Field>
          <Field label="Date"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <Field label="Check in"><Input type="time" value={form.checkIn} onChange={(e) => setForm({ ...form, checkIn: e.target.value })} /></Field>
          <Field label="Check out"><Input type="time" value={form.checkOut} onChange={(e) => setForm({ ...form, checkOut: e.target.value })} /></Field>
          <Field label="Status" className="sm:col-span-2"><Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AttendanceRecord['status'] })} options={[
            { value: 'present', label: 'Present' }, { value: 'late', label: 'Late' }, { value: 'absent', label: 'Absent' },
            { value: 'half_day', label: 'Half day' }, { value: 'holiday', label: 'Holiday' }, { value: 'remote', label: 'Remote' },
          ]} /></Field>
        </div>
      </Modal>
    </div>
  )
}
