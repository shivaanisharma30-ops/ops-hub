import { useState } from 'react'
import { MessageSquare, Reply, CheckCircle2 } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Textarea } from '@/components/ui'
import { useCan, useCurrentUser } from '@/core/auth/authStore'
import { USERS } from '@/core/auth/users'
import { useContractComments, type ContractComment } from '@/modules/legal/data'

export function ContractComments({ contractId }: { contractId: string }) {
  const allComments = useContractComments(useShallow((state) =>
    state.items
      .filter((comment) => comment.contractId === contractId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  ))
  const currentUser = useCurrentUser()
  const canViewInternal = useCan('legal.edit')
  const [composer, setComposer] = useState<ContractComment | 'new' | null>(null)
  const comments = allComments.filter((comment) => canViewInternal || !comment.internalOnly)
  const roots = comments.filter((comment) => !comment.parentId)

  const canResolve = (comment: ContractComment) =>
    !comment.resolved && (canViewInternal || comment.authorId === currentUser.id)

  return (
    <>
      <Card
        title={
          <span className="flex items-center gap-2">
            <MessageSquare size={17} />
            Comments
          </span>
        }
        action={
          <Button size="sm" variant="secondary" onClick={() => setComposer('new')}>
            Add comment
          </Button>
        }
      >
        {roots.length === 0 ? (
          <EmptyState title="No comments yet" description="Start a conversation about this contract." />
        ) : (
          <div className="space-y-4">
            {roots.map((comment) => {
              const replies = comments.filter((reply) => reply.parentId === comment.id)
              return (
                <article key={comment.id} className="rounded-lg border border-line p-3">
                  <CommentItem
                    comment={comment}
                    canResolve={canResolve(comment)}
                  />
                  {replies.length > 0 && (
                    <div className="ml-4 mt-3 space-y-3 border-l-2 border-line pl-3 sm:ml-6">
                      {replies.map((reply) => (
                        <CommentItem
                          key={reply.id}
                          comment={reply}
                          canResolve={canResolve(reply)}
                        />
                      ))}
                    </div>
                  )}
                  {!comment.resolved && (
                    <div className="mt-3 flex justify-end">
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<Reply size={14} />}
                        onClick={() => setComposer(comment)}
                      >
                        Reply
                      </Button>
                      {canResolve(comment) && (
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<CheckCircle2 size={14} />}
                          onClick={() =>
                            useContractComments.getState().update(comment.id, { resolved: true })
                          }
                        >
                          Resolve thread
                        </Button>
                      )}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </Card>
      {composer !== null && (
        <CommentModal
          key={composer === 'new' ? 'new-comment' : `${composer.id}-reply`}
          contractId={contractId}
          parent={composer === 'new' ? undefined : composer}
          allowInternal={canViewInternal}
          onClose={() => setComposer(null)}
        />
      )}
    </>
  )
}

function CommentItem({
  comment,
  canResolve,
}: {
  comment: ContractComment
  canResolve: boolean
}) {
  const author = USERS.find((user) => user.id === comment.authorId)?.name ?? 'Unknown user'
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold text-ink-800">{author}</p>
        <span className="text-xs text-ink-400">
          {new Date(comment.createdAt).toLocaleString('en-GB')}
        </span>
        {comment.internalOnly && <Badge tone="purple">Legal only</Badge>}
        {comment.resolved && <Badge tone="green">Resolved</Badge>}
      </div>
      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink-700">{comment.body}</p>
      {comment.mentions.length > 0 && (
        <p className="mt-2 text-xs text-ink-500">
          Mentioned: {comment.mentions.map((id) => USERS.find((user) => user.id === id)?.name ?? id).join(', ')}
        </p>
      )}
      {canResolve && !comment.resolved && (
        <Button
          size="sm"
          variant="ghost"
          className="mt-2"
          onClick={() => useContractComments.getState().update(comment.id, { resolved: true })}
        >
          Resolve
        </Button>
      )}
    </div>
  )
}

function CommentModal({
  contractId,
  parent,
  allowInternal,
  onClose,
}: {
  contractId: string
  parent?: ContractComment
  allowInternal: boolean
  onClose: () => void
}) {
  const currentUser = useCurrentUser()
  const [body, setBody] = useState('')
  const [mentions, setMentions] = useState<string[]>([])
  const [internalOnly, setInternalOnly] = useState(false)
  const [error, setError] = useState('')
  const save = () => {
    if (!body.trim()) {
      setError('Write a comment before posting.')
      return
    }
    if (internalOnly && !allowInternal) {
      setError('Only Legal can create internal comments.')
      return
    }
    useContractComments.getState().add({
      contractId,
      parentId: parent?.id,
      authorId: currentUser.id,
      body: body.trim(),
      mentions,
      internalOnly,
      resolved: false,
    })
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={parent ? 'Reply to comment' : 'Add contract comment'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Post comment</Button>
        </>
      }
    >
      <div className="space-y-4">
        {parent && (
          <div className="rounded-md bg-canvas p-3">
            <p className="text-xs font-medium text-ink-500">
              Replying to {USERS.find((user) => user.id === parent.authorId)?.name ?? 'Unknown user'}
            </p>
            <p className="mt-1 line-clamp-3 text-sm text-ink-700">{parent.body}</p>
          </div>
        )}
        <Field label="Comment">
          <Textarea
            autoFocus
            rows={5}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Add context or an update. Select people below to mention them."
          />
        </Field>
        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-ink-700">Mention people</legend>
          <div className="grid max-h-36 grid-cols-2 gap-2 overflow-auto rounded-md border border-line p-3 sm:grid-cols-3">
            {USERS.map((user) => (
              <label key={user.id} className="flex items-center gap-2 text-xs text-ink-600">
                <Input
                  type="checkbox"
                  className="size-4"
                  checked={mentions.includes(user.id)}
                  onChange={(event) =>
                    setMentions((current) =>
                      event.target.checked
                        ? [...current, user.id]
                        : current.filter((id) => id !== user.id),
                    )
                  }
                />
                {user.name}
              </label>
            ))}
          </div>
        </fieldset>
        {allowInternal && (
          <label className="flex items-center gap-2 text-sm text-ink-600">
            <Input
              type="checkbox"
              className="size-4"
              checked={internalOnly}
              onChange={(event) => setInternalOnly(event.target.checked)}
            />
            Internal to Legal
          </label>
        )}
        {error && <p role="alert" className="text-sm text-tone-red">{error}</p>}
      </div>
    </Modal>
  )
}
