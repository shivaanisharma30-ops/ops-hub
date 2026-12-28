import { useState } from 'react'
import { Board, BoardToolbar, Button, Field, Input, Modal, Select, Textarea, Badge } from '@/components/ui'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { useDocuments, useEmployees } from '@/modules/hr/data'
import type { EmployeeDocument } from '@/modules/hr/types'

export default function Documents() {
  const documents = useDocuments((s) => s.items)
  const add = useDocuments((s) => s.add)
  const remove = useDocuments((s) => s.remove)
  const employees = useEmployees((s) => s.items)
  const canViewSensitive = useCan('hr.documents.sensitive.view')
  const canManage = useCan('hr.documents.manage')
  const currentUser = useCurrentUser()
  const [q, setQ] = useState('')
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState({ employeeId: '', name: '', category: 'other' as EmployeeDocument['category'], confidential: true, notes: '', fileName: '', dataUrl: '' })

  const visible = documents.filter((document) =>
    (canViewSensitive || !document.confidential) &&
    (!q || document.name.toLowerCase().includes(q.toLowerCase())),
  )

  const handleFile = (file?: File) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setForm((current) => ({ ...current, fileName: file.name, dataUrl: typeof reader.result === 'string' ? reader.result : '' }))
    reader.readAsDataURL(file)
  }

  return (
    <div>
      <BoardToolbar search={q} onSearch={setQ} onNew={canManage ? () => setModal(true) : undefined} newLabel="Upload document" />
      <Board rows={visible} title={(document) => document.name} titleHeader="Document" columns={[
        { key: 'employee', header: 'Employee', render: (document) => {
          const employee = employees.find((item) => item.id === document.employeeId)
          return employee ? `${employee.firstName} ${employee.lastName}` : '—'
        } },
        { key: 'category', header: 'Category', render: (document) => document.category.replace('_', ' ') },
        { key: 'access', header: 'Access', render: (document) => <Badge tone={document.confidential ? 'red' : 'green'}>{document.confidential ? 'Restricted' : 'Permitted'}</Badge> },
        { key: 'file', header: 'File', render: (document) => document.dataUrl
          ? <a className="text-brand-700 underline" href={document.dataUrl} download={document.fileName}>View / download</a>
          : document.fileName || '—' },
        { key: 'actions', header: 'Actions', render: (document) => canManage
          ? <Button size="sm" variant="danger" onClick={() => remove(document.id)}>Remove</Button>
          : null },
      ]} emptyText="No documents available to this role" />

      <Modal open={modal} onClose={() => setModal(false)} title="Upload employee document" width="max-w-xl"
        footer={<><Button variant="ghost" onClick={() => setModal(false)}>Cancel</Button><Button onClick={() => {
          if (!form.employeeId || !form.name.trim()) return
          add({ ...form, uploadedByUserId: currentUser.id })
          setModal(false)
        }}>Upload</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Employee"><Select value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} placeholder="Select employee" options={employees.map((e) => ({ value: e.id, label: `${e.firstName} ${e.lastName}` }))} /></Field>
          <Field label="Document name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Category"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as EmployeeDocument['category'] })} options={[
            { value: 'employment_contract', label: 'Employment contract' }, { value: 'offer_letter', label: 'Offer letter' },
            { value: 'identity', label: 'Identity document' }, { value: 'address_proof', label: 'Address proof' },
            { value: 'certificate', label: 'Certificate' }, { value: 'other', label: 'Other HR document' },
          ]} /></Field>
          <Field label="Access"><Select value={form.confidential ? 'restricted' : 'permitted'} onChange={(e) => setForm({ ...form, confidential: e.target.value === 'restricted' })} options={[
            { value: 'restricted', label: 'Restricted' }, { value: 'permitted', label: 'Permitted' },
          ]} /></Field>
          <Field label="File" className="sm:col-span-2"><Input type="file" onChange={(e) => handleFile(e.target.files?.[0])} /></Field>
          <Field label="Notes" className="sm:col-span-2"><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
        </div>
      </Modal>
    </div>
  )
}
