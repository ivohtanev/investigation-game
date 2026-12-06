import { z } from 'zod'

/**
 * Zod схеми за декларативното съдържание (ARCHITECTURE §9).
 *
 * Всичко се валидира при зареждане. Схемите са версионирани глобално чрез
 * `contentSchemaVersion` (виж §12.6), а не поотделно за всяка entity.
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

/**
 * Условие за отключване/завършване. Рекурсивно: all/any/not.
 * Празно условие е забранено — то винаги би било true и това е лесен source of bugs.
 */
export type Condition = {
  all?: Condition[]
  any?: Condition[]
  not?: Condition
  flag?: string
  documentRead?: string
  emailRead?: string
  pageVisited?: string
  evidence?: string
  connection?: { from: string; to: string; relationId?: string }
  deductionSolved?: string
  objectiveDone?: string
}

export const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z
    .object({
      all: z.array(conditionSchema).optional(),
      any: z.array(conditionSchema).optional(),
      not: conditionSchema.optional(),
      flag: z.string().min(1).optional(),
      documentRead: idSchema.optional(),
      emailRead: z.string().min(1).optional(),
      pageVisited: idSchema.optional(),
      evidence: idSchema.optional(),
      connection: z
        .object({
          from: idSchema,
          to: idSchema,
          relationId: idSchema.optional(),
        })
        .optional(),
      deductionSolved: idSchema.optional(),
      objectiveDone: idSchema.optional(),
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
])

export const placementSchema = z.enum(['desk', 'phone', 'both'])

export const documentSchema = z.object({
  id: idSchema,
  type: documentTypeSchema,
  title: z.string().min(1),
  authorId: idSchema.optional(),
  date: isoDateSchema.optional(),
  placement: placementSchema,
  coverAsset: assetRefSchema.optional(),
  body: z.string(),
  attachments: z.array(idSchema).optional(),
  tags: z.array(z.string()).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
})

export type Document = z.infer<typeof documentSchema>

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
  unlockCondition: conditionSchema.optional(),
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
  secrets: z.array(z.string()).optional(),
})

export type Character = z.infer<typeof characterSchema>

export const webPageSchema = z.object({
  id: idSchema,
  url: z.string().min(1),
  title: z.string().min(1),
  site: z.object({
    name: z.string().min(1),
    theme: z.string().optional(),
  }),
  body: z.string(),
  links: z.array(linkSchema).optional(),
  unlockedByDefault: z.boolean().optional(),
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
  contentSchemaVersion: z.literal(1),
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
    introSceneId: idSchema,
    deskId: idSchema,
  }),
  bundle: z
    .object({
      file: z.string().min(1),
      sha256: sha256Schema,
      bytes: z.number().int().positive(),
    })
    .optional(),
})

export type CaseManifest = z.infer<typeof caseManifestSchema>
