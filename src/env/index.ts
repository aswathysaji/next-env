import type { InferOutput } from '../standard-schema'
import { envSchema } from './types'
import type {
  Env,
  EnvGetter,
  EnvGroup,
  EnvOptions,
  EnvValidationIssue,
} from './types'

function createGetter<Group extends EnvGroup>(): EnvGetter<Group> {
  return (key) => process.env[key] as unknown as InferOutput<Group[typeof key]> | undefined
}

function createRuntimeGetter<Group extends EnvGroup>(): EnvGetter<Group> {
  return (key) => {
    if (typeof window === 'undefined') {
      return process.env[key] as unknown as InferOutput<Group[typeof key]> | undefined
    }

    return (window as unknown as Record<string, unknown>)[key] as
      | InferOutput<Group[typeof key]>
      | undefined
  }
}

export function createEnv<Options extends EnvOptions>(
  options: Options,
): Env<Options> {
  return {
    server: createGetter(),
    client: createGetter(),
    runtime: createRuntimeGetter(),
    [envSchema]: options,
  }
}

export async function validateEnv(
  options: EnvOptions,
  source: Record<string, string | undefined> = process.env,
): Promise<EnvValidationIssue[]> {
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
      const result = await schema['~standard'].validate(source[key])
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

export type {
  Env,
  EnvGetter,
  EnvGroup,
  EnvGroupName,
  EnvOptions,
  EnvValidationIssue,
} from './types'
