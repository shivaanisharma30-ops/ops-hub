import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { BoardToolbar, Button, Field, Input, Modal, Select, Textarea } from '@/components/ui'
import { Can } from '@/core/auth/Can'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { userById } from '@/core/auth/users'
import { formatDate, todayStr, uid } from '@/core/utils'
import {
  CANDIDATE_STAGES,
  deletedRecordLabel,
  snapshotCandidate,
  useCandidates,
  useCandidateVersions,
  useClients,
  useRecruiters,
  useRequirements,
  type Candidate,
  type CandidateSnapshot,
  type Requirement,
} from '@/modules/recruitment/data'
import { deleteCandidateCv, getCandidateCv, storeCandidateCv } from '@/modules/recruitment/cvStorage'
import { FileUpload } from '@/modules/recruitment/components/FileUpload'

const SOURCES = [
  'Naukri Direct',
  'Naukri Job Post',
  'LinkedIn Direct',
  'LinkedIn Job Post',
  'Referral',
  'CV Library Direct',
  'CV Library Job Post',
  'Internal Employee',
  'Database',
]

type Draft = {
  requirementId: string
  date: string
  recruiterId: string
  candidateName: string
  emailId: string
  phoneNumber: string
  cvToJdMatchPercentage: string
  experience: string
  currentCtc: string
  expectedCtc: string
  noticePeriod: string
  currentLocation: string
  preferredLocation: string
  source: string
  referredBy: string
  comments: string
  status: Candidate['status']
  cvFileName: string
  cvFileSize?: number
  cvFileType?: string
  cvUploadedAt?: string
  cvFileId?: string
  sharedWithClient: boolean
  cvSubmissionDate: string
  clientFeedback: string
  feedbackStatus: 'awaiting' | 'received' | 'shortlisted' | 'rejected' | 'delayed'
  feedbackReceivedDate: string
}

const emptyDraft = (): Draft => ({
  requirementId: '',
  date: todayStr(),
  recruiterId: '',
  candidateName: '',
  emailId: '',
  phoneNumber: '',
  cvToJdMatchPercentage: '',
  experience: '',
  currentCtc: '',
  expectedCtc: '',
  noticePeriod: '',
  currentLocation: '',
  preferredLocation: '',
  source: '',
  referredBy: '',
  comments: '',
  status: 'new',
  cvFileName: '',
  sharedWithClient: false,
  cvSubmissionDate: '',
  clientFeedback: '',
  feedbackStatus: 'awaiting',
  feedbackReceivedDate: '',
})

const draftFromCandidate = (candidate?: Candidate): Draft => candidate ? {
  requirementId: candidate.requirementId ?? '',
  date: candidate.date || todayStr(),
  recruiterId: candidate.recruiterId,
  candidateName: candidate.candidateName || candidate.name || '',
  emailId: candidate.emailId || '',
  phoneNumber: candidate.phoneNumber || '',
  cvToJdMatchPercentage: candidate.cvToJdMatchPercentage || '',
  experience: candidate.experience || '',
  currentCtc: candidate.currentCtc?.toString() || '',
  expectedCtc: candidate.expectedCtc?.toString() || '',
  noticePeriod: candidate.noticePeriod || '',
  currentLocation: candidate.currentLocation || '',
  preferredLocation: candidate.preferredLocation || '',
  source: candidate.source || '',
  referredBy: candidate.referredBy || '',
  comments: candidate.comments || '',
  status: candidate.status || 'new',
  cvFileName: candidate.cv?.fileName || candidate.cvFileName || '',
  cvFileSize: candidate.cv?.fileSize ?? candidate.cvFileSize,
  cvFileType: candidate.cv?.fileType ?? candidate.cvFileType,
  cvUploadedAt: candidate.cv?.uploadedAt ?? candidate.cvUploadedAt,
  cvFileId: candidate.cv?.fileId ?? candidate.cvFileId,
  sharedWithClient: candidate.sharedWithClient ?? false,
  cvSubmissionDate: candidate.cvSubmissionDate ?? '',
  clientFeedback: candidate.clientFeedback ?? '',
  feedbackStatus: candidate.feedbackStatus ?? 'awaiting',
  feedbackReceivedDate: candidate.feedbackReceivedDate ?? '',
} : emptyDraft()

const requirementClient = (requirement: Requirement, clients: ReturnType<typeof useClients.getState>['items']) =>
  requirement.clientId ? clients.find((client) => String(client.id) === String(requirement.clientId))?.companyName || requirement.clientName || requirement.client : requirement.clientName || requirement.client

const displayRequirementValues = (candidate: Candidate, requirements: Requirement[], clients: ReturnType<typeof useClients.getState>['items']) => {
  if (!candidate.requirementId) return { roleId: '-', roleName: '-', client: '-', geo: '-', spoc: '-' }
  const requirement = requirements.find((item) => String(item.id) === String(candidate.requirementId))
  if (!requirement) return { roleId: deletedRecordLabel(candidate.requirementId), roleName: deletedRecordLabel(candidate.requirementId), client: deletedRecordLabel(candidate.requirementId), geo: deletedRecordLabel(candidate.requirementId), spoc: deletedRecordLabel(candidate.requirementId) }
  return { roleId: requirement.roleId || '-', roleName: requirement.title || '-', client: requirementClient(requirement, clients) || '-', geo: requirement.geo || '-', spoc: requirement.spoc || '-' }
}

const recruiterName = (candidate: Candidate, recruiters: { id: string; name: string; userId?: string }[]) =>
  recruiters.find((item) => item.userId === candidate.recruiterId || item.id === candidate.recruiterId)?.name || candidate.recruiter || '-'

const cvName = (candidate: Candidate) => candidate.cv?.fileName || candidate.cvFileName || '-'

const formatDateDisplay = (value?: string) => value ? formatDate(value) : '-'

export function Candidates() {
  const me = useCurrentUser()
  const candidates = useCandidates((state) => state.items)
  const addCandidate = useCandidates((state) => state.add)
  const updateCandidate = useCandidates((state) => state.update)
  const requirements = useRequirements((state) => state.items)
  const clients = useClients((state) => state.items)
  const recruiters = useRecruiters((state) => state.items)
  const addRecruiter = useRecruiters((state) => state.add)
  const canSeeSalary = useCan('recruitment.salary.view')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Candidate>()
  const [draft, setDraft] = useState<Draft>(emptyDraft())
  const [selectedFile, setSelectedFile] = useState<File>()
  const [removeCv, setRemoveCv] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [requirementSearch, setRequirementSearch] = useState('')
  const [addingRecruiter, setAddingRecruiter] = useState(false)
  const [newRecruiter, setNewRecruiter] = useState('')
  const [historyCandidate, setHistoryCandidate] = useState<Candidate>()
  const versions = useCandidateVersions((state) => state.items)

  const visible = useMemo(() => candidates.filter((candidate) => {
    if (me.role === 'recruiter') return candidate.recruiterId === me.id
    if (me.role === 'senior_recruiter') return ['u-jagdish', 'u-soundarya'].includes(candidate.recruiterId)
    return true
  }), [candidates, me.role, me.id])

  const filteredRequirements = requirements.filter((requirement) =>
    `${requirement.roleId} ${requirement.title} ${requirementClient(requirement, clients)}`.toLowerCase().includes(requirementSearch.toLowerCase()),
  )

  const openForm = (candidate?: Candidate) => {
    setEditing(candidate)
    const next = draftFromCandidate(candidate)
    if (!candidate) {
      const meRecruiter = recruiters.find((item) => item.userId === me.id)
      if (meRecruiter) next.recruiterId = meRecruiter.userId || meRecruiter.id
    }
    setDraft(next)
    setSelectedFile(undefined)
    setRemoveCv(false)
    setError('')
    setRequirementSearch('')
    setAddingRecruiter(false)
    setNewRecruiter('')
    setOpen(true)
  }

  useEffect(() => {
    if (!open) setError('')
  }, [open])

  const saveRecruiter = () => {
    const name = newRecruiter.trim()
    if (!name) return
    if (recruiters.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
      setError('Recruiter already exists.')
      return
    }
    const matchingUser = userById(name === 'Jagdish' ? 'u-jagdish' : name === 'Soundarya' ? 'u-soundarya' : '')
    const record = addRecruiter({ name, userId: matchingUser?.id })
    setDraft((previous) => ({ ...previous, recruiterId: record.userId || record.id }))
    setAddingRecruiter(false)
    setNewRecruiter('')
  }

  const createVersion = (candidate: Candidate, before?: CandidateSnapshot) => {
    const snapshot = snapshotCandidate(candidate)
    const fields = before ? (Object.keys(snapshot) as (keyof CandidateSnapshot)[]).filter((field) => before[field] !== snapshot[field]) : []
    const versions = useCandidateVersions.getState().items.filter((item) => item.candidateId === candidate.id)
    const cvReplaced = !!before && (before.cvFileId !== snapshot.cvFileId || before.cvFileName !== snapshot.cvFileName)
    useCandidateVersions.getState().add({
      candidateId: candidate.id,
      versionNumber: versions.reduce((max, item) => Math.max(max, item.versionNumber), 0) + 1,
      changedAt: todayStr(),
      changedById: me.id,
      changeType: before ? (cvReplaced ? 'cv_replaced' : 'edited') : 'created',
      changedFields: fields as string[],
      cvFileName: candidate.cv?.fileName || candidate.cvFileName || '',
      snapshot,
    })
  }

  const save = async () => {
    if (!draft.requirementId) { setError('Requirement is required.'); return }
    if (!draft.candidateName.trim()) { setError('Candidate Name is required.'); return }
    if (!draft.date) { setError('Date is required.'); return }
    if (draft.emailId && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.emailId)) { setError('Enter a valid Email ID.'); return }
    if (draft.phoneNumber && !/\d/.test(draft.phoneNumber)) { setError('Phone Number must contain digits.'); return }
    if (draft.cvToJdMatchPercentage && (!/^\d+(?:\.\d+)?$/.test(draft.cvToJdMatchPercentage) || Number(draft.cvToJdMatchPercentage) < 0 || Number(draft.cvToJdMatchPercentage) > 100)) { setError('CV-to-JD Match Percentage must be from 0 to 100.'); return }
    if (draft.source === 'Referral' && !draft.referredBy.trim()) { setError('Referred By is required for Referral.'); return }
    if (draft.sharedWithClient && !draft.cvSubmissionDate) { setError('CV Submission Date is required when shared with client.'); return }
    const email = draft.emailId.trim().toLowerCase()
    const phone = draft.phoneNumber.trim()
    const duplicate = candidates.find((item) => item.id !== editing?.id && ((email && item.emailId?.toLowerCase() === email) || (phone && item.phoneNumber === phone)))
    if (duplicate) {
      if (!window.confirm(`A candidate already exists with the same Email ID or Phone Number (${duplicate.candidateName || duplicate.name}). Continue anyway?`)) return
    }

    let cvFileName = draft.cvFileName
    let cvFileSize = draft.cvFileSize
    let cvFileType = draft.cvFileType
    let cvUploadedAt = draft.cvUploadedAt
    let cvFileId = draft.cvFileId
    if (selectedFile) {
      if (cvFileId) await deleteCandidateCv(cvFileId)
      cvFileId = uid()
      await storeCandidateCv(cvFileId, selectedFile)
      cvFileName = selectedFile.name
      cvFileSize = selectedFile.size
      cvFileType = selectedFile.type
      cvUploadedAt = new Date().toISOString()
    } else if (removeCv) {
      if (cvFileId) await deleteCandidateCv(cvFileId)
      cvFileName = ''
      cvFileSize = undefined
      cvFileType = undefined
      cvUploadedAt = undefined
      cvFileId = undefined
    }

    const recruiter = recruiters.find((item) => item.id === draft.recruiterId || item.userId === draft.recruiterId)
    const requirement = requirements.find((item) => String(item.id) === String(draft.requirementId))
    const fields = {
      date: draft.date,
      recruiter: recruiter?.name || draft.recruiterId,
      recruiterId: recruiter?.userId || recruiter?.id || draft.recruiterId,
      requirementId: draft.requirementId,
      roleId: requirement?.roleId,
      roleName: requirement?.title,
      client: requirement ? requirementClient(requirement, clients) : undefined,
      geo: requirement?.geo,
      spoc: requirement?.spoc,
      candidateName: draft.candidateName.trim(),
      emailId: draft.emailId.trim(),
      phoneNumber: draft.phoneNumber.trim(),
      cvToJdMatchPercentage: draft.cvToJdMatchPercentage.trim(),
      experience: draft.experience.trim(),
      currentCtc: draft.currentCtc.trim(),
      expectedCtc: draft.expectedCtc.trim(),
      noticePeriod: draft.noticePeriod.trim(),
      currentLocation: draft.currentLocation.trim(),
      preferredLocation: draft.preferredLocation.trim(),
      source: draft.source,
      referredBy: draft.source === 'Referral' ? draft.referredBy.trim() : undefined,
      comments: draft.comments.trim(),
      cv: cvFileName ? { fileName: cvFileName, fileSize: cvFileSize, fileType: cvFileType, uploadedAt: cvUploadedAt, fileId: cvFileId } : undefined,
      cvFileName,
      cvFileSize,
      cvFileType,
      cvUploadedAt,
      cvFileId,
      status: draft.status,
      sharedWithClient: draft.sharedWithClient,
      cvSubmissionDate: draft.sharedWithClient ? draft.cvSubmissionDate : undefined,
      clientFeedback: draft.sharedWithClient ? draft.clientFeedback : undefined,
      feedbackStatus: draft.sharedWithClient ? draft.feedbackStatus : undefined,
      feedbackReceivedDate: draft.sharedWithClient ? (draft.feedbackReceivedDate || undefined) : undefined,
    }
    if (editing) {
      const before = snapshotCandidate(editing)
      updateCandidate(editing.id, fields)
      createVersion({ ...editing, ...fields }, before)
      setNotice('Candidate updated successfully.')
    } else {
      const candidate = addCandidate(fields)
      createVersion(candidate)
      setNotice('Candidate added successfully.')
    }
    setOpen(false)
    setEditing(undefined)
  }

  const openCv = async (candidate: Candidate) => {
    const id = candidate.cv?.fileId || candidate.cvFileId
    if (!id) return
    const blob = await getCandidateCv(id)
    if (!blob) { setNotice('CV file was not found in browser storage.'); return }
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank', 'noopener,noreferrer')
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  const downloadCv = async (candidate: Candidate) => {
    const id = candidate.cv?.fileId || candidate.cvFileId
    if (!id) return
    const blob = await getCandidateCv(id)
    if (!blob) { setNotice('CV file was not found in browser storage.'); return }
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = cvName(candidate)
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
  }

  const searched = visible.filter((candidate) => {
    const values = displayRequirementValues(candidate, requirements, clients)
    return `${candidate.candidateName || candidate.name || ''} ${candidate.emailId || ''} ${candidate.phoneNumber || ''} ${values.roleId} ${values.roleName} ${values.client} ${recruiterName(candidate, recruiters)} ${candidate.source || ''} ${candidate.referredBy || ''}`.toLowerCase().includes(q.toLowerCase())
  })

  const selectedRequirement = requirements.find((item) => String(item.id) === String(draft.requirementId))
  const selectedRequirementClient = selectedRequirement ? requirementClient(selectedRequirement, clients) : ''

  return (
    <>
      {notice && <p className="mb-3 text-sm text-tone-green" role="status">{notice}</p>}
      <BoardToolbar search={q} onSearch={setQ} newLabel="Add candidate" onNew={() => openForm()} />
      <div className="overflow-x-auto rounded-lg border border-line" style={{ scrollbarWidth: 'thin' }}>
        <table className="w-max border-collapse text-sm">
          <thead className="sticky top-0 z-20 bg-surface">
            <tr>
              {[
                ['Date', '120px'], ['Recruiter', '130px'], ['Role ID', '120px'], ['Role Name', '180px'], ['Client', '170px'], ['Geo', '100px'], ['SPOC', '150px'], ['Candidate Name', '190px'], ['Email ID', '220px'], ['Phone Number', '140px'], ['CV-to-JD Match Percentage', '150px'], ['Experience', '120px'],
                ...(canSeeSalary ? [['Current CTC', '130px'], ['Expected CTC (ECTC)', '140px']] as [string, string][] : []),
                ['Notice Period', '130px'], ['Current Location', '150px'], ['Preferred Location', '150px'], ['Source', '160px'], ['Referred By', '150px'], ['Comments', '240px'], ['Upload CV', '200px'], ['Status', '120px'], ['Actions', '90px'],
              ].map(([label, width]) => (
                <th key={label} className={`border-b border-line bg-surface px-4 py-3 text-left text-xs font-semibold whitespace-nowrap ${label === 'Candidate Name' ? 'sticky left-0 z-30' : ''} ${label === 'Actions' ? 'sticky right-0 z-30' : ''}`} style={{ minWidth: width, width }}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {searched.map((candidate) => {
              const values = displayRequirementValues(candidate, requirements, clients)
              const status = CANDIDATE_STAGES.find((item) => item.value === candidate.status)
              const cv = cvName(candidate)
              const cells: Array<[string, ReactNode]> = [
                ['Date', formatDateDisplay(candidate.date)],
                ['Recruiter', recruiterName(candidate, recruiters)],
                ['Role ID', values.roleId],
                ['Role Name', values.roleName],
                ['Client', values.client],
                ['Geo', values.geo],
                ['SPOC', values.spoc],
                ['Candidate Name', candidate.candidateName || candidate.name || '-'],
                ['Email ID', candidate.emailId || '-'],
                ['Phone Number', candidate.phoneNumber || '-'],
                ['CV-to-JD Match Percentage', candidate.cvToJdMatchPercentage ? `${candidate.cvToJdMatchPercentage}%` : '-'],
                ['Experience', candidate.experience || '-'],
              ]
              if (canSeeSalary) {
                cells.push(['Current CTC', candidate.currentCtc || '-'], ['Expected CTC (ECTC)', candidate.expectedCtc || '-'])
              }
              cells.push(
                ['Notice Period', candidate.noticePeriod || '-'],
                ['Current Location', candidate.currentLocation || '-'],
                ['Preferred Location', candidate.preferredLocation || '-'],
                ['Source', candidate.source || '-'],
                ['Referred By', candidate.source === 'Referral' ? candidate.referredBy || '-' : '-'],
                ['Comments', candidate.comments || '-'],
                ['Upload CV', cv],
                ['Status', status?.label || candidate.status || '-'],
                ['Actions', 'Edit'],
              )
              return (
                <tr key={candidate.id} className="h-14 hover:bg-canvas">
                  {cells.map(([label, value]) => (
                    <td key={label} className={`border-b border-line px-4 py-3 align-middle ${label === 'Candidate Name' ? 'sticky left-0 z-10 bg-surface' : ''} ${label === 'Actions' ? 'sticky right-0 z-10 bg-surface' : ''}`} style={{ minWidth: [
                      ['Date', '120px'], ['Recruiter', '130px'], ['Role ID', '120px'], ['Role Name', '180px'], ['Client', '170px'], ['Geo', '100px'], ['SPOC', '150px'], ['Candidate Name', '190px'], ['Email ID', '220px'], ['Phone Number', '140px'], ['CV-to-JD Match Percentage', '150px'], ['Experience', '120px'], ['Current CTC', '130px'], ['Expected CTC (ECTC)', '140px'], ['Notice Period', '130px'], ['Current Location', '150px'], ['Preferred Location', '150px'], ['Source', '160px'], ['Referred By', '150px'], ['Comments', '240px'], ['Upload CV', '200px'], ['Status', '120px'], ['Actions', '90px'],
                    ].find((item) => item[0] === label)?.[1], width: undefined }}>
                      {label === 'Upload CV' ? (
                        <div>
                          <div className="whitespace-nowrap">{cv}</div>
                          {cv !== '-' && (candidate.cv?.fileId || candidate.cvFileId) && (
                            <div className="mt-1 flex gap-1">
                              <Button size="sm" variant="secondary" onClick={() => void openCv(candidate)}>View</Button>
                              <Button size="sm" variant="secondary" onClick={() => void downloadCv(candidate)}>Download</Button>
                            </div>
                          )}
                        </div>
                      ) : label === 'Status' ? (
                        <span className="inline-flex h-6 items-center rounded-full bg-canvas px-2 text-xs">{value}</span>
                      ) : label === 'Actions' ? (
                        <div className="flex flex-col gap-1">
                          <Button size="sm" variant="secondary" onClick={() => openForm(candidate)}>Edit</Button>
                          <Button size="sm" variant="secondary" onClick={() => setHistoryCandidate(candidate)}>History</Button>
                        </div>
                      ) : (
                        <span className={['Role Name', 'Client', 'SPOC', 'Candidate Name', 'Current Location', 'Preferred Location', 'Comments'].includes(label) ? '' : 'whitespace-nowrap'}>{value || '-'}</span>
                      )}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
        {!searched.length && <p className="p-4 text-sm text-ink-500">No candidates.</p>}
      </div>

      {historyCandidate && (
        <Modal open onClose={() => setHistoryCandidate(undefined)} title={`Version history · ${historyCandidate.candidateName || historyCandidate.name}`} width="max-w-3xl">
          <div className="space-y-2">
            {versions.filter((version) => version.candidateId === historyCandidate.id).sort((a, b) => b.versionNumber - a.versionNumber).map((version) => (
              <div key={version.id} className="rounded-lg border border-line p-3">
                <div className="font-medium">Version {version.versionNumber}</div>
                <div className="text-xs text-ink-500">{formatDate(version.changedAt)} · {userById(version.changedById)?.name || version.changedById}</div>
                {canSeeSalary ? (
                  <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                    <span>Current CTC: {version.snapshot.currentCtc || '-'}</span>
                    <span>Expected CTC (ECTC): {version.snapshot.expectedCtc || '-'}</span>
                  </div>
                ) : null}
                <div className="mt-2 text-sm">CV: {version.cvFileName || '-'}</div>
              </div>
            ))}
            {!versions.some((version) => version.candidateId === historyCandidate.id) && <p className="text-sm text-ink-500">No version history.</p>}
          </div>
        </Modal>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit candidate' : 'Add candidate'} width="max-w-4xl" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={() => void save()}>{editing ? 'Save candidate' : 'Add candidate'}</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Requirement" className="col-span-2">
            <Input placeholder="Search requirements" value={requirementSearch} onChange={(event) => setRequirementSearch(event.target.value)} />
            <Select value={draft.requirementId} placeholder="Select requirement" options={filteredRequirements.map((requirement) => ({ value: requirement.id, label: `${requirement.roleId} · ${requirement.title} · ${requirementClient(requirement, clients)}` }))} onChange={(event) => setDraft((previous) => ({ ...previous, requirementId: event.target.value }))} />
          </Field>
          <Field label="Date"><Input type="date" required value={draft.date} onChange={(event) => setDraft((previous) => ({ ...previous, date: event.target.value }))} /></Field>
          <Field label="Recruiter">
            <Select value={draft.recruiterId} placeholder="Select recruiter" options={[...recruiters.map((recruiter) => ({ value: recruiter.userId || recruiter.id, label: recruiter.name })), { value: '__add_recruiter__', label: 'Add new recruiter' }]} onChange={(event) => { if (event.target.value === '__add_recruiter__') setAddingRecruiter(true); else setDraft((previous) => ({ ...previous, recruiterId: event.target.value })) }} />
            {addingRecruiter && <div className="mt-2 flex gap-2"><Input value={newRecruiter} onChange={(event) => setNewRecruiter(event.target.value)} placeholder="Recruiter name" /><Button size="sm" onClick={saveRecruiter}>Save</Button></div>}
          </Field>
          <Field label="Role ID"><Input readOnly value={selectedRequirement?.roleId || ''} /></Field>
          <Field label="Role Name"><Input readOnly value={selectedRequirement?.title || ''} /></Field>
          <Field label="Client"><Input readOnly value={selectedRequirementClient} /></Field>
          <Field label="Geo"><Input readOnly value={selectedRequirement?.geo || ''} /></Field>
          <Field label="SPOC"><Input readOnly value={selectedRequirement?.spoc || ''} /></Field>
          <Field label="Candidate Name" className="col-span-2"><Input required value={draft.candidateName} onChange={(event) => setDraft((previous) => ({ ...previous, candidateName: event.target.value }))} /></Field>
          <Field label="Email ID"><Input value={draft.emailId} onChange={(event) => setDraft((previous) => ({ ...previous, emailId: event.target.value }))} /></Field>
          <Field label="Phone Number"><Input value={draft.phoneNumber} onChange={(event) => setDraft((previous) => ({ ...previous, phoneNumber: event.target.value }))} /></Field>
          <Field label="CV-to-JD Match Percentage"><div className="relative"><Input value={draft.cvToJdMatchPercentage} onChange={(event) => setDraft((previous) => ({ ...previous, cvToJdMatchPercentage: event.target.value }))} /><span className="absolute right-3 top-2 text-sm text-ink-500">%</span></div></Field>
          <Field label="Experience"><Input value={draft.experience} onChange={(event) => setDraft((previous) => ({ ...previous, experience: event.target.value }))} /></Field>
          <Can permission="recruitment.salary.view">
            <Field label="Current CTC"><Input value={draft.currentCtc} onChange={(event) => setDraft((previous) => ({ ...previous, currentCtc: event.target.value }))} /></Field>
          </Can>
          <Can permission="recruitment.salary.view">
            <Field label="Expected CTC (ECTC)"><Input value={draft.expectedCtc} onChange={(event) => setDraft((previous) => ({ ...previous, expectedCtc: event.target.value }))} /></Field>
          </Can>
          <Field label="Notice Period"><Input value={draft.noticePeriod} onChange={(event) => setDraft((previous) => ({ ...previous, noticePeriod: event.target.value }))} /></Field>
          <Field label="Current Location"><Input value={draft.currentLocation} onChange={(event) => setDraft((previous) => ({ ...previous, currentLocation: event.target.value }))} /></Field>
          <Field label="Preferred Location"><Input value={draft.preferredLocation} onChange={(event) => setDraft((previous) => ({ ...previous, preferredLocation: event.target.value }))} /></Field>
          <Field label="Source"><Select value={draft.source} placeholder="Select source" options={SOURCES.map((source) => ({ value: source, label: source }))} onChange={(event) => setDraft((previous) => ({ ...previous, source: event.target.value, referredBy: event.target.value === 'Referral' ? previous.referredBy : '' }))} /></Field>
          {draft.source === 'Referral' && <Field label="Referred By"><Input required value={draft.referredBy} onChange={(event) => setDraft((previous) => ({ ...previous, referredBy: event.target.value }))} /></Field>}
          <Field label="Comments" className="col-span-2"><Textarea value={draft.comments} onChange={(event) => setDraft((previous) => ({ ...previous, comments: event.target.value }))} /></Field>
          <Field label="Status"><Select value={draft.status} options={CANDIDATE_STAGES} onChange={(event) => setDraft((previous) => ({ ...previous, status: event.target.value as Candidate['status'] }))} /></Field>
          <Field label="Upload CV" className="col-span-2">
            <FileUpload label="CV" existingName={removeCv ? undefined : draft.cvFileName} existingSize={draft.cvFileSize} existingFileId={removeCv ? undefined : draft.cvFileId} resetKey={`${open}-${editing?.id ?? 'new'}-${draft.cvFileId ?? ''}`} onChange={(file, removeExisting) => { setSelectedFile(file); setRemoveCv(!!removeExisting) }} />
          </Field>
          <div className="col-span-2 border-t border-line pt-4">
            <h3 className="mb-3 text-sm font-semibold text-ink-900">Client Submission</h3>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft.sharedWithClient}
                onChange={(event) => setDraft((previous) => event.target.checked
                  ? { ...previous, sharedWithClient: true, cvSubmissionDate: previous.cvSubmissionDate || todayStr(), feedbackStatus: previous.feedbackStatus || 'awaiting' }
                  : { ...previous, sharedWithClient: false, cvSubmissionDate: '', clientFeedback: '', feedbackStatus: 'awaiting', feedbackReceivedDate: '' })}
              />
              CV shared with client
            </label>
            {draft.sharedWithClient && (
              <div className="mt-3 grid grid-cols-2 gap-4">
                <Field label="CV Submission Date"><Input type="date" required value={draft.cvSubmissionDate} onChange={(event) => setDraft((previous) => ({ ...previous, cvSubmissionDate: event.target.value }))} /></Field>
                <Field label="Feedback Status">
                  <Select
                    value={draft.feedbackStatus}
                    options={[
                      { value: 'awaiting', label: 'Awaiting Feedback' },
                      { value: 'received', label: 'Feedback Received' },
                      { value: 'shortlisted', label: 'Shortlisted' },
                      { value: 'rejected', label: 'Rejected' },
                      { value: 'delayed', label: 'Delayed' },
                    ]}
                    onChange={(event) => setDraft((previous) => {
                      const next = event.target.value as Draft['feedbackStatus']
                      const shouldSetReceived = (previous.feedbackStatus === 'awaiting' || previous.feedbackStatus === 'delayed') && next !== 'awaiting' && next !== 'delayed'
                      return { ...previous, feedbackStatus: next, feedbackReceivedDate: shouldSetReceived ? todayStr() : previous.feedbackReceivedDate }
                    })}
                  />
                </Field>
                <Field label="Client Feedback" className="col-span-2"><Textarea value={draft.clientFeedback} onChange={(event) => setDraft((previous) => ({ ...previous, clientFeedback: event.target.value }))} /></Field>
              </div>
            )}
          </div>
          {error && <p className="col-span-2 text-sm text-tone-red">{error}</p>}
        </div>
      </Modal>
    </>
  )
}
