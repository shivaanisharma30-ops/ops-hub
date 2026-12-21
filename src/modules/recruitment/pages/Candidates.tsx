import { useEffect, useRef, useState } from 'react'
import {
  Board,
  BoardToolbar,
  Button,
  Field,
  Input,
  Modal,
  Select,
  searchRows,
} from '@/components/ui'
import { Can } from '@/core/auth/Can'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { userById } from '@/core/auth/users'
import { USERS } from '@/core/auth/users'
import { cn, daysFromToday, formatDate, todayStr, uid } from '@/core/utils'
import {
  CANDIDATE_STAGES,
  snapshotCandidate,
  useCandidates,
  useCandidateVersions,
  useSubmissions,
  useInterviews,
  useOffers,
  type Candidate,
  type CandidateSnapshot,
  type CandidateVersion,
} from '@/modules/recruitment/data'
import { canManageRecruitmentRecord, ConfirmDeleteModal } from '@/modules/recruitment/RecruitmentCrud'
import { deleteCandidateCv, getCandidateCv, storeCandidateCv } from '@/modules/recruitment/cvStorage'

type CandidateDraft = {
  name: string
  role: string
  recruiterId: string
  stage: Candidate['stage']
  interviewDate: string
  cvFileName: string
  cvFileSize?: number
  cvFileType?: string
  cvUploadedAt?: string
  cvFileId?: string
  currentCtc: string
  expectedCtc: string
}

const draftFromCandidate = (candidate?: Candidate): CandidateDraft => ({
  name: candidate?.name ?? '',
  role: candidate?.role ?? '',
  recruiterId: candidate?.recruiterId ?? '',
  stage: candidate?.stage ?? 'screening',
  interviewDate: candidate?.interviewDate ?? daysFromToday(7),
  cvFileName: candidate?.cvFileName ?? '',
  cvFileSize: candidate?.cvFileSize,
  cvFileType: candidate?.cvFileType,
  cvUploadedAt: candidate?.cvUploadedAt,
  cvFileId: candidate?.cvFileId,
  currentCtc: String(candidate?.currentCtc ?? ''),
  expectedCtc: String(candidate?.expectedCtc ?? ''),
})

const FIELD_LABELS: Record<keyof CandidateSnapshot, string> = {
  name: 'Name',
  role: 'Role',
  recruiterId: 'Recruiter',
  stage: 'Stage',
  interviewDate: 'Interview date',
  cvFileName: 'CV file',
  cvFileSize: 'CV size',
  cvFileType: 'CV type',
  cvUploadedAt: 'CV uploaded',
  cvFileId: 'CV file ID',
  currentCtc: 'Current CTC',
  expectedCtc: 'Expected CTC',
}

const fieldValue = (field: keyof CandidateSnapshot, value: unknown) => {
  if (field === 'recruiterId') return userById(String(value))?.name ?? String(value ?? '—')
  if (field === 'stage') return CANDIDATE_STAGES.find((stage) => stage.value === value)?.label ?? String(value ?? '—')
  if (field === 'interviewDate') return value ? formatDate(String(value)) : '—'
  if (typeof value === 'number') return `${value} LPA`
  return String(value ?? '—')
}

function CandidateForm({
  open,
  candidate,
  onClose,
  onSave,
}: {
  open: boolean
  candidate?: Candidate
  onClose: () => void
  onSave: (draft: CandidateDraft, file?: File, removeCv?: boolean) => Promise<void>
}) {
  const [draft, setDraft] = useState<CandidateDraft>(draftFromCandidate(candidate))
  const [selectedFile, setSelectedFile] = useState<File>()
  const [removeCv, setRemoveCv] = useState(false)
  const [fileError, setFileError] = useState('')
  const [saving, setSaving] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setDraft(draftFromCandidate(candidate))
      setSelectedFile(undefined)
      setRemoveCv(false)
      setFileError('')
    }
  }, [open, candidate])

  const close = () => {
    setDraft(draftFromCandidate())
    onClose()
  }

  const chooseFile = (file?: File) => {
    if (!file) return
    const allowed = ['.pdf', '.doc', '.docx']
    const lowerName = file.name.toLowerCase()
    if (!allowed.some((extension) => lowerName.endsWith(extension))) {
      setFileError('Choose a PDF, DOC or DOCX file.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setFileError('The CV must be 5 MB or smaller.')
      return
    }
    setFileError('')
    setSelectedFile(file)
    setRemoveCv(false)
  }

  const save = async () => {
    if (!draft.name.trim() || !draft.role.trim() || !draft.interviewDate) return
    setSaving(true)
    await onSave({ ...draft, name: draft.name.trim(), role: draft.role.trim(), cvFileName: selectedFile?.name ?? draft.cvFileName.trim() }, selectedFile, removeCv)
    setSaving(false)
    close()
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={candidate ? 'Edit candidate' : 'Add candidate'}
      width="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button onClick={save} disabled={saving || !draft.name.trim() || !draft.role.trim() || !draft.interviewDate}>
            {candidate ? 'Save candidate' : 'Add candidate'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Candidate name" className="col-span-2">
          <Input autoFocus required value={draft.name} onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))} />
        </Field>
        <Field label="Role" className="col-span-2">
          <Input required value={draft.role} onChange={(e) => setDraft((p) => ({ ...p, role: e.target.value }))} />
        </Field>
        <Field label="Recruiter" className="col-span-2">
          <Select
            value={draft.recruiterId}
            placeholder="Select recruiter"
            options={USERS.filter((user) => user.role === 'recruiter' || user.role === 'senior_recruiter' || user.role === 'recruitment_manager').map((user) => ({ value: user.id, label: user.name }))}
            onChange={(e) => setDraft((p) => ({ ...p, recruiterId: e.target.value }))}
          />
        </Field>
        <Field label="CV" className="col-span-2">
          <div
            className="rounded-lg border border-dashed border-line p-3"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => { event.preventDefault(); chooseFile(event.dataTransfer.files[0]) }}
          >
            <input ref={fileInput} className="hidden" type="file" accept=".pdf,.doc,.docx" onChange={(event) => chooseFile(event.target.files?.[0])} />
            <Button size="sm" variant="secondary" onClick={() => fileInput.current?.click()}>
              {candidate?.cvFileId && !selectedFile && !removeCv ? 'Replace' : 'Choose file'}
            </Button>
            {selectedFile ? (
              <div className="mt-2 flex items-center justify-between gap-2 text-sm">
                <span>{selectedFile.name} ({Math.max(0.1, selectedFile.size / 1024 / 1024).toFixed(1)} MB)</span>
                <Button size="sm" variant="ghost" onClick={() => setSelectedFile(undefined)}>Remove</Button>
              </div>
            ) : !removeCv && draft.cvFileName ? (
              <div className="mt-2 flex items-center justify-between gap-2 text-sm">
                <span>{draft.cvFileName}{draft.cvFileSize ? ` (${(draft.cvFileSize / 1024 / 1024).toFixed(1)} MB)` : ''}</span>
                <Button size="sm" variant="ghost" onClick={() => setRemoveCv(true)}>Remove</Button>
              </div>
            ) : (
              <p className="mt-2 text-xs text-ink-500">PDF, DOC or DOCX, maximum 5 MB.</p>
            )}
            {fileError && <p className="mt-2 text-sm text-tone-red">{fileError}</p>}
          </div>
        </Field>
        <Field label="Stage">
          <Select value={draft.stage} options={CANDIDATE_STAGES} onChange={(e) => setDraft((p) => ({ ...p, stage: e.target.value as Candidate['stage'] }))} />
        </Field>
        <Field label="Interview date">
          <Input type="date" required value={draft.interviewDate} onChange={(e) => setDraft((p) => ({ ...p, interviewDate: e.target.value }))} />
        </Field>
        <Can permission="recruitment.salary.view">
          <Field label="Current CTC (LPA)">
            <Input type="number" value={draft.currentCtc} onChange={(e) => setDraft((p) => ({ ...p, currentCtc: e.target.value }))} />
          </Field>
        </Can>
        <Can permission="recruitment.salary.view">
          <Field label="Expected CTC (LPA)">
            <Input type="number" value={draft.expectedCtc} onChange={(e) => setDraft((p) => ({ ...p, expectedCtc: e.target.value }))} />
          </Field>
        </Can>
      </div>
    </Modal>
  )
}

const changedFields = (before: CandidateSnapshot, after: CandidateSnapshot) =>
  (Object.keys(FIELD_LABELS) as (keyof CandidateSnapshot)[]
    ).filter((field) => before[field] !== after[field])

function createCandidateVersion(candidate: Candidate, before: CandidateSnapshot | undefined, changedById: string) {
  const snapshot = snapshotCandidate(candidate)
  const fields = before ? changedFields(before, snapshot) : []
  const cvReplaced = !!before && (before.cvFileName !== snapshot.cvFileName || before.cvFileId !== snapshot.cvFileId)
  const versions = useCandidateVersions.getState().items.filter((version) => version.candidateId === candidate.id)
  useCandidateVersions.getState().add({
    candidateId: candidate.id,
    versionNumber: versions.reduce((max, version) => Math.max(max, version.versionNumber), 0) + 1,
    changedAt: todayStr(),
    changedById,
    changeType: before ? (cvReplaced ? 'cv_replaced' : 'edited') : 'created',
    changedFields: fields,
    cvFileName: snapshot.cvFileName,
    snapshot,
  })
}

function HistoryModal({
  candidate,
  open,
  onClose,
}: {
  candidate: Candidate
  open: boolean
  onClose: () => void
}) {
  const versions = useCandidateVersions((state) => state.items)
  const [selected, setSelected] = useState<CandidateVersion>()
  const canSeeSalary = useCan('recruitment.salary.view')
  const history = versions
    .filter((version) => version.candidateId === candidate.id)
    .sort((a, b) => b.versionNumber - a.versionNumber)

  useEffect(() => {
    if (open) setSelected(undefined)
  }, [open, candidate.id])

  const current = snapshotCandidate(candidate)

  return (
    <Modal open={open} onClose={onClose} title={`Version history · ${candidate.name}`} width="max-w-3xl">
      {!selected ? (
        <div className="space-y-2">
          {history.map((version) => {
            const visibleFields = version.changedFields.filter((field) =>
              canSeeSalary || (field !== 'currentCtc' && field !== 'expectedCtc'),
            )
            return (
              <div key={version.id} className="flex items-center justify-between gap-3 rounded-lg border border-line p-3">
                <div className="min-w-0">
                  <div className="font-medium text-ink-900">Version {version.versionNumber}</div>
                  <div className="text-xs text-ink-500">
                    {formatDate(version.changedAt)} · {userById(version.changedById)?.name ?? version.changedById}
                  </div>
                  <div className="mt-1 text-sm text-ink-700">
                    {version.changeType === 'created'
                      ? 'Created'
                      : visibleFields.length
                        ? visibleFields.map((field) => FIELD_LABELS[field as keyof CandidateSnapshot] ?? field).join(', ')
                        : version.changeType === 'cv_replaced'
                          ? 'CV replaced'
                          : 'No visible changes'}
                  </div>
                </div>
                <Button size="sm" variant="secondary" onClick={() => setSelected(version)}>View</Button>
              </div>
            )
          })}
          {history.length === 0 && <p className="text-sm text-ink-500">No version history.</p>}
        </div>
      ) : (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <div className="font-semibold text-ink-900">Version {selected.versionNumber}</div>
              <div className="text-xs text-ink-500">
                {formatDate(selected.changedAt)} · {userById(selected.changedById)?.name ?? selected.changedById}
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setSelected(undefined)}>Back to history</Button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {(Object.keys(FIELD_LABELS) as (keyof CandidateSnapshot)[]).map((field) => {
              if (field === 'currentCtc' || field === 'expectedCtc') {
                return (
                  <Can key={field} permission="recruitment.salary.view">
                    <SnapshotField
                      label={FIELD_LABELS[field]}
                      value={fieldValue(field, selected.snapshot[field])}
                      differs={selected.snapshot[field] !== current[field]}
                    />
                  </Can>
                )
              }
              return (
                <SnapshotField
                  key={field}
                  label={FIELD_LABELS[field]}
                  value={fieldValue(field, selected.snapshot[field])}
                  differs={selected.snapshot[field] !== current[field]}
                />
              )
            })}
          </div>
        </div>
      )}
    </Modal>
  )
}

function SnapshotField({ label, value, differs }: { label: string; value: string; differs: boolean }) {
  return (
    <div className={cn('rounded-lg border p-3', differs ? 'border-tone-red bg-tone-red/10' : 'border-line')}>
      <div className="text-xs text-ink-500">{label}</div>
      <div className="mt-1 text-sm font-medium text-ink-900">{value}</div>
    </div>
  )
}

export function Candidates() {
  const items = useCandidates((state) => state.items)
  const add = useCandidates((state) => state.add)
  const update = useCandidates((state) => state.update)
  const me = useCurrentUser()
  const [q, setQ] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Candidate>()
  const [historyCandidate, setHistoryCandidate] = useState<Candidate>()
  const remove = useCandidates((state) => state.remove)
  const [deleting, setDeleting] = useState<Candidate>()
  const [notice, setNotice] = useState('')
  const submissions = useSubmissions((state) => state.items)
  const interviews = useInterviews((state) => state.items)
  const offers = useOffers((state) => state.items)

  const visible =
    me.role === 'recruiter' ? items.filter((candidate) => candidate.recruiterId === me.id) : items

  const openCv = async (candidate: Candidate) => {
    if (!candidate.cvFileId) return
    const blob = await getCandidateCv(candidate.cvFileId)
    if (!blob) {
      setNotice('CV file was not found in browser storage.')
      return
    }
    const url = URL.createObjectURL(blob)
    const tab = window.open(url, '_blank', 'noopener,noreferrer')
    if (!tab) window.location.href = url
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  const downloadCv = async (candidate: Candidate) => {
    if (!candidate.cvFileId) return
    const blob = await getCandidateCv(candidate.cvFileId)
    if (!blob) {
      setNotice('CV file was not found in browser storage.')
      return
    }
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = candidate.cvFileName || 'CV'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
  }

  const draftToCandidate = (draft: CandidateDraft) => ({
    name: draft.name,
    role: draft.role,
    recruiterId: draft.recruiterId,
    stage: draft.stage,
    interviewDate: draft.interviewDate,
    cvFileName: draft.cvFileName,
    cvFileSize: draft.cvFileSize,
    cvFileType: draft.cvFileType,
    cvUploadedAt: draft.cvUploadedAt,
    cvFileId: draft.cvFileId,
    currentCtc: Number(draft.currentCtc || 0),
    expectedCtc: Number(draft.expectedCtc || 0),
  })

  const saveEdit = async (draft: CandidateDraft, file?: File, removeCv?: boolean) => {
    if (!editing) return
    const before = snapshotCandidate(editing)
    let patch = draftToCandidate(draft)
    if (file) {
      const oldId = editing.cvFileId
      const id = uid()
      await storeCandidateCv(id, file)
      if (oldId && oldId !== id) await deleteCandidateCv(oldId)
      patch = {
        ...patch,
        cvFileName: file.name,
        cvFileSize: file.size,
        cvFileType: file.type,
        cvUploadedAt: new Date().toISOString(),
        cvFileId: id,
      }
    } else if (removeCv) {
      if (editing.cvFileId) await deleteCandidateCv(editing.cvFileId)
      patch = { ...patch, cvFileName: '', cvFileSize: undefined, cvFileType: undefined, cvUploadedAt: undefined, cvFileId: undefined }
    }
    const normalizedPatch = { ...patch, recruiterId: patch.recruiterId || editing.recruiterId }
    update(editing.id, normalizedPatch)
    createCandidateVersion({ ...editing, ...normalizedPatch }, before, me.id)
    setNotice('Candidate updated successfully.')
  }

  const saveStage = (candidate: Candidate, stage: Candidate['stage']) => {
    const before = snapshotCandidate(candidate)
    update(candidate.id, { stage })
    createCandidateVersion({ ...candidate, stage }, before, me.id)
  }

  return (
    <>
      {notice && <p className="mb-3 text-sm text-tone-green" role="status">{notice}</p>}
      <BoardToolbar search={q} onSearch={setQ} newLabel="Add candidate" onNew={() => { setEditing(undefined); setFormOpen(true) }} />
      <Board
        rows={searchRows(visible, q, (candidate) => `${candidate.name} ${candidate.role} ${candidate.cvFileName ?? ''}`)}
        titleHeader="Candidate"
        title={(candidate) => (
          <div className="flex items-center justify-between gap-2">
            <span>{candidate.name}</span>
            {canManageRecruitmentRecord(me, candidate.recruiterId) && (
              <span className="flex gap-1">
                <Button size="sm" variant="secondary" onClick={(event) => { event.stopPropagation(); setEditing(candidate); setFormOpen(true) }}>Edit</Button>
                <Button size="sm" variant="danger" onClick={(event) => { event.stopPropagation(); setDeleting(candidate) }}>Delete</Button>
              </span>
            )}
          </div>
        )}
        columns={[
          { key: 'role', header: 'Role', value: (candidate) => candidate.role },
          {
            key: 'cv',
            header: 'CV',
            type: 'custom',
            width: 220,
            render: (candidate) => (
              <div className="flex items-center justify-center gap-1">
                <span className="max-w-24 truncate">{candidate.cvFileName || '—'}</span>
                {candidate.cvFileId && (
                  <Can permission="recruitment.candidate_document.view">
                    <Button size="sm" variant="secondary" onClick={(event) => { event.stopPropagation(); void openCv(candidate) }}>View CV</Button>
                    <Button size="sm" variant="secondary" onClick={(event) => { event.stopPropagation(); void downloadCv(candidate) }}>Download CV</Button>
                  </Can>
                )}
              </div>
            ),
          },
          {
            key: 'stage',
            header: 'Stage',
            type: 'status',
            options: CANDIDATE_STAGES,
            value: (candidate) => candidate.stage,
            onChange: (candidate, stage) => saveStage(candidate, stage as Candidate['stage']),
          },
          { key: 'interview-date', header: 'Interview date', type: 'date', value: (candidate) => candidate.interviewDate },
          {
            key: 'history',
            header: 'History',
            type: 'custom',
            render: (candidate) => (
              <Button size="sm" variant="secondary" onClick={(event) => { event.stopPropagation(); setHistoryCandidate(candidate) }}>History</Button>
            ),
          },
        ]}
      />
      <CandidateForm
        open={formOpen}
        candidate={editing}
        onClose={() => { setFormOpen(false); setEditing(undefined) }}
        onSave={async (draft, file, removeCv) => {
          const patch = draftToCandidate(draft)
          if (editing) {
            await saveEdit(draft, file, removeCv)
          } else {
            let createdPatch = patch
            if (file) {
              const id = uid()
              await storeCandidateCv(id, file)
              createdPatch = {
                ...patch,
                cvFileName: file.name,
                cvFileSize: file.size,
                cvFileType: file.type,
                cvUploadedAt: new Date().toISOString(),
                cvFileId: id,
              }
            } else if (removeCv) {
              createdPatch = { ...patch, cvFileName: '', cvFileSize: undefined, cvFileType: undefined, cvUploadedAt: undefined, cvFileId: undefined }
            }
            const candidate = add({ ...createdPatch, recruiterId: createdPatch.recruiterId || me.id })
            createCandidateVersion(candidate, undefined, me.id)
            setNotice('Candidate added successfully.')
          }
        }}
      />
      {historyCandidate && (
        <HistoryModal
          candidate={historyCandidate}
          open={!!historyCandidate}
          onClose={() => setHistoryCandidate(undefined)}
        />
      )}
      {deleting && (
        <ConfirmDeleteModal
          open
          entity="candidate"
          name={deleting.name}
          links={(() => {
            const subs = submissions.filter((item) => item.candidateId === deleting.id)
            const linkedInterviews = interviews.filter((item) => subs.some((sub) => sub.id === item.submissionId))
            const linkedOffers = offers.filter((item) => item.candidateId === deleting.id)
            const links: string[] = []
            if (subs.length) links.push(`${subs.length} submission(s)`)
            if (linkedInterviews.length) links.push(`${linkedInterviews.length} interview(s)`)
            if (linkedOffers.length) links.push(`${linkedOffers.length} offer(s)`)
            return links
          })()}
          onCancel={() => setDeleting(undefined)}
          onConfirm={async () => {
            if (deleting.cvFileId) await deleteCandidateCv(deleting.cvFileId)
            remove(deleting.id)
            useCandidateVersions.getState().items.filter((version) => version.candidateId === deleting.id).forEach((version) => useCandidateVersions.getState().remove(version.id))
            setDeleting(undefined)
            setNotice('Candidate deleted successfully.')
          }}
        />
      )}
    </>
  )
}
