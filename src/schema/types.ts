export interface ValidationIssue {
  path: PropertyKey[]
  message: string
}

export class ValidationError extends Error {
  readonly issues: ValidationIssue[]

  constructor(issues: ValidationIssue[]) {
    super(issues.map((issue) => issue.message).join('; '))
    this.name = 'ValidationError'
    this.issues = issues
  }
}

export type ParseSuccess<T> = { success: true; data: T }
export type ParseFailure = { success: false; error: ValidationError }
export type ParseResult<T> = ParseSuccess<T> | ParseFailure

export interface Schema<T> {
  parse(input: unknown): T
  safeParse(input: unknown): ParseResult<T>
}

export type Infer<T extends Schema<unknown>> = T extends Schema<infer Output>
  ? Output
  : never
