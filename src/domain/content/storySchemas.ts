import { z } from 'zod'
import {
  assetRefSchema,
  conditionSchema,
  effectSchema,
  idSchema,
  type StoryEffect,
} from './schemas'

export { effectSchema, type StoryEffect }

/**
 * Declarative Scene System content (ARCHITECTURE §10.3, v2).
 *
 * Scenes cover intro, outro and cutscenes. Objectives and notification triggers
 * are removed; triggers may only react to non-reading domain facts.
 */

export const sceneStepSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('say'),
    speakerId: idSchema.optional(),
    text: z.string().min(1),
    style: z.enum(['narration', 'speech', 'system']).optional(),
  }),
  z.object({
    type: z.literal('show'),
    asset: assetRefSchema,
    transition: z.enum(['fade', 'slide', 'none']).optional(),
    holdMs: z.number().int().positive().optional(),
  }),
  z.object({ type: z.literal('wait'), ms: z.number().int().nonnegative() }),
  z.object({ type: z.literal('setFlag'), flag: z.string().min(1), value: z.unknown().optional() }),
  z.object({ type: z.literal('effect'), effect: effectSchema }),
  z.object({
    type: z.literal('choice'),
    options: z
      .array(
        z.object({
          id: idSchema,
          text: z.string().min(1),
          effects: z.array(effectSchema).default([]),
        }),
      )
      .min(1),
  }),
])

export type SceneStep = z.infer<typeof sceneStepSchema>

export const sceneSchema = z.object({
  id: idSchema,
  kind: z.enum(['intro', 'cutscene', 'outro']),
  background: assetRefSchema.optional(),
  steps: z.array(sceneStepSchema).min(1),
})

export type Scene = z.infer<typeof sceneSchema>

export const triggerSchema = z.object({
  id: idSchema,
  on: z.string().min(1),
  match: z.record(z.string(), z.unknown()).optional(),
  when: conditionSchema.optional(),
  run: z.array(effectSchema).default([]),
  priority: z.number().int().optional(),
})

export type Trigger = z.infer<typeof triggerSchema>

export const storyBundleSchema = z.object({
  scenes: z.array(sceneSchema).default([]),
  triggers: z.array(triggerSchema).default([]),
})

export type StoryBundle = z.infer<typeof storyBundleSchema>
