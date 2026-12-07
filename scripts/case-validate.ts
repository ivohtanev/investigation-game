import path from 'node:path'
import { validateCase } from './validateCase.ts'

const caseId = process.argv[2] ?? 'perfect-neighbor'
const caseDir = path.join(process.cwd(), 'cases', caseId)
const result = await validateCase(caseDir)

if (result.issues.length > 0) {
  console.error(`✗ ${caseId}: ${result.issues.length} issue(s)`)
  for (const issue of result.issues) {
    console.error(`  - ${issue}`)
  }
  process.exitCode = 1
} else {
  console.log(
    `✓ ${caseId}: ${result.documents.length} documents, ${result.emails.length} threads, ` +
      `${result.pages.length} pages, ${result.characters.length} characters, ` +
      `${result.audio.length} audio, ${result.gates.length} gates, ` +
      `${result.evidence.length} evidence, ${result.solution ? 1 : 0} solutions, ` +
      `${result.story?.scenes.length ?? 0} scenes, ${result.story?.triggers.length ?? 0} triggers`,
  )
}
