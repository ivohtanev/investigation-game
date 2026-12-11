import { z } from 'zod'
import type { SaveGame } from './types'

/**
 * Zod schema for SaveGame v2. Unknown fields are rejected so corrupted or
 * hand-edited records fail loudly instead of silently dropping progress.
 */

const idSchema = z.string().min(1)
const isoDateSchema = z
  .string()
  .min(1)
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid ISO date')

const bookmarkSchema = z
  .object({
    url: z.string().min(1),
    label: z.string(),
    siteName: z.string().optional(),
  })
  .strict()

const gateAttemptSchema = z
  .object({
    gateId: idSchema,
    username: z.string().optional(),
    at: isoDateSchema,
    ok: z.boolean(),
  })
  .strict()

const solutionAttemptSchema = z
  .object({
    solutionId: idSchema,
    answers: z.record(z.string(), z.string()),
    at: isoDateSchema,
    accepted: z.boolean(),
  })
  .strict()

const pinSchema = z
  .object({
    evidenceId: idSchema,
    x: z.number().finite(),
    y: z.number().finite(),
  })
  .strict()

const connectionSchema = z
  .object({
    id: z.string().min(1),
    from: idSchema,
    to: idSchema,
    relationId: idSchema.optional(),
  })
  .strict()

const sceneCursorSchema = z
  .object({
    sceneId: idSchema,
    cursor: z.number().int().nonnegative(),
    waitingFor: z.enum(['advance', 'choice']).optional(),
    choiceId: idSchema.optional(),
  })
  .strict()

const navigationSchema = z
  .object({
    mode: z.enum(['desk', 'phone', 'board']),
    phoneAppId: idSchema.optional(),
    phoneRoute: z.string().min(1).optional(),
  })
  .strict()

export const saveGameSchema = z
  .object({
    saveSchemaVersion: z.literal(2),
    engineVersion: z.string().min(1),
    contentSchemaVersion: z.literal(2),
    caseId: idSchema,
    caseVersion: z.string().min(1),
    createdAt: isoDateSchema,
    updatedAt: isoDateSchema,

    reading: z
      .object({
        documents: z.array(idSchema),
        emails: z.array(z.string().min(1)),
        audio: z.array(idSchema),
      })
      .strict(),

    browser: z
      .object({
        visitedUrls: z.array(z.string()),
        bookmarks: z.array(bookmarkSchema),
        currentUrl: z.string().optional(),
      })
      .strict(),

    gates: z
      .object({
        solved: z.array(idSchema),
        attempts: z.array(gateAttemptSchema),
      })
      .strict(),

    revealed: z
      .object({
        documents: z.array(idSchema),
        threads: z.array(idSchema),
      })
      .strict(),

    solution: z
      .object({
        solved: z.boolean(),
        attempts: z.array(solutionAttemptSchema),
      })
      .strict(),

    investigation: z
      .object({
        evidenceIds: z.array(idSchema),
        pinned: z.array(pinSchema),
        connections: z.array(connectionSchema),
      })
      .strict(),

    story: z
      .object({
        flags: z.record(z.string(), z.unknown()),
        completedScenes: z.array(idSchema),
        scene: sceneCursorSchema.optional(),
      })
      .strict(),

    mailbox: z
      .object({
        receivedThreads: z.array(idSchema),
      })
      .strict(),

    navigation: navigationSchema,

    appliedEffects: z.array(z.string().min(1)),
    commandSeq: z.number().int().nonnegative(),
  })
  .strict()

export function parseSaveGame(value: unknown): SaveGame {
  return saveGameSchema.parse(value) as SaveGame
}
