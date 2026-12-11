import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { validateCase } from './validateCase.ts'

const casesRoot = path.join(process.cwd(), 'cases')

async function caseIds(): Promise<string[]> {
  const requested = process.argv[2]
  if (requested) {
    return [requested]
  }

  const entries = await readdir(casesRoot, { withFileTypes: true })
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

let failed = false

for (const caseId of await caseIds()) {
  const result = await validateCase(path.join(casesRoot, caseId))

  if (result.issues.length > 0) {
    failed = true
    console.error(`✗ ${caseId}: ${result.issues.length} issue(s)`)
    for (const issue of result.issues) {
      console.error(`  - ${issue}`)
    }
    continue
  }

  console.log(
    `✓ ${caseId}: ${result.documents.length} documents, ${result.emails.length} threads, ` +
      `${result.pages.length} pages, ${result.characters.length} characters, ` +
      `${result.audio.length} audio, ${result.gates.length} gates, ` +
      `${result.evidence.length} evidence, ${result.solution ? 1 : 0} solutions, ` +
      `${result.story?.scenes.length ?? 0} scenes, ${result.story?.triggers.length ?? 0} triggers`,
  )
}

if (failed) {
  process.exitCode = 1
}
