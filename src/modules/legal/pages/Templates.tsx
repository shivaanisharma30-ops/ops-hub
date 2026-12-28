import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Badge, Board, BoardToolbar, Button, EmptyState, Field, Input, Modal, Select, Textarea, searchRows } from '@/components/ui'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import {
  useContractClauses,
  useContractRequests,
  useContractTemplates,
  useContractVersions,
  useContracts,
  useCounterparties,
  type Clause,
  type ContractRequest,
  type ContractTemplate,
  type ContractType,
  type TemplateQuestion,
} from '@/modules/legal/data'
import { nextContractNumber } from '@/modules/legal/lib/numbering'
import { fillTemplate } from '@/modules/legal/lib/templates'
import { syncContractReminders, syncRequestReminder } from '@/modules/legal/lib/reminders'

const CONTRACT_TYPES: { value: ContractType; label: string }[] = [
  { value: 'customer', label: 'Customer' },
  { value: 'vendor', label: 'Vendor' },
  { value: 'employment', label: 'Employment' },
  { value: 'nda', label: 'NDA' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'other', label: 'Other' },
  { value: 'msa', label: 'Master Services Agreement' },
  { value: 'sow', label: 'Statement of Work' },
  { value: 'dpa', label: 'Data Processing Addendum' },
  { value: 'consultant', label: 'Consultant Agreement' },
]

const CLAUSE_CATEGORIES: Clause['category'][] = [
  'confidentiality',
  'liability',
  'termination',
  'payment',
  'IP',
  'data protection',
  'governing law',
]

const QUESTION_TYPES: TemplateQuestion['type'][] = ['text', 'date', 'number', 'select']

export default function Templates() {
  const templates = useContractTemplates((state) => state.items)
  const clauses = useContractClauses((state) => state.items)
  const requests = useContractRequests((state) => state.items)
  const canEdit = useCan('legal.admin')
  const [searchParams, setSearchParams] = useSearchParams()
  const requestId = searchParams.get('requestId')
  const request = requests.find((item) => item.id === requestId)
  const requestUnavailable =
    !!requestId &&
    (!request || request.status === 'converted' || request.status === 'declined')
  const [templateSearch, setTemplateSearch] = useState('')
  const [clauseSearch, setClauseSearch] = useState('')
  const [editingTemplate, setEditingTemplate] = useState<ContractTemplate | 'new' | null>(null)
  const [editingClause, setEditingClause] = useState<Clause | 'new' | null>(null)
  const [showCreateFlow, setShowCreateFlow] = useState(
    () => searchParams.get('new') === '1' || !!searchParams.get('requestId'),
  )

  useEffect(() => {
    if (searchParams.get('new') === '1' || requestId) setShowCreateFlow(true)
  }, [requestId, searchParams])

  const visibleTemplates = searchRows(templates, templateSearch, (template) =>
    `${template.name} ${template.contractType} ${template.body}`.toLowerCase(),
  )
  const visibleClauses = searchRows(clauses, clauseSearch, (clause) =>
    `${clause.title} ${clause.category} ${clause.body}`.toLowerCase(),
  )
  const activeTemplates = useMemo(() => templates.filter((template) => template.active), [templates])

  const closeCreateFlow = () => {
    setShowCreateFlow(false)
    setSearchParams({}, { replace: true })
  }

  return (
    <>
      <BoardToolbar
        search={templateSearch}
        onSearch={setTemplateSearch}
        onNew={canEdit ? () => setEditingTemplate('new') : undefined}
        newLabel="New template"
      >
        <Button
          variant="secondary"
          disabled={!canEdit || activeTemplates.length === 0}
          onClick={() => setShowCreateFlow(true)}
        >
          New contract from template
        </Button>
      </BoardToolbar>
      {visibleTemplates.length === 0 ? (
        <EmptyState
          title={templates.length === 0 ? 'No templates yet' : 'No matching templates'}
          description="Create a reusable starting point for common contract types."
          action={canEdit && templates.length === 0 ? <Button onClick={() => setEditingTemplate('new')}>Create a template</Button> : undefined}
        />
      ) : <Board
        rows={visibleTemplates}
        titleHeader="Template"
        title={(template) => (
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate">{template.name}</span>
            {template.sampleOnly && <Badge tone="red">Sample, needs legal review</Badge>}
          </div>
        )}
        onRowClick={canEdit ? setEditingTemplate : undefined}
        columns={[
          {
            key: 'type',
            header: 'Contract type',
            type: 'text',
            value: (template) =>
              CONTRACT_TYPES.find((type) => type.value === template.contractType)?.label ??
              template.contractType,
          },
          {
            key: 'questions',
            header: 'Questions',
            type: 'number',
            value: (template) => template.questions.length,
          },
          {
            key: 'status',
            header: 'Status',
            type: 'custom',
            render: (template) => (
              <Badge tone={template.active ? 'green' : 'gray'}>
                {template.active ? 'Active' : 'Inactive'}
              </Badge>
            ),
          },
        ]}
      />}

      <div className="mt-8">
        <BoardToolbar
          search={clauseSearch}
          onSearch={setClauseSearch}
          onNew={canEdit ? () => setEditingClause('new') : undefined}
          newLabel="New clause"
        />
        {visibleClauses.length === 0 ? (
          <EmptyState
            title={clauses.length === 0 ? 'No clauses yet' : 'No matching clauses'}
            description="Keep reviewed fallback and optional clauses here for contract drafting."
            action={canEdit && clauses.length === 0 ? <Button onClick={() => setEditingClause('new')}>Add a clause</Button> : undefined}
          />
        ) : <Board
          rows={visibleClauses}
          titleHeader="Clause"
          title={(clause) => clause.title}
          onRowClick={canEdit ? setEditingClause : undefined}
          columns={[
            { key: 'category', header: 'Category', type: 'text', value: (clause) => clause.category },
            {
              key: 'fallback',
              header: 'Fallback',
              type: 'custom',
              render: (clause) => (
                <Badge tone={clause.isFallback ? 'blue' : 'gray'}>
                  {clause.isFallback ? 'Approved fallback' : 'Optional'}
                </Badge>
              ),
            },
            {
              key: 'body',
              header: 'Clause text',
              type: 'custom',
              render: (clause) => (
                <span className="block max-w-72 truncate text-left text-xs text-ink-500">
                  {clause.body}
                </span>
              ),
            },
          ]}
        />}
      </div>

      {editingTemplate !== null && (
        <TemplateEditorModal
          key={editingTemplate === 'new' ? 'new-template' : editingTemplate.id}
          template={editingTemplate === 'new' ? undefined : editingTemplate}
          onClose={() => setEditingTemplate(null)}
        />
      )}
      {editingClause !== null && (
        <ClauseEditorModal
          key={editingClause === 'new' ? 'new-clause' : editingClause.id}
          clause={editingClause === 'new' ? undefined : editingClause}
          onClose={() => setEditingClause(null)}
        />
      )}
      {showCreateFlow && (
        <CreateFromTemplateModal
          templates={activeTemplates}
          request={request}
          requestMissing={requestUnavailable}
          onClose={closeCreateFlow}
        />
      )}
      {!!requestId && !request && (
        <p role="alert" className="mt-4 text-sm text-tone-red">
          The selected request could not be found. Choose an active request and try again.
        </p>
      )}
      {requestUnavailable && request && (
        <p role="alert" className="mt-4 text-sm text-tone-red">
          This request is already {request.status}; select an open request to create a contract.
        </p>
      )}
      {!canEdit && (
        <p className="mt-4 text-xs text-ink-500">
          Templates and clauses are visible to you, but only Legal administrators can change them.
        </p>
      )}
    </>
  )
}

function TemplateEditorModal({
  template,
  onClose,
}: {
  template?: ContractTemplate
  onClose: () => void
}) {
  const [name, setName] = useState(template?.name ?? '')
  const [contractType, setContractType] = useState<ContractType>(template?.contractType ?? 'msa')
  const [body, setBody] = useState(template?.body ?? '')
  const [questions, setQuestions] = useState<TemplateQuestion[]>(template?.questions ?? [])
  const [active, setActive] = useState(template?.active ?? true)
  const [error, setError] = useState('')

  const updateQuestion = (index: number, patch: Partial<TemplateQuestion>) => {
    setQuestions((current) =>
      current.map((question, currentIndex) =>
        currentIndex === index ? { ...question, ...patch } : question,
      ),
    )
  }

  const save = () => {
    const keys = questions.map((question) => question.key.trim())
    if (
      !name.trim() ||
      !body.trim() ||
      questions.some(
        (question) =>
          !question.label.trim() ||
          !/^[\w.-]+$/.test(question.key.trim()) ||
          (question.type === 'select' && !question.options?.length),
      ) ||
      new Set(keys).size !== keys.length
    ) {
      setError('Enter a template name and body. Questions need unique keys, labels, and options when using a select.')
      return
    }

    const draft = {
      name: name.trim(),
      contractType,
      body,
      questions: questions.map((question) => ({
        ...question,
        key: question.key.trim(),
        label: question.label.trim(),
      })),
      active,
    }
    if (template) useContractTemplates.getState().update(template.id, draft)
    else useContractTemplates.getState().add({ ...draft, sampleOnly: false })
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={template ? 'Edit template' : 'New contract template'}
      width="max-w-4xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Save template</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Template name">
            <Input value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Contract type">
            <Select
              value={contractType}
              options={CONTRACT_TYPES}
              onChange={(event) => setContractType(event.target.value as ContractType)}
            />
          </Field>
          <Field label="Status">
            <Select
              value={active ? 'active' : 'inactive'}
              options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]}
              onChange={(event) => setActive(event.target.value === 'active')}
            />
          </Field>
        </div>
        <Field label="Template body" hint="Use {{question_key}} placeholders to fill the answers below.">
          <Textarea rows={10} value={body} onChange={(event) => setBody(event.target.value)} />
        </Field>
        <div className="flex items-center justify-between border-t border-line pt-4">
          <div>
            <p className="text-sm font-semibold text-ink-800">Questions</p>
            <p className="mt-1 text-xs text-ink-500">Each question key can be inserted as a body placeholder.</p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setQuestions((current) => {
              let suffix = 1
              while (current.some((question) => question.key === `field_${suffix}`)) suffix += 1
              return [
                ...current,
                { key: `field_${suffix}`, label: '', type: 'text', required: true },
              ]
            })}
          >
            Add question
          </Button>
        </div>
        <div className="space-y-3">
          {questions.map((question, index) => (
            <div key={`${question.key}-${index}`} className="grid grid-cols-1 gap-3 rounded-lg border border-line p-3 sm:grid-cols-2">
              <Field label="Question label">
                <Input
                  value={question.label}
                  onChange={(event) => updateQuestion(index, { label: event.target.value })}
                />
              </Field>
              <Field label="Placeholder key">
                <Input
                  value={question.key}
                  onChange={(event) => updateQuestion(index, { key: event.target.value })}
                />
              </Field>
              <Field label="Answer type">
                <Select
                  value={question.type}
                  options={QUESTION_TYPES.map((type) => ({ value: type, label: type }))}
                  onChange={(event) =>
                    updateQuestion(index, {
                      type: event.target.value as TemplateQuestion['type'],
                      options: event.target.value === 'select' ? question.options ?? [] : undefined,
                    })
                  }
                />
              </Field>
              <Field label="Required">
                <Select
                  value={question.required ? 'yes' : 'no'}
                  options={[{ value: 'yes', label: 'Required' }, { value: 'no', label: 'Optional' }]}
                  onChange={(event) => updateQuestion(index, { required: event.target.value === 'yes' })}
                />
              </Field>
              {question.type === 'select' && (
                <Field label="Select options" className="sm:col-span-2" hint="Separate options with commas.">
                  <Input
                    value={question.options?.join(', ') ?? ''}
                    onChange={(event) =>
                      updateQuestion(index, {
                        options: event.target.value.split(',').map((option) => option.trim()).filter(Boolean),
                      })
                    }
                  />
                </Field>
              )}
              <div className="sm:col-span-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setQuestions((current) => current.filter((_, currentIndex) => currentIndex !== index))}
                >
                  Remove question
                </Button>
              </div>
            </div>
          ))}
          {questions.length === 0 && <p className="text-sm text-ink-500">No questions. This template body will be used as written.</p>}
        </div>
        {error && <p role="alert" className="text-sm text-tone-red">{error}</p>}
      </div>
    </Modal>
  )
}

function ClauseEditorModal({
  clause,
  onClose,
}: {
  clause?: Clause
  onClose: () => void
}) {
  const [title, setTitle] = useState(clause?.title ?? '')
  const [category, setCategory] = useState<Clause['category']>(clause?.category ?? 'confidentiality')
  const [body, setBody] = useState(clause?.body ?? '')
  const [notes, setNotes] = useState(clause?.notes ?? '')
  const [isFallback, setIsFallback] = useState(clause?.isFallback ?? false)
  const [error, setError] = useState('')

  const save = () => {
    if (!title.trim() || !body.trim()) {
      setError('Enter a clause title and text.')
      return
    }
    const draft = { title: title.trim(), category, body, notes: notes.trim() || undefined, isFallback }
    if (clause) useContractClauses.getState().update(clause.id, draft)
    else useContractClauses.getState().add(draft)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={clause ? 'Edit clause' : 'New clause'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Save clause</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Clause title">
          <Input value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <Field label="Category">
          <Select
            value={category}
            options={CLAUSE_CATEGORIES.map((value) => ({ value, label: value }))}
            onChange={(event) => setCategory(event.target.value as Clause['category'])}
          />
        </Field>
        <Field label="Clause text">
          <Textarea rows={7} value={body} onChange={(event) => setBody(event.target.value)} />
        </Field>
        <Field label="Notes">
          <Textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </Field>
        <Field label="Fallback clause">
          <Select
            value={isFallback ? 'yes' : 'no'}
            options={[{ value: 'yes', label: 'Approved fallback' }, { value: 'no', label: 'Optional' }]}
            onChange={(event) => setIsFallback(event.target.value === 'yes')}
          />
        </Field>
        {error && <p role="alert" className="text-sm text-tone-red">{error}</p>}
      </div>
    </Modal>
  )
}

function prefillQuestion(question: TemplateQuestion, request?: ContractRequest) {
  if (!request) return ''
  const key = question.key.toLowerCase()
  if (key.includes('counterparty') || key.includes('party') || key.includes('company') || key.includes('customer') || key.includes('supplier')) {
    return request.counterpartyName
  }
  if (key.includes('needed') || key.includes('date')) return request.neededBy
  if (key.includes('value')) return request.value?.toString() ?? ''
  if (key.includes('title')) return request.title
  if (key.includes('detail') || key.includes('purpose') || key.includes('service')) return request.details
  return ''
}

function CreateFromTemplateModal({
  templates,
  request,
  requestMissing,
  onClose,
}: {
  templates: ContractTemplate[]
  request?: ContractRequest
  requestMissing: boolean
  onClose: () => void
}) {
  const currentUser = useCurrentUser()
  const navigate = useNavigate()
  const matchingTemplate = templates.find(
    (template) => template.contractType === request?.contractType,
  )
  const [templateId, setTemplateId] = useState(matchingTemplate?.id ?? templates[0]?.id ?? '')
  const template = templates.find((item) => item.id === templateId)
  const [title, setTitle] = useState(request?.title ?? template?.name ?? '')
  const [counterpartyName, setCounterpartyName] = useState(request?.counterpartyName ?? '')
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [error, setError] = useState('')

  useEffect(() => {
    if (!template) return
    setAnswers(
      Object.fromEntries(
        template.questions.map((question) => [question.key, prefillQuestion(question, request)]),
      ),
    )
    setTitle(request?.title ?? template.name)
    setCounterpartyName(request?.counterpartyName ?? '')
    setError('')
  }, [request, template?.id])

  const preview = template ? fillTemplate(template.body, answers) : ''

  const createContract = () => {
    if (
      requestMissing ||
      !template ||
      !title.trim() ||
      !counterpartyName.trim() ||
      (request && (request.status === 'converted' || request.status === 'declined')) ||
      template.questions.some(
        (question) => question.required && !answers[question.key]?.trim(),
      )
    ) {
      setError('Choose an active template, enter the contract title and counterparty, and complete all required answers.')
      return
    }

    const existingCounterparty = useCounterparties
      .getState()
      .items.find((item) => item.name.trim().toLowerCase() === counterpartyName.trim().toLowerCase())
    const startDate = Object.entries(answers).find(([key]) =>
      key.toLowerCase().includes('start_date'),
    )?.[1]
    const contract = useContracts.getState().add({
      title: title.trim(),
      party: counterpartyName.trim(),
      contractType: template.contractType,
      ownerId: currentUser.id,
      status: 'draft',
      startDate: startDate || undefined,
      value: request?.value,
      currency: request?.currency,
      notes: request?.details,
      contractNumber: nextContractNumber(useContracts.getState().items),
      counterpartyId: existingCounterparty?.id,
      departmentId: request?.departmentId,
      templateId: template.id,
      body: preview,
    })
    useContractVersions.getState().add({
      contractId: contract.id,
      versionNo: 1,
      body: preview,
      changeSummary: `Created from template: ${template.name}`,
      authorId: currentUser.id,
    })
    syncContractReminders(contract)

    if (request) {
      const converted = { ...request, contractId: contract.id, status: 'converted' as const }
      useContractRequests.getState().update(request.id, {
        contractId: contract.id,
        status: 'converted',
      })
      syncRequestReminder(converted)
    }
    navigate(`/legal/contracts/${encodeURIComponent(contract.id)}`)
  }

  const renderQuestion = (question: TemplateQuestion) => {
    const value = answers[question.key] ?? ''
    const onChange = (nextValue: string) => setAnswers((current) => ({ ...current, [question.key]: nextValue }))
    const label = question.required ? `${question.label} *` : question.label
    if (question.type === 'select') {
      return (
        <Field key={question.key} label={label}>
          <Select
            value={value}
            placeholder="Choose an option"
            options={(question.options ?? []).map((option) => ({ value: option, label: option }))}
            onChange={(event) => onChange(event.target.value)}
          />
        </Field>
      )
    }
    return (
      <Field key={question.key} label={label}>
        <Input
          type={question.type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </Field>
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={request ? 'Convert request to contract' : 'Create contract from template'}
      width="max-w-4xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={createContract} disabled={requestMissing || !templates.length}>
            Create draft contract
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {requestMissing && (
          <p role="alert" className="text-sm text-tone-red">The requested contract request is unavailable.</p>
        )}
        <Field label="Template">
          <Select
            value={templateId}
            placeholder="Choose an active template"
            options={templates.map((item) => ({
              value: item.id,
              label: `${item.name} · ${item.contractType}${item.sampleOnly ? ' · Sample, needs legal review' : ''}`,
            }))}
            onChange={(event) => setTemplateId(event.target.value)}
          />
        </Field>
        {!templates.length && <p className="text-sm text-ink-500">Create and activate a template before starting a contract.</p>}
        {template && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Contract title">
                <Input value={title} onChange={(event) => setTitle(event.target.value)} />
              </Field>
              <Field label="Counterparty">
                <Input value={counterpartyName} onChange={(event) => setCounterpartyName(event.target.value)} />
              </Field>
            </div>
            {template.sampleOnly && (
              <p className="text-sm text-tone-red">
                This sample template requires Legal review before use.
              </p>
            )}
            {template.questions.length > 0 && (
              <div className="grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-2">
                {template.questions.map(renderQuestion)}
              </div>
            )}
            <Field label="Generated contract preview">
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md border border-line bg-canvas p-3 text-sm leading-6 text-ink-700">
                {preview}
              </pre>
            </Field>
          </>
        )}
        {error && <p role="alert" className="text-sm text-tone-red">{error}</p>}
      </div>
    </Modal>
  )
}
