import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui'

type FileUploadProps = {
  label: string
  existingName?: string
  existingSize?: number
  existingFileId?: string
  resetKey?: string
  onChange: (file?: File, removeExisting?: boolean) => void
}

const formatSize = (size: number) => `${Math.max(0.1, size / 1024 / 1024).toFixed(1)} MB`

export function FileUpload({
  label,
  existingName,
  existingSize,
  existingFileId,
  resetKey,
  onChange,
}: FileUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File>()
  const [removed, setRemoved] = useState(false)
  const [error, setError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setSelectedFile(undefined)
    setRemoved(false)
    setError('')
  }, [resetKey, existingName, existingSize, existingFileId])

  const chooseFile = (file?: File) => {
    if (!file) return
    const lowerName = file.name.toLowerCase()
    if (!['.pdf', '.doc', '.docx'].some((extension) => lowerName.endsWith(extension))) {
      setError(`Choose a PDF, DOC or DOCX file for ${label}.`)
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(`${label} must be 5 MB or smaller.`)
      return
    }
    setError('')
    setSelectedFile(file)
    setRemoved(false)
    onChange(file, false)
  }

  const remove = () => {
    if (selectedFile) {
      setSelectedFile(undefined)
      onChange(undefined, false)
      return
    }
    setRemoved(true)
    onChange(undefined, true)
  }

  const showExisting = !!existingName && !removed && !selectedFile
  const hasFile = !!selectedFile || showExisting

  return (
    <div
      className="rounded-lg border border-dashed border-line p-3"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => { event.preventDefault(); chooseFile(event.dataTransfer.files[0]) }}
    >
      <input
        ref={fileInput}
        className="hidden"
        type="file"
        accept=".pdf,.doc,.docx"
        onChange={(event) => chooseFile(event.target.files?.[0])}
      />
      {!hasFile ? (
        <Button size="sm" variant="secondary" onClick={() => fileInput.current?.click()}>
          Choose file
        </Button>
      ) : (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>
            {selectedFile?.name ?? existingName}
            {' '}
            ({formatSize(selectedFile?.size ?? existingSize ?? 0)})
          </span>
          <span className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => fileInput.current?.click()}>Replace</Button>
            <Button size="sm" variant="ghost" onClick={remove}>Remove</Button>
          </span>
        </div>
      )}
      {!hasFile && <p className="mt-2 text-xs text-ink-500">PDF, DOC or DOCX, maximum 5 MB.</p>}
      {error && <p className="mt-2 text-sm text-tone-red">{error}</p>}
    </div>
  )
}
