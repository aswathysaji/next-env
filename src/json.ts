import type {
  InferOutput,
  StandardSchemaV1,
  StandardSchemaV1Result,
} from './standard-schema'

/**
 * Wraps a Standard Schema validator so it first parses a JSON string and then
 * validates the parsed value. Environment variables are always strings, so
 * object/array schemas need this to work with JSON-shaped values.
 *
 * @example
 * ```ts
 * FEATURE_FLAGS: json(z.object({ newUI: z.boolean() }))
 * ```
 */
export function json<Schema extends StandardSchemaV1>(
  schema: Schema,
): StandardSchemaV1<string, InferOutput<Schema>> {
  const validate: StandardSchemaV1<
    string,
    InferOutput<Schema>
  >['~standard']['validate'] = (value) => {
    if (typeof value !== 'string') {
      return {
        issues: [
          { message: `Expected a JSON string, received ${typeof value}` },
        ],
      }
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(value)
    } catch {
      return { issues: [{ message: 'Invalid JSON' }] }
    }

    return schema['~standard'].validate(parsed) as
      | StandardSchemaV1Result<InferOutput<Schema>>
      | Promise<StandardSchemaV1Result<InferOutput<Schema>>>
  }

  return {
    '~standard': {
      version: 1,
      vendor: '@strollby/next-env',
      validate,
    },
  }
}
