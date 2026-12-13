import {
  ValidationError,
  type ParseFailure,
  type ParseResult,
  type ParseSuccess,
  type Schema,
} from './types'

function success<T>(data: T): ParseSuccess<T> {
  return { success: true, data }
}

function failure(message: string): ParseFailure {
  return { success: false, error: new ValidationError([{ path: [], message }]) }
}

function createSchema<T>(check: (input: unknown) => ParseResult<T>): Schema<T> {
  return {
    safeParse: check,
    parse(input) {
      const result = check(input)
      if (!result.success) {
        throw result.error
      }
      return result.data
    },
  }
}

function received(input: unknown): string {
  if (input === null) {
    return 'null'
  }
  if (Array.isArray(input)) {
    return 'array'
  }
  return typeof input
}

function string(): Schema<string> {
  return createSchema((input) =>
    typeof input === 'string'
      ? success(input)
      : failure(`Expected string, received ${received(input)}`),
  )
}

function number(): Schema<number> {
  return createSchema((input) => {
    if (typeof input !== 'number') {
      return failure(`Expected number, received ${received(input)}`)
    }
    if (!Number.isFinite(input)) {
      return failure(`Expected a finite number, received ${input}`)
    }
    return success(input)
  })
}

function boolean(): Schema<boolean> {
  return createSchema((input) =>
    typeof input === 'boolean'
      ? success(input)
      : failure(`Expected boolean, received ${received(input)}`),
  )
}

function url(): Schema<string> {
  return createSchema((input) => {
    if (typeof input !== 'string') {
      return failure(`Expected URL string, received ${received(input)}`)
    }
    if (!URL.canParse(input)) {
      return failure(`Invalid URL, received ${JSON.stringify(input)}`)
    }
    return success(input)
  })
}

function enumSchema<const Values extends readonly (string | number)[]>(
  values: Values,
): Schema<Values[number]> {
  return createSchema((input) => {
    if ((values as readonly unknown[]).includes(input)) {
      return success(input as Values[number])
    }
    const expected = values.map((value) => JSON.stringify(value)).join(' | ')
    return failure(
      `Invalid enum value. Expected ${expected}, received ${JSON.stringify(input)}`,
    )
  })
}

export const v = {
  string,
  number,
  boolean,
  url,
  enum: enumSchema,
}

export const z = v

export { ValidationError } from './types'
export type {
  Infer,
  ParseFailure,
  ParseResult,
  ParseSuccess,
  Schema,
  ValidationIssue,
} from './types'
