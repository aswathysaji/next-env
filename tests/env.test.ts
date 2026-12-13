import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import {
  createEnv,
  EnvValidationError,
  validateEnv,
  type StandardSchemaV1,
} from '../src'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

/** A tiny hand-rolled Standard Schema validator with deterministic messages. */
function schema<T>(
  check: (value: unknown) => string | undefined,
): StandardSchemaV1<T> {
  return {
    '~standard': {
      version: 1,
      vendor: 'test',
      validate(value) {
        const message = check(value)
        return message ? { issues: [{ message }] } : { value: value as T }
      },
    },
  }
}

describe('createEnv()', () => {
  it('reads values from process.env through each getter', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://localhost:5432/db')
    vi.stubEnv('PORT', '3000')
    vi.stubEnv('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', 'pk_test_public')
    vi.stubEnv('RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY', 'rpk_test_public')

    const env = createEnv({
      server: {
        DATABASE_URL: z.url(),
        PORT: z.string(),
      },
      build: {
        NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string(),
      },
      clientRuntime: {
        RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string(),
      },
    })

    expect(env.server('DATABASE_URL')).toBe('postgres://localhost:5432/db')
    expect(env.server('PORT')).toBe('3000')
    expect(env.client('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY')).toBe(
      'pk_test_public',
    )
    expect(env.runtime('RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY')).toBe(
      'rpk_test_public',
    )
  })

  it('returns undefined for unset variables', () => {
    delete process.env.MISSING_ENV_VAR

    const env = createEnv({
      server: {
        MISSING_ENV_VAR: z.string(),
      },
    })

    expect(env.server('MISSING_ENV_VAR')).toBeUndefined()
  })

  it('reads runtime variables from window when window is defined', () => {
    vi.stubGlobal('window', {
      RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY: 'from-window',
    })
    vi.stubEnv('RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY', 'from-process')

    const env = createEnv({
      clientRuntime: {
        RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string(),
      },
    })

    expect(env.runtime('RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY')).toBe(
      'from-window',
    )
  })

  it('reads runtime variables from process.env when window is undefined', () => {
    vi.stubEnv('RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY', 'from-process')

    const env = createEnv({
      clientRuntime: {
        RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string(),
      },
    })

    expect(env.runtime('RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY')).toBe(
      'from-process',
    )
  })

  it('parses and coerces values through the validator', () => {
    vi.stubEnv('PORT', '3000')

    const env = createEnv({
      server: {
        PORT: z.coerce.number(),
      },
    })

    expect(env.server('PORT')).toBe(3000)
  })

  it('throws EnvValidationError when a present value is invalid', () => {
    vi.stubEnv('PORT', 'not-a-number')

    const env = createEnv({
      server: {
        PORT: z.number(),
      },
    })

    expect(() => env.server('PORT')).toThrow(EnvValidationError)
    expect(() => env.server('PORT')).toThrow(
      'Invalid value for PORT: Invalid input: expected number, received string',
    )
  })

  it('rejects async validators in synchronous getters', () => {
    vi.stubEnv('KEY', 'value')

    const asyncSchema: StandardSchemaV1 = {
      '~standard': {
        version: 1,
        vendor: 'test',
        validate: () => Promise.resolve({ value: 'parsed' }),
      },
    }

    const env = createEnv({
      server: {
        KEY: asyncSchema,
      },
    })

    expect(() => env.server('KEY')).toThrow(/Async validators/)
  })
})

describe('validateEnv()', () => {
  const options = {
    server: {
      DATABASE_URL: schema<string>((value) => {
        if (typeof value !== 'string' || !URL.canParse(value)) {
          return 'Invalid DATABASE_URL'
        }
        return undefined
      }),
      OPEN_AI_API_KEY: schema<string>((value) =>
        typeof value === 'string' ? undefined : 'Missing OPEN_AI_API_KEY',
      ),
    },
    build: {
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: schema<string>((value) =>
        typeof value === 'string' ? undefined : 'Missing publishable key',
      ),
    },
    clientRuntime: {
      RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY: schema<string>((value) =>
        typeof value === 'string' ? undefined : 'Missing runtime key',
      ),
    },
  }

  it('returns no issues when every variable is valid', () => {
    const issues = validateEnv(options, {
      DATABASE_URL: 'postgres://localhost:5432/db',
      OPEN_AI_API_KEY: 'sk-test',
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test',
      RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY: 'rpk_test',
    })

    expect(issues).toEqual([])
  })

  it('collects issues from every group', () => {
    const issues = validateEnv(options, {})

    expect(issues).toEqual([
      {
        group: 'server',
        key: 'DATABASE_URL',
        message: 'Invalid DATABASE_URL',
      },
      {
        group: 'server',
        key: 'OPEN_AI_API_KEY',
        message: 'Missing OPEN_AI_API_KEY',
      },
      {
        group: 'build',
        key: 'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY',
        message: 'Missing publishable key',
      },
      {
        group: 'clientRuntime',
        key: 'RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY',
        message: 'Missing runtime key',
      },
    ])
  })

  it('reports invalid values', () => {
    const issues = validateEnv(options, {
      DATABASE_URL: 'not a url',
      OPEN_AI_API_KEY: 'sk-test',
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test',
      RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY: 'rpk_test',
    })

    expect(issues).toEqual([
      {
        group: 'server',
        key: 'DATABASE_URL',
        message: 'Invalid DATABASE_URL',
      },
    ])
  })

  it('validates with a real Standard Schema library (Zod)', () => {
    const issues = validateEnv(
      {
        server: { PORT: z.number(), DATABASE_URL: z.url() },
      },
      {
        PORT: 'not-a-number',
        DATABASE_URL: 'postgres://localhost:5432/db',
      },
    )

    expect(issues).toEqual([
      {
        group: 'server',
        key: 'PORT',
        message: 'Invalid input: expected number, received string',
      },
    ])
  })

  it('rejects async validators', () => {
    const asyncSchema: StandardSchemaV1 = {
      '~standard': {
        version: 1,
        vendor: 'test',
        validate: () => Promise.resolve({ value: 'parsed' }),
      },
    }

    expect(() =>
      validateEnv({ server: { KEY: asyncSchema } }, { KEY: 'value' }),
    ).toThrow(/Async validators/)
  })
})
