import { migrateSave } from './migrations'
import { getSaveStorage } from './storage'
import type { SaveGame, SaveSummary } from './types'
import { toSaveSummary } from './types'

/** High-level save access. All records pass through the migration chain. */

export async function loadSave(caseId: string): Promise<SaveGame | undefined> {
  const raw = await getSaveStorage().get(caseId)
  return raw === undefined ? undefined : migrateSave(raw)
}

export async function saveGame(save: SaveGame): Promise<void> {
  await getSaveStorage().put(save)
}

export async function deleteSave(caseId: string): Promise<void> {
  await getSaveStorage().delete(caseId)
}

export async function listSavedGames(): Promise<SaveSummary[]> {
  const records = await getSaveStorage().getAll()
  return records
    .map((record) => toSaveSummary(migrateSave(record)))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
}

export async function latestSave(): Promise<SaveSummary | undefined> {
  return (await listSavedGames())[0]
}
