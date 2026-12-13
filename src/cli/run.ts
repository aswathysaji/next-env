import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

import {
  getEnvOptions,
  isEnv,
  validateEnv,
  type EnvOptions,
  type EnvValidationIssue,
} from '../env'

import type { CliIo, LoadOptions, RunOptions } from './types'

const defaultIo: CliIo = {
  log: (message) => console.log(message),
  error: (message) => console.error(message),
}

export async function run(
  argv: string[],
  options: RunOptions = {},
): Promise<number> {
  const io = options.io ?? defaultIo
  const cwd = options.cwd ?? process.cwd()
  const loadOptions =
    options.loadOptions ?? ((output: CliIo) => loadEnvFile(output, cwd))

  const { positionals } = parseArgs({ args: argv, allowPositionals: true })

  const [command] = positionals

  switch (command) {
    case 'check': {
      return check(io, loadOptions)
    }

    case undefined: {
      io.error('Usage: next-env <command>')
      return 1
    }

    default: {
      io.error(`Unknown command: ${command}`)
      return 1
    }
  }
}

async function check(io: CliIo, loadOptions: LoadOptions): Promise<number> {
  const options = await loadOptions(io)
  if (!options) {
    return 1
  }

  let issues: EnvValidationIssue[]
  try {
    issues = validateEnv(options)
  } catch (error) {
    io.error(errorMessage(error))
    return 1
  }

  if (issues.length > 0) {
    printIssues(issues, io)
    return 1
  }

  io.log('Environment variables are valid.')
  return 0
}

async function loadEnvFile(
  io: CliIo,
  cwd: string,
): Promise<EnvOptions | undefined> {
  const file = 'env.ts'
  const path = resolve(cwd, file)

  let module: Record<string, unknown>
  try {
    module = (await import(pathToFileURL(path).href)) as Record<string, unknown>
  } catch (error) {
    io.error(`Failed to load ${file}: ${errorMessage(error)}`)
    return undefined
  }

  for (const value of Object.values(module)) {
    if (isEnv(value)) {
      return getEnvOptions(value)
    }
  }

  io.error(`No environment definition found in ${file}`)
  return undefined
}

function printIssues(issues: EnvValidationIssue[], io: CliIo): void {
  io.error('Invalid environment variables:')
  for (const issue of issues) {
    io.error(`  ${issue.group}.${issue.key}: ${issue.message}`)
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
