import { useEffect, useState } from 'react'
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
import { cn, daysFromToday, formatDate, todayStr } from '@/core/utils'
import {
  CANDIDATE_STAGES,
  snapshotCandidate,
  useCandidates,
  useCandidateVersions,
  type Candidate,
  type CandidateSnapshot,
  type CandidateVersion,
} from '@/modules/recruitment/data'

type CandidateDraft = {
  name: string
  role: string
  stage: Candidate['stage']
  interviewDate: string
  cvFileName: string
  currentCtc: string
  expectedCtc: string
}

const draftFromCandidate = (candidate?: Candidate): CandidateDraft => ({
  name: candidate?.name ?? '',
  role: candidate?.role ?? '',
  stage: candidate?.stage ?? 'screening',
  interviewDate: candidate?.interviewDate ?? daysFromToday(7),
  cvFileName: candidate?.cvFileName ?? '',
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
  onSave: (draft: CandidateDraft) => void
}) {
  const [draft, setDraft] = useState<CandidateDraft>(draftFromCandidate(candidate))

  useEffect(() => {
    if (open) setDraft(draftFromCandidate(candidate))
  }, [open, candidate])

  const close = () => {
    setDraft(draftFromCandidate())
    onClose()
  }

  const save = () => {
    if (!draft.name.trim() || !draft.role.trim() || !draft.interviewDate) return
    onSave({ ...draft, name: draft.name.trim(), role: draft.role.trim(), cvFileName: draft.cvFileName.trim() })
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
          <Button onClick={save} disabled={!draft.name.trim() || !draft.role.trim() || !draft.interviewDate}>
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
        <Field label="CV file name" className="col-span-2">
          <Input value={draft.cvFileName} onChange={(e) => setDraft((p) => ({ ...p, cvFileName: e.target.value }))} placeholder="e.g. Maya Shah CV.pdf" />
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
  const cvReplaced = !!before && before.cvFileName !== snapshot.cvFileName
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

  const visible =
    me.role === 'recruiter' ? items.filter((candidate) => candidate.recruiterId === me.id) : items

  const draftToCandidate = (draft: CandidateDraft) => ({
    name: draft.name,
    role: draft.role,
    stage: draft.stage,
    interviewDate: draft.interviewDate,
    cvFileName: draft.cvFileName,
    currentCtc: Number(draft.currentCtc || 0),
    expectedCtc: Number(draft.expectedCtc || 0),
  })

  const saveEdit = (draft: CandidateDraft) => {
    if (!editing) return
    const before = snapshotCandidate(editing)
    const patch = draftToCandidate(draft)
    update(editing.id, patch)
    createCandidateVersion({ ...editing, ...patch }, before, me.id)
  }

  const saveStage = (candidate: Candidate, stage: Candidate['stage']) => {
    const before = snapshotCandidate(candidate)
    update(candidate.id, { stage })
    createCandidateVersion({ ...candidate, stage }, before, me.id)
  }

  return (
    <>
      <BoardToolbar search={q} onSearch={setQ} newLabel="Add candidate" onNew={() => { setEditing(undefined); setFormOpen(true) }} />
      <Board
        rows={searchRows(visible, q, (candidate) => `${candidate.name} ${candidate.role} ${candidate.cvFileName ?? ''}`)}
        titleHeader="Candidate"
        title={(candidate) => candidate.name}
        onRowClick={(candidate) => { setEditing(candidate); setFormOpen(true) }}
        columns={[
          { key: 'role', header: 'Role', value: (candidate) => candidate.role },
          { key: 'cv', header: 'CV', value: (candidate) => candidate.cvFileName || '—' },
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
        onSave={(draft) => {
          const patch = draftToCandidate(draft)
          if (editing) {
            saveEdit(draft)
          } else {
            const candidate = add({ ...patch, recruiterId: me.id })
            createCandidateVersion(candidate, undefined, me.id)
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
    </>
  )
}
