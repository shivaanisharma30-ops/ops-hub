import { Button, Modal } from '@/components/ui'
import type { User } from '@/core/types'

export const canManageRecruitmentRecord = (me: User, ownerId?: string) => {
  if (me.role === 'recruitment_manager' || me.role === 'admin' || me.role === 'management') return true
  if (me.role === 'senior_recruiter') return ownerId === 'u-jagdish' || ownerId === 'u-soundarya' || ownerId === me.id
  if (me.role === 'recruiter') return ownerId === me.id
  return false
}

export function ConfirmDeleteModal({
  open,
  name,
  entity,
  links,
  onCancel,
  onConfirm,
}: {
  open: boolean
  name: string
  entity: string
  links?: string[]
  onCancel: () => void
  onConfirm: () => void
}) {
  const blocked = !!links?.length
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={blocked ? `Cannot delete ${entity}` : `Delete ${entity}`}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>{blocked ? 'Close' : 'Cancel'}</Button>
          {!blocked && <Button variant="danger" onClick={onConfirm}>Delete</Button>}
        </>
      }
    >
      {blocked ? (
        <p className="text-sm text-ink-700">
          {name} has linked records: {links.join(', ')}. Delete or reassign those first.
        </p>
      ) : (
        <p className="text-sm text-ink-700">Delete {entity} {name}? This cannot be undone.</p>
      )}
    </Modal>
  )
}
