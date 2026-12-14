import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import {
  Badge,
  Board,
  BoardToolbar,
  Button,
  Field,
  Input,
  Modal,
  Select,
  Textarea,
  searchRows,
} from '@/components/ui'
import { useCurrentUser } from '@/core/auth/authStore'
import { USERS } from '@/core/auth/users'
import type { BoardGroup } from '@/components/board/Board'
import { useVaultItems, type VaultItem, type VaultItemType } from '@/modules/executive/data'

const VAULT_GROUPS: BoardGroup[] = [
  { id: 'document', label: 'Documents', tone: 'blue' },
  { id: 'contact', label: 'Contacts', tone: 'teal' },
  { id: 'note', label: 'Notes', tone: 'purple' },
]

const TYPE_OPTIONS: { value: VaultItemType; label: string }[] = [
  { value: 'document', label: 'Document' },
  { value: 'contact', label: 'Contact' },
  { value: 'note', label: 'Note' },
]

/** Executive Information Vault (restricted to users with 'executive.vault.view'). */
export function Vault() {
  const items = useVaultItems((s) => s.items)
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<VaultItem | 'new' | null>(null)

  const rows = searchRows(
    items,
    q,
    (v) => `${v.title} ${v.content} ${v.url ?? ''} ${v.tags.join(' ')}`,
  )

  return (
    <>
      <BoardToolbar
        search={q}
        onSearch={setQ}
        onNew={() => setEditing('new')}
        newLabel="Add item"
      />
      <Board
        rows={rows}
        groups={VAULT_GROUPS}
        groupOf={(v) => v.type}
        titleHeader="Item"
        title={(v) => v.title}
        onRowClick={setEditing}
        columns={[
          { key: 'content', header: 'Details', width: 260, value: (v) => v.content },
          {
            key: 'tags',
            header: 'Tags',
            type: 'custom',
            width: 190,
            render: (v) =>
              v.tags.length ? (
                <div className="flex flex-wrap justify-center gap-1">
                  {v.tags.map((tag) => (
                    <Badge key={tag} tone="gray">
                      {tag}
                    </Badge>
                  ))}
                </div>
              ) : (
                <span className="text-ink-400">—</span>
              ),
          },
          {
            key: 'url',
            header: 'Link',
            type: 'custom',
            width: 100,
            render: (v) =>
              v.url ? (
                <a
                  href={v.url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                >
                  Open <ExternalLink size={12} />
                </a>
              ) : (
                <span className="text-ink-400">—</span>
              ),
          },
          { key: 'owner', header: 'Owner', type: 'person', value: (v) => v.ownerId },
          {
            key: 'updated',
            header: 'Updated',
            type: 'date',
            noOverdue: true,
            value: (v) => v.updatedAt.slice(0, 10),
          },
        ]}
      />
      {editing && (
        <VaultForm
          editing={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

const users = USERS.map((u) => ({ value: u.id, label: u.name }))

function VaultForm({ editing, onClose }: { editing?: VaultItem; onClose: () => void }) {
  const me = useCurrentUser()
  const { add, update, remove } = useVaultItems.getState()
  const [title, setTitle] = useState(editing?.title ?? '')
  const [type, setType] = useState<VaultItemType>(editing?.type ?? 'document')
  const [content, setContent] = useState(editing?.content ?? '')
  const [url, setUrl] = useState(editing?.url ?? '')
  const [tagsText, setTagsText] = useState(editing?.tags.join(', ') ?? '')
  const [ownerId, setOwnerId] = useState(editing?.ownerId ?? me.id)

  const save = () => {
    if (!title.trim()) return
    const payload = {
      title: title.trim(),
      type,
      content: content.trim(),
      url: url.trim() || undefined,
      tags: tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      ownerId,
    }
    if (editing) update(editing.id, payload)
    else add(payload)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Edit vault item' : 'New vault item'}
      footer={
        <>
          {editing && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={() => {
                remove(editing.id)
                onClose()
              }}
            >
              Delete
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Save</Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Title" className="col-span-2">
          <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Type">
          <Select
            value={type}
            options={TYPE_OPTIONS}
            onChange={(e) => setType(e.target.value as VaultItemType)}
          />
        </Field>
        <Field label="Owner">
          <Select value={ownerId} options={users} onChange={(e) => setOwnerId(e.target.value)} />
        </Field>
        <Field label="Details / Contact info" className="col-span-2">
          <Textarea value={content} onChange={(e) => setContent(e.target.value)} />
        </Field>
        <Field label="URL (optional)" className="col-span-2">
          <Input
            type="url"
            placeholder="https://..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </Field>
        <Field label="Tags" hint="Comma-separated, e.g. legal, board, travel" className="col-span-2">
          <Input value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
