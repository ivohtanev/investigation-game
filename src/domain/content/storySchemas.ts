import { z } from 'zod'
import { assetRefSchema, conditionSchema, idSchema } from './schemas'

/**
 * Declarative Story System content (ARCHITECTURE §10).
 *
 * Scenes describe semantic steps, objectives describe goals and triggers
 * describe reactions to game facts. Presentation and animation are decided by
 * the runtime, not encoded here.
 */

export const effectSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('addEvidence'), evidenceId: idSchema }),
  z.object({ type: z.literal('startObjective'), objectiveId: idSchema }),
  z.object({ type: z.literal('completeObjective'), objectiveId: idSchema }),
  z.object({ type: z.literal('setFlag'), flag: z.string().min(1), value: z.unknown().optional() }),
  z.object({ type: z.literal('startScene'), sceneId: idSchema }),
  z.object({
    type: z.literal('notify'),
    title: z.string().min(1),
    body: z.string().min(1),
    deepLink: z.string().min(1).optional(),
  }),
  z.object({ type: z.literal('unlockApp'), appId: idSchema }),
  z.object({ type: z.literal('unlockUrl'), url: z.string().min(1) }),
  z.object({ type: z.literal('addEmail'), threadId: idSchema }),
  z.object({
    type: z.literal('openApp'),
    appId: idSchema,
    route: z.string().min(1).optional(),
  }),
  z.object({ type: z.literal('navigate'), to: z.string().min(1) }),
])

export type StoryEffect = z.infer<typeof effectSchema>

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
  kind: z.enum(['intro', 'cutscene', 'dialogue']),
  background: assetRefSchema.optional(),
  steps: z.array(sceneStepSchema).min(1),
})

export type Scene = z.infer<typeof sceneSchema>

export const objectiveSchema = z.object({
  id: idSchema,
  title: z.string().min(1),
  description: z.string().min(1),
  order: z.number().int(),
  completeWhen: conditionSchema,
  optional: z.boolean().optional(),
})

export type Objective = z.infer<typeof objectiveSchema>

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
  objectives: z.array(objectiveSchema).default([]),
  triggers: z.array(triggerSchema).default([]),
})

export type StoryBundle = z.infer<typeof storyBundleSchema>
