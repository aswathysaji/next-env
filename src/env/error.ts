import type { StandardSchemaV1Issue } from '../standard-schema'

export class EnvValidationError extends Error {
  readonly key: string
  readonly issues: ReadonlyArray<StandardSchemaV1Issue>

  constructor(key: string, issues: ReadonlyArray<StandardSchemaV1Issue>) {
    const detail = issues.map((issue) => issue.message).join('; ')
    super(`Invalid value for ${key}: ${detail}`)
    this.name = 'EnvValidationError'
    this.key = key
    this.issues = issues
  }
}
