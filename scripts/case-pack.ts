import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { validateCase } from './validateCase.ts'

const caseId = process.argv[2] ?? 'perfect-neighbor'
const caseDir = path.join(process.cwd(), 'cases', caseId)
const outputDir = path.join(process.cwd(), 'public', 'cases', caseId)
const result = await validateCase(caseDir)

if (result.issues.length > 0) {
  console.error(`✗ ${caseId}: cannot pack an invalid case (${result.issues.length} issue(s))`)
  for (const issue of result.issues) {
    console.error(`  - ${issue}`)
  }
  process.exit(1)
}

await rm(outputDir, { recursive: true, force: true })
await mkdir(outputDir, { recursive: true })

for (const entry of [
  'case.json',
  'documents',
  'emails',
  'web',
  'characters',
  'media',
  'audio',
  'gates',
  'story',
  'solution',
  'investigation',
]) {
  try {
    await cp(path.join(caseDir, entry), path.join(outputDir, entry), { recursive: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error
    }
  }
}

await writeFile(path.join(outputDir, 'index.json'), `${JSON.stringify(result.index, null, 2)}\n`)

console.log(
  `✓ ${caseId}: packed to public/cases/${caseId} ` +
    `(${result.documents.length} documents, ${result.emails.length} threads, ` +
    `${result.pages.length} pages, ${result.characters.length} characters)`,
)
