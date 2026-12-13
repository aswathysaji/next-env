const envSchema = Symbol.for('@strollby/next-env/env-schema')

const stringSchema = {
  '~standard': {
    version: 1,
    vendor: 'fixture',
    validate(value) {
      return typeof value === 'string'
        ? { value }
        : { issues: [{ message: `Expected string, received ${typeof value}` }] }
    },
  },
}

export const env = {
  [envSchema]: {
    server: {
      DATABASE_URL: stringSchema,
    },
  },
}
