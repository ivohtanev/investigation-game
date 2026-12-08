import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import {
  parseAudioClipData,
  parseCharacterData,
  parseDocumentSource,
  parseEmailThreadSource,
  parseGateData,
  parseSolutionData,
  parseWebPageSource,
} from '../src/domain/content/parse.ts'
import {
  caseManifestSchema,
  type AudioClip,
  type CaseManifest,
  type CaseSolution,
  type Character,
  type Document,
  type EmailThread,
  type Gate,
  type StoryEffect,
  type WebPage,
} from '../src/domain/content/schemas.ts'
import { storyBundleSchema, type StoryBundle } from '../src/domain/content/storySchemas.ts'
import { findWebPageInList } from '../src/domain/discovery/url.ts'
import { FACT_TYPES } from '../src/domain/game/terminology.ts'
import { INERT_READING_FACTS } from '../src/domain/game/types.ts'
import { collectEvidence, type Evidence } from '../src/domain/investigation/evidence.ts'

export type CaseIndex = {
  caseId: string
  contentSchemaVersion: 2
  documents: string[]
  emails: string[]
  pages: string[]
  characters: string[]
  audio: string[]
  gates: string[]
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
  audio: AudioClip[]
  gates: Gate[]
  evidence: Evidence[]
  solution?: CaseSolution
  story?: StoryBundle
  index: CaseIndex
  issues: string[]
}

const FOLDERS = [
  { dir: 'documents', extension: '.md' },
  { dir: 'emails', extension: '.md' },
  { dir: 'web', extension: '.md' },
  { dir: 'characters', extension: '.json' },
  { dir: 'audio', extension: '.json' },
  { dir: 'gates', extension: '.json' },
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

function collectDirectiveAttributes(body: string, name: string): Record<string, string>[] {
  const pattern = new RegExp(`:::${name}\\{([^}]*)\\}`, 'g')
  const attrPattern = /([a-zA-Z0-9_-]+)="([^"]+)"/g
  const results: Record<string, string>[] = []

  for (const match of body.matchAll(pattern)) {
    const raw = match[1] ?? ''
    const attrs: Record<string, string> = {}
    for (const attr of raw.matchAll(attrPattern)) {
      if (attr[1] && attr[2] !== undefined) {
        attrs[attr[1]] = attr[2]
      }
    }
    results.push(attrs)
  }

  return results
}

async function checkFigureAssets(
  caseDir: string,
  sourceFile: string,
  body: string,
  issues: string[],
): Promise<void> {
  for (const attrs of collectDirectiveAttributes(body, 'figure')) {
    const assetPath = attrs['src']
    if (assetPath) {
      await checkAsset(caseDir, sourceFile, assetPath, issues)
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

  const [documentIds, emailIds, pageIds, characterIds, audioIds, gateIds] = await Promise.all(
    FOLDERS.map((folder) => listIds(caseDir, folder.dir, folder.extension)),
  )

  const documents: Document[] = []
  const emails: EmailThread[] = []
  const pages: WebPage[] = []
  const characters: Character[] = []
  const audio: AudioClip[] = []
  const gates: Gate[] = []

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

  for (const id of audioIds ?? []) {
    const file = `audio/${id}.json`
    try {
      audio.push(parseAudioClipData(id, await readJson(path.join(caseDir, file))))
    } catch (error) {
      issues.push(`${file}: ${errorMessage(error)}`)
    }
  }

  for (const id of gateIds ?? []) {
    const file = `gates/${id}.json`
    try {
      gates.push(parseGateData(id, await readJson(path.join(caseDir, file))))
    } catch (error) {
      issues.push(`${file}: ${errorMessage(error)}`)
    }
  }

  const evidence = collectEvidence([
    ...documents.map((document) => ({
      type: 'document' as const,
      id: document.id,
      body: document.body,
    })),
    ...pages.map((page) => ({ type: 'page' as const, id: page.id, body: page.body })),
  ])

  let story: StoryBundle | undefined
  const storyFile = 'story/story.json'
  try {
    const rawStory = await readJson(path.join(caseDir, storyFile))
    if (
      typeof rawStory === 'object' &&
      rawStory !== null &&
      'objectives' in (rawStory as Record<string, unknown>)
    ) {
      issues.push(`${storyFile}: "objectives" are removed in contentSchemaVersion 2 (REWORK)`)
    }
    story = storyBundleSchema.parse(rawStory)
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
  audio.forEach((clip) => register(clip.id, `audio ${clip.id}`))
  gates.forEach((gate) => register(gate.id, `gate ${gate.id}`))
  story?.scenes.forEach((scene) => register(scene.id, `scene ${scene.id}`))
  story?.triggers.forEach((trigger) => register(trigger.id, `trigger ${trigger.id}`))

  const characterIdSet = new Set(characters.map((character) => character.id))
  const documentIdSet = new Set(documents.map((document) => document.id))
  const emailIdSet = new Set(emails.map((thread) => thread.id))
  const pageIdSet = new Set(pages.map((page) => page.id))
  const audioIdSet = new Set(audio.map((clip) => clip.id))
  const gateIdSet = new Set(gates.map((gate) => gate.id))
  const evidenceIdSet = new Set(evidence.map((item) => item.id))
  const sceneIdSet = new Set(story?.scenes.map((scene) => scene.id) ?? [])

  let solution: CaseSolution | undefined
  if (manifest?.solutionId) {
    const file = `solution/${manifest.solutionId}.json`
    try {
      solution = parseSolutionData(manifest.solutionId, await readJson(path.join(caseDir, file)))
    } catch (error) {
      issues.push(`${file}: ${errorMessage(error)}`)
    }
  }

  if (solution) {
    const file = `solution/${solution.id}.json`
    for (const question of solution.questions) {
      if (question.kind === 'character' && !characterIdSet.has(question.correct)) {
        issues.push(`${file}: ${question.id} references missing character "${question.correct}"`)
      }
      if (question.kind === 'document' && !documentIdSet.has(question.correct)) {
        issues.push(`${file}: ${question.id} references missing document "${question.correct}"`)
      }
    }
    if (solution.outroSceneId && !sceneIdSet.has(solution.outroSceneId)) {
      issues.push(`${file}: unknown outroSceneId "${solution.outroSceneId}"`)
    }
  }

  const revealedDocuments = new Set<string>()
  const revealedThreads = new Set<string>()

  const checkDocumentReference = (file: string, id: string | undefined, label: string) => {
    if (id && !documentIdSet.has(id)) {
      issues.push(`${file}: ${label} references missing document "${id}"`)
    }
  }

  const checkBodyDirectives = (file: string, body: string) => {
    for (const attrs of collectDirectiveAttributes(body, 'audio')) {
      const clipId = attrs['id']
      if (!clipId || !audioIdSet.has(clipId)) {
        issues.push(`${file}: :::audio references missing clip "${clipId ?? ''}"`)
      }
    }
    for (const attrs of collectDirectiveAttributes(body, 'gate')) {
      const gateId = attrs['id']
      if (!gateId || !gateIdSet.has(gateId)) {
        issues.push(`${file}: :::gate references missing gate "${gateId ?? ''}"`)
      }
    }
  }

  for (const clip of audio) {
    const file = `audio/${clip.id}.json`
    await checkAsset(caseDir, file, clip.src, issues)
    await checkAsset(caseDir, file, clip.captionsSrc, issues)
  }

  for (const document of documents) {
    const file = `documents/${document.id}.md`
    if (document.authorId && !characterIdSet.has(document.authorId)) {
      issues.push(`${file}: unknown authorId "${document.authorId}"`)
    }
    if (document.gateId && !gateIdSet.has(document.gateId)) {
      issues.push(`${file}: unknown gateId "${document.gateId}"`)
    }
    if (document.audioId && !audioIdSet.has(document.audioId)) {
      issues.push(`${file}: unknown audioId "${document.audioId}"`)
    }
    document.attachments?.forEach((id) => {
      checkDocumentReference(file, id, 'attachment')
      revealedDocuments.add(id)
    })
    if (document.coverAsset) {
      await checkAsset(caseDir, file, document.coverAsset.path, issues)
    }
    await checkFigureAssets(caseDir, file, document.body, issues)
    checkBodyDirectives(file, document.body)
  }

  for (const thread of emails) {
    const file = `emails/${thread.id}.md`
    for (const message of thread.messages) {
      message.attachments?.forEach((id) => {
        checkDocumentReference(file, id, `message ${message.id}`)
        revealedDocuments.add(id)
      })
      checkBodyDirectives(file, message.body)
    }
  }

  for (const character of characters) {
    if (character.portrait) {
      await checkAsset(caseDir, `characters/${character.id}.json`, character.portrait.path, issues)
    }
  }

  for (const page of pages) {
    const file = `web/${page.id}.md`
    if (page.gateId && !gateIdSet.has(page.gateId)) {
      issues.push(`${file}: unknown gateId "${page.gateId}"`)
    }
    await checkFigureAssets(caseDir, file, page.body, issues)
    checkBodyDirectives(file, page.body)
  }

  for (const bookmark of manifest?.bookmarks ?? []) {
    if (!findWebPageInList(pages, bookmark.url)) {
      issues.push(
        `case.json: bookmark "${bookmark.label}" points to unknown page "${bookmark.url}"`,
      )
    }
  }

  const checkEffectReferences = (file: string, effect: StoryEffect) => {
    switch (effect.type) {
      case 'revealDocument':
        if (!documentIdSet.has(effect.documentId)) {
          issues.push(`${file}: unknown document "${effect.documentId}"`)
        } else {
          revealedDocuments.add(effect.documentId)
        }
        break
      case 'revealThread':
        if (!emailIdSet.has(effect.threadId)) {
          issues.push(`${file}: unknown email thread "${effect.threadId}"`)
        } else {
          revealedThreads.add(effect.threadId)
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
        } else {
          revealedThreads.add(effect.threadId)
        }
        break
      case 'addEvidence':
        if (!evidenceIdSet.has(effect.evidenceId)) {
          issues.push(`${file}: unknown evidence "${effect.evidenceId}"`)
        }
        break
      default:
        break
    }
  }

  for (const gate of gates) {
    const file = `gates/${gate.id}.json`
    if (gate.successPageId && !pageIdSet.has(gate.successPageId)) {
      issues.push(`${file}: unknown successPageId "${gate.successPageId}"`)
    }
    gate.onSuccess.forEach((effect) => checkEffectReferences(file, effect))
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
    if ((INERT_READING_FACTS as readonly string[]).includes(trigger.on)) {
      issues.push(`${file}: trigger cannot react to inert reading fact "${trigger.on}"`)
    } else if (
      trigger.on !== '*' &&
      !FACT_TYPES.includes(trigger.on as (typeof FACT_TYPES)[number])
    ) {
      issues.push(`${file}: unknown fact type "${trigger.on}"`)
    }
    trigger.run.forEach((effect) => checkEffectReferences(file, effect))
  }

  for (const document of documents) {
    if (document.placement === 'hidden' && !revealedDocuments.has(document.id)) {
      issues.push(
        `documents/${document.id}.md: hidden document is not attached or revealed by any gate/scene`,
      )
    }
  }

  for (const thread of emails) {
    if (thread.hidden && !revealedThreads.has(thread.id)) {
      issues.push(`emails/${thread.id}.md: hidden email thread is not revealed by any gate/scene`)
    }
  }

  if (manifest?.entry.introSceneId && !sceneIdSet.has(manifest.entry.introSceneId)) {
    issues.push(`story/story.json: entry introSceneId "${manifest.entry.introSceneId}" is missing`)
  }
  if (manifest?.entry.outroSceneId && !sceneIdSet.has(manifest.entry.outroSceneId)) {
    issues.push(`story/story.json: entry outroSceneId "${manifest.entry.outroSceneId}" is missing`)
  }
  if (manifest && !manifest.solutionId) {
    const solutionFiles = await listIds(caseDir, 'solution', '.json')
    if (solutionFiles.length > 0) {
      issues.push(
        `case.json: solution files exist (${solutionFiles.join(', ')}) but solutionId is missing`,
      )
    }
  }

  const index: CaseIndex = {
    caseId,
    contentSchemaVersion: 2,
    documents: documents.map((document) => document.id).sort(),
    emails: emails.map((thread) => thread.id).sort(),
    pages: pages.map((page) => page.id).sort(),
    characters: characters.map((character) => character.id).sort(),
    audio: audio.map((clip) => clip.id).sort(),
    gates: gates.map((gate) => gate.id).sort(),
    story: story !== undefined,
  }

  return {
    caseDir,
    caseId,
    manifest,
    documents,
    emails,
    pages,
    characters,
    audio,
    gates,
    evidence,
    solution,
    story,
    index,
    issues,
  }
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
