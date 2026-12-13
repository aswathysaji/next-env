import type { EnvOptions } from '../env'

export interface CliIo {
  log(message: string): void
  error(message: string): void
}

export type LoadOptions = (io: CliIo) => Promise<EnvOptions | undefined>

export interface RunOptions {
  io?: CliIo
  cwd?: string
  loadOptions?: LoadOptions
}
