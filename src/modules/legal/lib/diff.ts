export interface DiffLine {
  kind: 'same' | 'added' | 'removed'
  text: string
}

export function diffLines(before: string, after: string): DiffLine[] {
  const oldLines = before.split(/\r?\n/)
  const newLines = after.split(/\r?\n/)
  const result: DiffLine[] = []

  for (let index = 0; index < Math.max(oldLines.length, newLines.length); index += 1) {
    const oldLine = oldLines[index]
    const newLine = newLines[index]
    if (oldLine === newLine) {
      if (oldLine !== undefined) result.push({ kind: 'same', text: oldLine })
      continue
    }
    if (oldLine !== undefined) result.push({ kind: 'removed', text: oldLine })
    if (newLine !== undefined) result.push({ kind: 'added', text: newLine })
  }
  return result
}
