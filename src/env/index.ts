import type {
  InferOutput,
  StandardSchemaV1,
  StandardSchemaV1Result,
} from '../standard-schema'
import { EnvValidationError } from './error'
import { envSchema } from './types'
import type {
  Env,
  EnvGetter,
  EnvGroup,
  EnvOptions,
  EnvValidationIssue,
} from './types'

const asyncNotSupportedMessage =
  'Async validators are not supported. Environment schemas must be synchronous.'

function validateSync<Schema extends StandardSchemaV1>(
  schema: Schema,
  value: unknown,
): StandardSchemaV1Result<InferOutput<Schema>> {
  const result = schema['~standard'].validate(value)

  if (result instanceof Promise) {
    throw new Error(asyncNotSupportedMessage)
  }

  return result as StandardSchemaV1Result<InferOutput<Schema>>
}

function parseValue<Schema extends StandardSchemaV1>(
  key: string,
  schema: Schema,
  value: unknown,
): InferOutput<Schema> {
  const result = validateSync(schema, value)

  if (result.issues) {
    throw new EnvValidationError(key, result.issues)
  }

  return result.value
}

function createGetter<Group extends EnvGroup>(group: Group): EnvGetter<Group> {
  return (key) => {
    const value = process.env[key]
    if (value === undefined) {
      return undefined
    }
    return parseValue(key, group[key]!, value)
  }
}

function createRuntimeGetter<Group extends EnvGroup>(
  group: Group,
): EnvGetter<Group> {
  return (key) => {
    if (typeof window === 'undefined') {
      const value = process.env[key]
      if (value === undefined) {
        return undefined
      }
      return parseValue(key, group[key]!, value)
    }

    const value = (window as unknown as Record<string, unknown>)[key]
    if (value === undefined) {
      return undefined
    }
    return parseValue(key, group[key]!, value)
  }
}

export function createEnv<Options extends EnvOptions>(
  options: Options,
): Env<Options> {
  return {
    server: createGetter(options.server ?? {}),
    client: createGetter(options.build ?? {}),
    runtime: createRuntimeGetter(options.clientRuntime ?? {}),
    [envSchema]: options,
  }
}

export function validateEnv(
  options: EnvOptions,
  source: Record<string, string | undefined> = process.env,
): EnvValidationIssue[] {
  const issues: EnvValidationIssue[] = []

  const groups = [
    ['server', options.server],
    ['build', options.build],
    ['clientRuntime', options.clientRuntime],
  ] as const

  for (const [group, schemas] of groups) {
    if (!schemas) {
      continue
    }

    for (const [key, schema] of Object.entries(schemas)) {
      const result = validateSync(schema, source[key])
      if (result.issues) {
        for (const issue of result.issues) {
          issues.push({ group, key, message: issue.message })
        }
      }
    }
  }

  return issues
}

export function isEnv<Options extends EnvOptions = EnvOptions>(
  value: unknown,
): value is Env<Options> {
  return typeof value === 'object' && value !== null && envSchema in value
}

export function getEnvOptions<Options extends EnvOptions>(
  env: Env<Options>,
): Options {
  return env[envSchema]
}

export { EnvValidationError } from './error'

export type {
  Env,
  EnvGetter,
  EnvGroup,
  EnvGroupName,
  EnvOptions,
  EnvValidationIssue,
} from './types'
