import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { json, type StandardSchemaV1 } from '../src'
import { run } from '../src/cli/run'
import { z } from 'zod'

afterEach(() => {
  vi.unstubAllEnvs()
})

function createIo() {
  const logs: string[] = []
  const errors: string[] = []

  return {
    io: {
      log: (message: string) => logs.push(message),
      error: (message: string) => errors.push(message),
    },
    logs,
    errors,
  }
}

const options = {
  server: {
    DATABASE_URL: z.url(),
  },
  build: {
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string(),
  },
  clientRuntime: {
    RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string(),
  },
}

describe('next-env cli', () => {
  it('prints usage when no command is given', async () => {
    const { io, logs, errors } = createIo()

    await expect(run([], { io })).resolves.toBe(1)
    expect(logs).toEqual([])
    expect(errors).toEqual(['Usage: next-env <command>'])
  })

  it('rejects unknown commands', async () => {
    const { io, logs, errors } = createIo()

    await expect(run(['nope'], { io })).resolves.toBe(1)
    expect(logs).toEqual([])
    expect(errors).toEqual(['Unknown command: nope'])
  })

  it('returns 0 when the environment is valid', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://localhost:5432/db')
    vi.stubEnv('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', 'pk_test')
    vi.stubEnv('RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY', 'rpk_test')

    const { io, logs, errors } = createIo()

    const code = await run(['check'], {
      io,
      loadOptions: async () => options,
    })

    expect(code).toBe(0)
    expect(logs).toEqual(['Environment variables are valid.'])
    expect(errors).toEqual([])
  })

  it('reports every invalid variable across groups', async () => {
    vi.stubEnv('DATABASE_URL', 'not a url')

    const { io, logs, errors } = createIo()

    const code = await run(['check'], {
      io,
      loadOptions: async () => options,
    })

    expect(code).toBe(1)
    expect(logs).toEqual([])
    expect(errors).toEqual([
      'Invalid environment variables:',
      '  server.DATABASE_URL: Invalid URL',
      '  build.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: Invalid input: expected string, received undefined',
      '  clientRuntime.RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY: Invalid input: expected string, received undefined',
    ])
  })

  it('validates JSON values with json()', async () => {
    vi.stubEnv('FEATURE_FLAGS', '{"newUI":true}')

    const { io, logs, errors } = createIo()

    const code = await run(['check'], {
      io,
      loadOptions: async () => ({
        server: { FEATURE_FLAGS: json(z.object({ newUI: z.boolean() })) },
      }),
    })

    expect(code).toBe(0)
    expect(logs).toEqual(['Environment variables are valid.'])
    expect(errors).toEqual([])
  })

  it('rejects async validators', async () => {
    vi.stubEnv('KEY', 'value')

    const { io, logs, errors } = createIo()

    const asyncSchema: StandardSchemaV1 = {
      '~standard': {
        version: 1,
        vendor: 'test',
        validate: () => Promise.resolve({ value: 'parsed' }),
      },
    }

    const code = await run(['check'], {
      io,
      loadOptions: async () => ({ server: { KEY: asyncSchema } }),
    })

    expect(code).toBe(1)
    expect(logs).toEqual([])
    expect(errors).toEqual([
      'Async validators are not supported. Environment schemas must be synchronous.',
    ])
  })

  it('loads and validates env.ts', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://localhost:5432/db')

    const { io, logs, errors } = createIo()
    const cwd = fileURLToPath(new URL('./fixtures/valid', import.meta.url))

    const code = await run(['check'], { io, cwd })

    expect(code).toBe(0)
    expect(logs).toEqual(['Environment variables are valid.'])
    expect(errors).toEqual([])
  })

  it('fails when env.ts has no environment definition', async () => {
    const { io, logs, errors } = createIo()
    const cwd = fileURLToPath(new URL('./fixtures/empty', import.meta.url))

    const code = await run(['check'], { io, cwd })

    expect(code).toBe(1)
    expect(logs).toEqual([])
    expect(errors).toEqual(['No environment definition found in env.ts'])
  })

  it('fails when env.ts cannot be loaded', async () => {
    const { io, logs, errors } = createIo()
    const cwd = fileURLToPath(
      new URL('./fixtures/does-not-exist', import.meta.url),
    )

    const code = await run(['check'], { io, cwd })

    expect(code).toBe(1)
    expect(logs).toEqual([])
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('Failed to load env.ts')
  })
})
