import type { Infer, Schema } from '../schema'

export type EnvGroup = Record<string, Schema<unknown>>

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
) => Infer<Group[Key]> | undefined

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
