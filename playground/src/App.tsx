import { useEffect, useState } from 'react'
import { createEnv } from '../../src/env'
import { getRuntimeEnvScript } from '../../src/runtime'
import { z, type Schema } from '../../src/schema'

const validatorNames = ['string', 'number', 'boolean', 'url', 'enum'] as const

type ValidatorName = (typeof validatorNames)[number]

const validators: Record<ValidatorName, Schema<unknown>> = {
  string: z.string(),
  number: z.number(),
  boolean: z.boolean(),
  url: z.url(),
  enum: z.enum(['development', 'staging', 'production']),
}

const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
  },
  build: {
    NEXT_PUBLIC_APP_NAME: z.string(),
  },
  clientRuntime: {
    RUNTIME_PUBLIC_REGION: z.string(),
    RUNTIME_PUBLIC_API_URL: z.url(),
  },
})

const initialRuntimeEnv = {
  RUNTIME_PUBLIC_REGION: 'eu-west-1',
  RUNTIME_PUBLIC_API_URL: 'https://api.example.com',
}

type RuntimeEnv = typeof initialRuntimeEnv

function injectRuntimeEnv(values: RuntimeEnv): string {
  new Function(getRuntimeEnvScript(values))()

  return new Date().toLocaleTimeString()
}

export function App() {
  const [validatorName, setValidatorName] = useState<ValidatorName>('string')
  const [input, setInput] = useState('hello')
  const [runtimeEnv, setRuntimeEnv] = useState<RuntimeEnv>(initialRuntimeEnv)
  const [injectedAt, setInjectedAt] = useState<string | null>(null)

  useEffect(() => {
    setInjectedAt(injectRuntimeEnv(initialRuntimeEnv))
  }, [])

  const result = validators[validatorName].safeParse(input)
  const script = getRuntimeEnvScript(runtimeEnv)

  const runtimeValues = {
    RUNTIME_PUBLIC_REGION: env.runtime('RUNTIME_PUBLIC_REGION'),
    RUNTIME_PUBLIC_API_URL: env.runtime('RUNTIME_PUBLIC_API_URL'),
  }

  return (
    <main className="playground">
      <header>
        <h1>@strollby/next-env</h1>
        <p>
          Runtime environment variables and schema validation for Next.js.
        </p>
      </header>

      <section className="card">
        <h2>Validator playground</h2>
        <p className="hint">
          Input is a string, so <code>number</code> and <code>boolean</code>{' '}
          validators will reject it.
        </p>

        <div className="row">
          <label>
            Validator
            <select
              value={validatorName}
              onChange={(event) =>
                setValidatorName(event.target.value as ValidatorName)
              }
            >
              {validatorNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <label className="grow">
            Value
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
            />
          </label>
        </div>

        <pre
          className={result.success ? 'result success' : 'result failure'}
        >
          {result.success
            ? JSON.stringify({ success: true, data: result.data }, null, 2)
            : JSON.stringify(
                {
                  success: false,
                  error: result.error.message,
                },
                null,
                2,
              )}
        </pre>
      </section>

      <section className="card">
        <h2>Runtime public env</h2>
        <p className="hint">
          These values are injected into <code>window</code> with{' '}
          <code>getRuntimeEnvScript()</code>. In Next.js,{' '}
          <code>RuntimeEnvScript</code> does this on the server.
        </p>

        <div className="env-inputs">
          {Object.entries(runtimeEnv).map(([key, value]) => (
            <label key={key}>
              {key}
              <input
                value={value}
                onChange={(event) =>
                  setRuntimeEnv((current) => ({
                    ...current,
                    [key]: event.target.value,
                  }))
                }
              />
            </label>
          ))}
        </div>

        <div className="actions">
          <button
            type="button"
            onClick={() => setInjectedAt(injectRuntimeEnv(runtimeEnv))}
          >
            Inject into window
          </button>
          {injectedAt ? <span>Injected at {injectedAt}</span> : null}
        </div>

        <h3>Generated script</h3>
        <pre className="result">{script}</pre>

        <h3>Read through env.runtime()</h3>
        <pre className="result">
          {JSON.stringify(runtimeValues, null, 2)}
        </pre>

        <p className="hint">
          In the browser, <code>env.runtime()</code> reads{' '}
          <code>window[key]</code>. On the server it reads{' '}
          <code>process.env</code>.
        </p>
      </section>
    </main>
  )
}
