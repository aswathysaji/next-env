import type { InferOutput, StandardSchemaV1 } from '../standard-schema'

export type EnvGroup = Record<string, StandardSchemaV1>

export interface EnvOptions {
  server?: EnvGroup
  build?: EnvGroup
  clientRuntime?: EnvGroup
}

export type EnvGroupName = keyof EnvOptions

export const envSchema: unique symbol = Symbol.for('@strollby/next-env/env-schema')

export type EnvGetter<Group extends EnvGroup> = <
  Key extends keyof Group & string,
>(
  key: Key,
) => InferOutput<Group[Key]> | undefined

export interface Env<Options extends EnvOptions> {
  server: EnvGetter<NonNullable<Options['server']>>
  client: EnvGetter<NonNullable<Options['build']>>
  runtime: EnvGetter<NonNullable<Options['clientRuntime']>>
  [envSchema]: Options
}

export interface EnvValidationIssue {
  group: EnvGroupName
  key: string
  message: string
}
