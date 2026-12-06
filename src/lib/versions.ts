/**
 * Версионни константи на engine-а.
 * Пълният договор е в ARCHITECTURE §12.6 — тези стойности не се смесват с версията на случая.
 */
export const ENGINE_VERSION = '0.1.0'

export const SUPPORTED_REGISTRY_SCHEMAS = [1] as const
export const SUPPORTED_MANIFEST_SCHEMAS = [1] as const
export const SUPPORTED_CONTENT_SCHEMAS = [1] as const

export const CURRENT_SAVE_SCHEMA = 1

export type RegistrySchemaVersion = (typeof SUPPORTED_REGISTRY_SCHEMAS)[number]
export type ManifestSchemaVersion = (typeof SUPPORTED_MANIFEST_SCHEMAS)[number]
export type ContentSchemaVersion = (typeof SUPPORTED_CONTENT_SCHEMAS)[number]
export type SaveSchemaVersion = typeof CURRENT_SAVE_SCHEMA
