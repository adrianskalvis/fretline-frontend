import type { Snapshot } from '@shared/types'
import { parseSnapshot } from '@shared/merge'
import { applySnapshot, snapshot } from './db'

export function backupFileName(now = new Date()): string {
  return `fretline-backup-${now.toISOString().slice(0, 10)}.json`
}

/** Starts a download of the full local snapshot. */
export function downloadBackup(): void {
  const blob = new Blob([JSON.stringify(snapshot(), null, 1)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = backupFileName()
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export type ImportResult = { ok: true; records: number } | { ok: false; error: string }

/** Reads a backup file and merges it into local data (newest record wins). */
export async function importBackup(file: File): Promise<ImportResult> {
  if (file.size > 20 * 1024 * 1024) return { ok: false, error: 'The file is larger than 20 MB.' }
  let parsed: Snapshot | null = null
  try {
    parsed = parseSnapshot(JSON.parse(await file.text()))
  } catch {
    parsed = null
  }
  if (!parsed) return { ok: false, error: 'This is not a Fretline backup file.' }
  const records = Object.values(parsed.collections).reduce((n, c) => n + Object.keys(c).length, 0)
  applySnapshot(parsed)
  return { ok: true, records }
}
