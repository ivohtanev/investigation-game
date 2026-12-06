import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import {
  parseCharacterData,
  parseDocumentSource,
  parseEmailThreadSource,
  parseWebPageSource,
} from '../src/domain/content/parse.ts'
import {
  caseManifestSchema,
  type CaseManifest,
  type Character,
  type Document,
  type EmailThread,
  type WebPage,
} from '../src/domain/content/schemas.ts'
import {
  storyBundleSchema,
  type StoryBundle,
  type StoryEffect,
} from '../src/domain/content/storySchemas.ts'
import { FACT_TYPES } from '../src/domain/game/terminology.ts'

export type CaseIndex = {
  caseId: string
  contentSchemaVersion: 1
  documents: string[]
  emails: string[]
  pages: string[]
  characters: string[]
  story: boolean
}

export type CaseValidation = {
  caseDir: string
  caseId: string
  manifest?: CaseManifest
  documents: Document[]
  emails: EmailThread[]
  pages: WebPage[]
  characters: Character[]
  story?: StoryBundle
  index: CaseIndex
  issues: string[]
}

const DOCUMENT_FOLDERS = [
  { dir: 'documents', extension: '.md' },
  { dir: 'emails', extension: '.md' },
  { dir: 'web', extension: '.md' },
  { dir: 'characters', extension: '.json' },
] as const

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

async function readJson(file: string): Promise<unknown> {
  return JSON.parse(await readFile(file, 'utf8')) as unknown
}

async function listIds(caseDir: string, dir: string, extension: string): Promise<string[]> {
  const entries = await readdir(path.join(caseDir, dir), { withFileTypes: true }).catch(
    (error: unknown) => {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return []
      }
      throw error
    },
  )

  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(extension))
    .map((entry) => entry.name.slice(0, -extension.length))
    .sort()
}

async function checkFigureAssets(
  caseDir: string,
  sourceFile: string,
  body: string,
  issues: string[],
): Promise<void> {
  const figurePattern = /:::figure\{([^}]*)\}/g
  const srcPattern = /src="([^"]+)"/g

  for (const figure of body.matchAll(figurePattern)) {
    const attributes = figure[1] ?? ''
    for (const src of attributes.matchAll(srcPattern)) {
      const assetPath = src[1]
      if (!assetPath) {
        continue
      }
      await stat(path.join(caseDir, assetPath)).catch(() => {
        issues.push(`${sourceFile}: missing figure asset "${assetPath}"`)
      })
    }
  }
}

export async function validateCase(caseDir: string): Promise<CaseValidation> {
  const caseId = path.basename(caseDir)
  const issues: string[] = []
  const manifestFile = path.join(caseDir, 'case.json')

  let manifest: CaseManifest | undefined
  try {
    manifest = caseManifestSchema.parse(await readJson(manifestFile))
    if (manifest.id !== caseId) {
      issues.push(`case.json: id "${manifest.id}" does not match folder name "${caseId}"`)
    }
  } catch (error) {
    issues.push(`case.json: ${errorMessage(error)}`)
  }

  const [documentIds, emailIds, pageIds, characterIds] = await Promise.all(
    DOCUMENT_FOLDERS.map((folder) => listIds(caseDir, folder.dir, folder.extension)),
  )

  const documents: Document[] = []
  const emails: EmailThread[] = []
  const pages: WebPage[] = []
  const characters: Character[] = []

  for (const id of documentIds ?? []) {
    const file = `documents/${id}.md`
    try {
      documents.push(parseDocumentSource(id, await readFile(path.join(caseDir, file), 'utf8')))
    } catch (error) {
      issues.push(`${file}: ${errorMessage(error)}`)
    }
  }

  for (const id of emailIds ?? []) {
    const file = `emails/${id}.md`
    try {
      emails.push(parseEmailThreadSource(id, await readFile(path.join(caseDir, file), 'utf8')))
    } catch (error) {
      issues.push(`${file}: ${errorMessage(error)}`)
    }
  }

  for (const id of pageIds ?? []) {
    const file = `web/${id}.md`
    try {
      pages.push(parseWebPageSource(id, await readFile(path.join(caseDir, file), 'utf8')))
    } catch (error) {
      issues.push(`${file}: ${errorMessage(error)}`)
    }
  }

  for (const id of characterIds ?? []) {
    const file = `characters/${id}.json`
    try {
      characters.push(parseCharacterData(id, await readJson(path.join(caseDir, file))))
    } catch (error) {
      issues.push(`${file}: ${errorMessage(error)}`)
    }
  }

  let story: StoryBundle | undefined
  const storyFile = 'story/story.json'
  try {
    story = storyBundleSchema.parse(await readJson(path.join(caseDir, storyFile)))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      issues.push(`${storyFile}: ${errorMessage(error)}`)
    }
  }

  const seen = new Map<string, string>()
  const register = (id: string, kind: string) => {
    const previous = seen.get(id)
    if (previous) {
      issues.push(`Duplicate id "${id}" in ${kind} and ${previous}`)
      return
    }
    seen.set(id, kind)
  }

  documents.forEach((document) => register(document.id, `document ${document.id}`))
  emails.forEach((thread) => register(thread.id, `email ${thread.id}`))
  pages.forEach((page) => register(page.id, `page ${page.id}`))
  characters.forEach((character) => register(character.id, `character ${character.id}`))
  story?.scenes.forEach((scene) => register(scene.id, `scene ${scene.id}`))
  story?.objectives.forEach((objective) => register(objective.id, `objective ${objective.id}`))
  story?.triggers.forEach((trigger) => register(trigger.id, `trigger ${trigger.id}`))

  const characterIdSet = new Set(characters.map((character) => character.id))
  const documentIdSet = new Set(documents.map((document) => document.id))
  const emailIdSet = new Set(emails.map((thread) => thread.id))
  const sceneIdSet = new Set(story?.scenes.map((scene) => scene.id) ?? [])
  const objectiveIdSet = new Set(story?.objectives.map((objective) => objective.id) ?? [])

  const checkDocumentReference = (file: string, id: string | undefined, label: string) => {
    if (id && !documentIdSet.has(id)) {
      issues.push(`${file}: ${label} references missing document "${id}"`)
    }
  }

  for (const document of documents) {
    const file = `documents/${document.id}.md`
    if (document.authorId && !characterIdSet.has(document.authorId)) {
      issues.push(`${file}: unknown authorId "${document.authorId}"`)
    }
    document.attachments?.forEach((id) => checkDocumentReference(file, id, 'attachment'))
    if (document.coverAsset) {
      await checkAsset(caseDir, file, document.coverAsset.path, issues)
    }
    await checkFigureAssets(caseDir, file, document.body, issues)
  }

  for (const thread of emails) {
    const file = `emails/${thread.id}.md`
    thread.messages.forEach((message) => {
      message.attachments?.forEach((id) =>
        checkDocumentReference(file, id, `message ${message.id}`),
      )
    })
  }

  for (const character of characters) {
    if (character.portrait) {
      await checkAsset(caseDir, `characters/${character.id}.json`, character.portrait.path, issues)
    }
  }

  for (const page of pages) {
    await checkFigureAssets(caseDir, `web/${page.id}.md`, page.body, issues)
  }

  const checkEffectReferences = (file: string, effect: StoryEffect) => {
    switch (effect.type) {
      case 'startObjective':
      case 'completeObjective':
        if (!objectiveIdSet.has(effect.objectiveId)) {
          issues.push(`${file}: unknown objective "${effect.objectiveId}"`)
        }
        break
      case 'startScene':
        if (!sceneIdSet.has(effect.sceneId)) {
          issues.push(`${file}: unknown scene "${effect.sceneId}"`)
        }
        break
      case 'addEmail':
        if (!emailIdSet.has(effect.threadId)) {
          issues.push(`${file}: unknown email thread "${effect.threadId}"`)
        }
        break
      default:
        break
    }
  }

  for (const scene of story?.scenes ?? []) {
    const file = `story/story.json#scene:${scene.id}`
    if (scene.background) {
      await checkAsset(caseDir, file, scene.background.path, issues)
    }

    for (const step of scene.steps) {
      if (step.type === 'say' && step.speakerId && !characterIdSet.has(step.speakerId)) {
        issues.push(`${file}: unknown speakerId "${step.speakerId}"`)
      }
      if (step.type === 'show') {
        await checkAsset(caseDir, file, step.asset.path, issues)
      }
      if (step.type === 'effect') {
        checkEffectReferences(file, step.effect)
      }
      if (step.type === 'choice') {
        step.options.forEach((option) =>
          option.effects.forEach((effect) =>
            checkEffectReferences(`${file}#choice:${option.id}`, effect),
          ),
        )
      }
    }
  }

  for (const trigger of story?.triggers ?? []) {
    const file = `story/story.json#trigger:${trigger.id}`
    if (trigger.on !== '*' && !FACT_TYPES.includes(trigger.on as (typeof FACT_TYPES)[number])) {
      issues.push(`${file}: unknown fact type "${trigger.on}"`)
    }
    trigger.run.forEach((effect) => checkEffectReferences(file, effect))
  }

  if (manifest) {
    if (!story) {
      issues.push('story/story.json: entry scene file is missing')
    } else if (!sceneIdSet.has(manifest.entry.introSceneId)) {
      issues.push(`story/story.json: entry scene "${manifest.entry.introSceneId}" is missing`)
    }
  }

  const index: CaseIndex = {
    caseId,
    contentSchemaVersion: 1,
    documents: documents.map((document) => document.id).sort(),
    emails: emails.map((thread) => thread.id).sort(),
    pages: pages.map((page) => page.id).sort(),
    characters: characters.map((character) => character.id).sort(),
    story: story !== undefined,
  }

  return { caseDir, caseId, manifest, documents, emails, pages, characters, story, index, issues }
}

async function checkAsset(
  caseDir: string,
  file: string,
  assetPath: string,
  issues: string[],
): Promise<void> {
  if (/^(?:https?:|data:|blob:)/.test(assetPath)) {
    issues.push(`${file}: external asset "${assetPath}" is not allowed in a case package`)
    return
  }

  const resolved = path.resolve(caseDir, assetPath)
  const relative = path.relative(caseDir, resolved)
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    issues.push(`${file}: asset path "${assetPath}" escapes the case folder`)
    return
  }

  await stat(resolved).catch(() => {
    issues.push(`${file}: missing asset "${assetPath}"`)
  })
}
