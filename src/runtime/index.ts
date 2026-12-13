export const RUNTIME_PUBLIC_PREFIX = 'RUNTIME_PUBLIC_'

export function getRuntimePublicEnv(
  source: Record<string, string | undefined> = process.env,
): Record<string, string> {
  const env: Record<string, string> = {}

  for (const [key, value] of Object.entries(source)) {
    if (key.startsWith(RUNTIME_PUBLIC_PREFIX) && value !== undefined) {
      env[key] = value
    }
  }

  return env
}

function toScriptValue(value: string): string {
  return JSON.stringify(value).replaceAll('<', '\\u003c')
}

export function getRuntimeEnvScript(
  env: Record<string, string> = getRuntimePublicEnv(),
): string {
  return Object.entries(env)
    .map(([key, value]) => `window[${toScriptValue(key)}]=${toScriptValue(value)};`)
    .join('')
}
