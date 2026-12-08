import { z } from 'zod'

/**
 * Zod схеми за декларативното съдържание (ARCHITECTURE §9, v2 Discovery-First).
 *
 * Всичко се валидира при зареждане. Схемите са версионирани глобално чрез
 * `contentSchemaVersion` (виж §12.6).
 */

export const idSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'ID трябва да е lowercase kebab-case')

export const isoDateSchema = z
  .string()
  .min(1)
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Невалидна ISO дата')

export const assetRefSchema = z.object({
  path: z.string().min(1),
  alt: z.string().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
})

export type AssetRef = z.infer<typeof assetRefSchema>

export const effectSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('revealDocument'), documentId: idSchema }),
  z.object({ type: z.literal('revealThread'), threadId: idSchema }),
  z.object({ type: z.literal('addEmail'), threadId: idSchema }),
  z.object({ type: z.literal('addEvidence'), evidenceId: idSchema }),
  z.object({ type: z.literal('setFlag'), flag: z.string().min(1), value: z.unknown().optional() }),
  z.object({ type: z.literal('startScene'), sceneId: idSchema }),
  z.object({
    type: z.literal('openApp'),
    appId: idSchema,
    route: z.string().min(1).optional(),
  }),
  z.object({ type: z.literal('navigate'), to: z.string().min(1) }),
])

export type StoryEffect = z.infer<typeof effectSchema>

/**
 * Условие за диегетично разкриване/правила (напр. redaction по flag или решен gate).
 * Наблюдателните reading полета са забранени (Inert Reading Invariant, §6.1).
 */
export type Condition = {
  all?: Condition[]
  any?: Condition[]
  not?: Condition
  flag?: string
  gateSolved?: string
  evidence?: string
  connection?: { from: string; to: string; relationId?: string }
}

export const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z
    .object({
      all: z.array(conditionSchema).optional(),
      any: z.array(conditionSchema).optional(),
      not: conditionSchema.optional(),
      flag: z.string().min(1).optional(),
      gateSolved: idSchema.optional(),
      evidence: idSchema.optional(),
      connection: z
        .object({
          from: idSchema,
          to: idSchema,
          relationId: idSchema.optional(),
        })
        .optional(),
    })
    .refine((value) => Object.values(value).some((entry) => entry !== undefined), {
      message: 'Условието трябва да съдържа поне един оператор',
    }),
)

export const documentTypeSchema = z.enum([
  'memo',
  'report',
  'email-print',
  'article',
  'transcript',
  'photo',
  'note',
  'webpage',
  'audio',
])

export const placementSchema = z.enum(['desk', 'phone', 'both', 'hidden'])

export const documentSchema = z.object({
  id: idSchema,
  type: documentTypeSchema,
  title: z.string().min(1),
  authorId: idSchema.optional(),
  date: isoDateSchema.optional(),
  placement: placementSchema,
  gateId: idSchema.optional(),
  coverAsset: assetRefSchema.optional(),
  audioId: idSchema.optional(),
  body: z.string(),
  attachments: z.array(idSchema).optional(),
  tags: z.array(z.string()).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
})

export type Document = z.infer<typeof documentSchema>

export const audioClipSchema = z.object({
  id: idSchema,
  title: z.string().min(1),
  src: z.string().min(1),
  captionsSrc: z.string().min(1),
  durationSec: z.number().positive().optional(),
  transcript: z.string().optional(),
})

export type AudioClip = z.infer<typeof audioClipSchema>

export const gateSchema = z
  .object({
    id: idSchema,
    kind: z.enum(['credentials', 'passcode']),
    username: z.string().min(1).optional(),
    secret: z.string().min(1),
    caseSensitive: z.boolean().optional(),
    title: z.string().min(1).optional(),
    prompt: z.string().min(1).optional(),
    failureMessage: z.string().min(1).optional(),
    successPageId: idSchema.optional(),
    onSuccess: z.array(effectSchema).default([]),
  })
  .superRefine((gate, ctx) => {
    if (gate.kind === 'credentials' && !gate.username) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['username'],
        message: 'Логин бариерата (credentials) изисква username',
      })
    }
  })

export type Gate = z.infer<typeof gateSchema>

export const linkSchema = z.object({
  label: z.string().min(1),
  url: z.string().min(1),
})

export const emailMessageSchema = z.object({
  id: idSchema,
  from: z.string().min(1),
  to: z.array(z.string().min(1)).min(1),
  subject: z.string().min(1),
  date: isoDateSchema,
  body: z.string(),
  attachments: z.array(idSchema).optional(),
  links: z.array(linkSchema).optional(),
})

export type EmailMessage = z.infer<typeof emailMessageSchema>

export const emailThreadSchema = z.object({
  id: idSchema,
  participants: z.array(z.string().min(1)).min(1),
  subject: z.string().min(1),
  messages: z.array(emailMessageSchema).min(1),
  hidden: z.boolean().optional(),
})

export type EmailThread = z.infer<typeof emailThreadSchema>

export const characterSchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  role: z.string().min(1),
  age: z.number().int().positive().optional(),
  portrait: assetRefSchema.optional(),
  bio: z.string(),
  contacts: z
    .object({
      phone: z.string().optional(),
      email: z.string().optional(),
      address: z.string().optional(),
    })
    .optional(),
  tags: z.array(z.string()).optional(),
})

export type Character = z.infer<typeof characterSchema>

export const solutionQuestionSchema = z
  .object({
    id: idSchema,
    prompt: z.string().min(1),
    kind: z.enum(['character', 'document', 'text', 'choice']),
    options: z.array(z.string().min(1)).min(1).optional(),
    correct: z.string().min(1),
  })
  .superRefine((question, ctx) => {
    if (question.kind === 'choice') {
      if (!question.options || question.options.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options'],
          message: 'Въпросът от тип choice изисква options',
        })
        return
      }
      if (!question.options.includes(question.correct)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['correct'],
          message: 'Верният отговор трябва да е една от опциите',
        })
      }
    }

    if (question.kind !== 'choice' && question.options) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['options'],
        message: 'Само въпрос от тип choice може да има options',
      })
    }
  })

export type SolutionQuestion = z.infer<typeof solutionQuestionSchema>

export const caseSolutionSchema = z.object({
  id: idSchema,
  title: z.string().min(1),
  questions: z.array(solutionQuestionSchema).min(1),
  outroSceneId: idSchema.optional(),
  wrongAnswerPolicy: z.enum(['neutral', 'retry', 'partial']).default('neutral'),
})

export type CaseSolution = z.infer<typeof caseSolutionSchema>

export const webPageSchema = z.object({
  id: idSchema,
  url: z.string().min(1),
  aliases: z.array(z.string().min(1)).optional(),
  title: z.string().min(1),
  site: z.object({
    name: z.string().min(1),
    theme: z.string().optional(),
  }),
  gateId: idSchema.optional(),
  body: z.string(),
  links: z.array(linkSchema).optional(),
  notFoundMessage: z.string().min(1).optional(),
})

export type WebPage = z.infer<typeof webPageSchema>

export const semverSchema = z
  .string()
  .regex(
    /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/,
    'Версията трябва да е валиден semver',
  )

export const sha256Schema = z
  .string()
  .regex(/^[a-f0-9]{64}$/i, 'SHA-256 трябва да е 64 hex символа')

export const caseManifestSchema = z.object({
  manifestSchemaVersion: z.literal(1),
  contentSchemaVersion: z.literal(2),
  id: idSchema,
  title: z.string().min(1),
  version: semverSchema,
  engine: z.string().min(1),
  description: z.string(),
  authors: z.array(z.string().min(1)).min(1),
  defaultLocale: z.string().min(2),
  locales: z.array(z.string().min(2)).min(1),
  cover: assetRefSchema.optional(),
  entry: z.object({
    deskId: idSchema,
    introSceneId: idSchema.optional(),
    outroSceneId: idSchema.optional(),
    startUrl: z.string().min(1).optional(),
  }),
  solutionId: idSchema.optional(),
  bookmarks: z.array(linkSchema).optional(),
  bundle: z
    .object({
      file: z.string().min(1),
      sha256: sha256Schema,
      bytes: z.number().int().positive(),
    })
    .optional(),
})

export type CaseManifest = z.infer<typeof caseManifestSchema>
