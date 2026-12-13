# @strollby/next-env

Runtime environment variables and schema validation for Next.js.

`@strollby/next-env` lets you:

- Define and validate environment variables in a single root-level `env.ts`.
- Read values with typed getters for server, build-time, and runtime scopes.
- Inject `RUNTIME_PUBLIC_*` variables into the browser at request time, so the
  same build can run in multiple environments.

> [!WARNING]
> Every variable prefixed with `RUNTIME_PUBLIC_` is written into the page HTML
> and is readable by anyone who can load your app.
>
> **Never put secrets in `RUNTIME_PUBLIC_*` variables.** API keys, tokens,
> database URLs, private signing keys, and credentials belong in the `server`
> group and must only be read with `env.server()`.
>
> The `RUNTIME_PUBLIC_` prefix is for public configuration only, such as public
> keys, feature flags, regions, or CDN URLs.

## Installation

```bash
npm install @strollby/next-env
```

Peer dependencies:

- `next` >= 15
- `react` ^19.2.0
- `react-dom` ^19.2.0

## Getting started

### 1. Create `env.ts`

Create a root-level `env.ts`:

```ts
// env.ts
import { createEnv, z } from '@strollby/next-env'

export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    OPEN_AI_API_KEY: z.string(),
  },
  build: {
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string(),
  },
  clientRuntime: {
    RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string(),
  },
})
```

Each group maps to a getter:

| Group           | Getter             | Scope                                    |
| --------------- | ------------------ | ---------------------------------------- |
| `server`        | `env.server(key)`  | Server only                              |
| `build`         | `env.client(key)`  | Build-time/public values                 |
| `clientRuntime` | `env.runtime(key)` | Server and browser runtime values        |

Only keys declared in a group can be passed to that group's getter, and the
return type is inferred from the validator.

### 2. Validate with the CLI

`next-env check` reads `env.ts` from the current working directory and validates
every declared variable against `process.env`.

```bash
npx @strollby/next-env check
```

Example output when a variable is invalid:

```text
Invalid environment variables:
  server.DATABASE_URL: Invalid URL, received "not a url"
  clientRuntime.RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY: Expected string, received undefined
```

The command exits with code `1` when any variable is invalid and prints
`Environment variables are valid.` on success. Add it to CI or your pre-build
step:

```json
{
  "scripts": {
    "env:check": "next-env check",
    "build": "npm run env:check && next build"
  }
}
```

### 3. Read variables

```ts
import { env } from './env'

// Server only
const databaseUrl = env.server('DATABASE_URL')

// Build-time/public value
const publishableKey = env.client('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY')

// Server: process.env, browser: value injected by RuntimeEnvScript
const runtimeKey = env.runtime('RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY')
```

Getters return the typed value, or `undefined` when the variable is not set. Use
`env.runtime()` for values that must be available in the browser.

### 4. Inject runtime public variables

Render `RuntimeEnvScript` in your root layout so runtime values are available
before the client hydrates:

```tsx
// app/layout.tsx
import { RuntimeEnvScript } from '@strollby/next-env'

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <head>
        <RuntimeEnvScript />
      </head>
      <body>{children}</body>
    </html>
  )
}
```

`RuntimeEnvScript` makes every `RUNTIME_PUBLIC_*` value available on `window`
before the client hydrates. It is a server component, so use it in a server
layout, not inside a client component.

#### Content Security Policy

Pass a nonce when your app uses CSP:

```tsx
<RuntimeEnvScript nonce={nonce} />
```

#### Plain script tag

If you do not want `next/script`, render a regular `<script>` tag instead:

```tsx
<RuntimeEnvScript disableNextScript />
```

You can also override the Next.js script props:

```tsx
<RuntimeEnvScript nextScriptProps={{ strategy: 'afterInteractive', id: 'env' }} />
```

## Validators

Import `v` or its alias `z`:

```ts
import { v, z } from '@strollby/next-env'
```

| Validator            | Output                | Notes                              |
| -------------------- | --------------------- | ---------------------------------- |
| `z.string()`         | `string`              | Accepts any string                 |
| `z.number()`         | `number`              | Rejects `NaN` and `Infinity`       |
| `z.boolean()`        | `boolean`             | Accepts only `true` or `false`     |
| `z.url()`            | `string`              | Requires an absolute, parseable URL |
| `z.enum([...])`      | union of values       | Values must be strings or numbers  |

Every validator exposes:

```ts
schema.parse(value) // Returns the value or throws ValidationError
schema.safeParse(value) // Returns { success, data } or { success, error }
```

```ts
import { z, ValidationError } from '@strollby/next-env'

z.string().parse('hello') // 'hello'

const result = z.url().safeParse('not a url')
if (!result.success) {
  console.log(result.error.issues) // [{ path: [], message: 'Invalid URL, received "not a url"' }]
}
```

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for local setup, workflow, and
conventions.

## License

MIT
