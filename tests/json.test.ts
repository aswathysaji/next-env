import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { createEnv, json } from '../src'

afterEach(() => {
  vi.unstubAllEnvs()
})

const objectSchema = z.object({ newUI: z.boolean(), count: z.number() })

describe('json()', () => {
  it('parses a JSON string and validates the object', async () => {
    const result = await json(objectSchema)['~standard'].validate(
      '{"newUI":true,"count":2}',
    )

    expect(result).toEqual({ value: { newUI: true, count: 2 } })
  })

  it('reports invalid JSON', async () => {
    const result = await json(objectSchema)['~standard'].validate('not json')

    expect(result).toEqual({ issues: [{ message: 'Invalid JSON' }] })
  })

  it('reports a non-string input', async () => {
    const result = await json(objectSchema)['~standard'].validate(42)

    expect(result).toEqual({
      issues: [{ message: 'Expected a JSON string, received number' }],
    })
  })

  it('delegates validation errors from the inner schema', async () => {
    const result = await json(objectSchema)['~standard'].validate(
      '{"newUI":"yes","count":2}',
    )

    expect(result).toMatchObject({
      issues: [{ message: expect.stringContaining('boolean') }],
    })
  })

  it('parses JSON through createEnv getters', () => {
    vi.stubEnv('FEATURE_FLAGS', '{"newUI":true,"count":2}')

    const env = createEnv({
      server: {
        FEATURE_FLAGS: json(objectSchema),
      },
    })

    expect(env.server('FEATURE_FLAGS')).toEqual({ newUI: true, count: 2 })
  })
})
