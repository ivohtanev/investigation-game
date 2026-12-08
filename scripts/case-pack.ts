import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { caseManifestSchema } from '../src/domain/content/schemas.ts'
import { validateCase } from './validateCase.ts'

const casesRoot = path.join(process.cwd(), 'cases')
const outputRoot = path.join(process.cwd(), 'public', 'cases')
const requested = process.argv[2]

const caseIds = requested
  ? [requested]
  : (await readdir(casesRoot, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()

if (!requested) {
  await rm(outputRoot, { recursive: true, force: true })
}

for (const caseId of caseIds) {
  const caseDir = path.join(casesRoot, caseId)
  const outputDir = path.join(outputRoot, caseId)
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
}

// The menu reads this local catalogue. It mirrors the future remote registry
// contract (ARCHITECTURE §12.2) with just the fields available offline.
const catalogEntries: {
  id: string
  title: string
  description: string
  version: string
  defaultLocale: string
}[] = []

for (const entry of await readdir(outputRoot, { withFileTypes: true })) {
  if (!entry.isDirectory()) {
    continue
  }

  try {
    const manifest = caseManifestSchema.parse(
      JSON.parse(await readFile(path.join(outputRoot, entry.name, 'case.json'), 'utf8')),
    )
    catalogEntries.push({
      id: manifest.id,
      title: manifest.title,
      description: manifest.description,
      version: manifest.version,
      defaultLocale: manifest.defaultLocale,
    })
  } catch (error) {
    console.warn(`! ${entry.name}: skipped from the catalogue (${(error as Error).message})`)
  }
}

catalogEntries.sort((left, right) => left.id.localeCompare(right.id))

await writeFile(
  path.join(outputRoot, 'index.json'),
  `${JSON.stringify({ catalogSchemaVersion: 1, cases: catalogEntries }, null, 2)}\n`,
)

console.log(`✓ catalogue: public/cases/index.json (${catalogEntries.length} case(s))`)
