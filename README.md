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

You also need a [Standard Schema](https://standardschema.dev) validator of your
choice (for example `zod`, `valibot`, or `arktype`). It is not bundled or
required by `@strollby/next-env`.

## Getting started

### 1. Create `env.ts`

Create a root-level `env.ts`:

```ts
// env.ts
import { createEnv, json } from '@strollby/next-env'
import { z } from 'zod'

export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    OPEN_AI_API_KEY: z.string(),
    // Coercions apply: env.server('PORT') returns a number
    PORT: z.coerce.number(),
    // Parses the JSON string, then validates the parsed value
    FEATURE_FLAGS: json(z.object({ newUI: z.boolean() })),
    // Transforms first, then validates the result with .pipe()
    ALLOWED_ORIGINS: z
      .string()
      .transform((value) => value.split(','))
      .pipe(z.array(z.url())),
  },
  build: {
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string(),
  },
  clientRuntime: {
    RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string(),
  },
})
```

Schemas can do everything your validator supports: plain types, coercions
(`z.coerce.number()`), transforms with `.pipe()`, and the `json()` helper for
JSON-shaped values. See [Validators](#validators) and [JSON values](#json-values)
for details.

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
  server.DATABASE_URL: Invalid URL
  clientRuntime.RUNTIME_PUBLIC_CLERK_PUBLISHABLE_KEY: Invalid input: expected string, received undefined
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

Getters validate and parse each value through its schema on read, so transforms
and coercions apply — `env.server('PORT')` for `z.coerce.number()` returns a real
`number`. They return `undefined` when a variable is not set and throw an
`EnvValidationError` when a set value fails validation. Use `env.runtime()` for
values that must be available in the browser.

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

`@strollby/next-env` does not ship a validator. Instead, it accepts any library
that implements the [Standard Schema](https://standardschema.dev) interface —
Zod, Valibot, ArkType, and more. Install the validator of your choice alongside
this package:

```bash
npm install @strollby/next-env zod
# or: valibot, arktype, ...
```

Then use its schemas directly in `env.ts`:

```ts
// env.ts
import { createEnv } from '@strollby/next-env'
import { z } from 'zod'

export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    OPEN_AI_API_KEY: z.string(),
  },
})
```

Because validation goes through Standard Schema, you get the full power of your
validator — transforms, coercions, and custom refinements:

```ts
import { z } from 'zod'

server: {
  PORT: z.coerce.number(),
  NODE_ENV: z.enum(['development', 'test', 'production']),
}
```

Getter return types are inferred from the validator's output type, so
`env.server('PORT')` is `number | undefined` for `z.coerce.number()`.

### JSON values

Environment variables are strings, so object and array schemas do not parse JSON
automatically. Use the `json()` helper to parse the string and then validate the
result:

```ts
import { createEnv, json } from '@strollby/next-env'
import { z } from 'zod'

export const env = createEnv({
  server: {
    FEATURE_FLAGS: json(z.object({ newUI: z.boolean() })),
  },
})
```

`env.server('FEATURE_FLAGS')` returns the typed object (`{ newUI: boolean } |
undefined`). You can achieve the same with a transform, but `json()` is more
concise:

```ts
FEATURE_FLAGS: z
  .string()
  .transform((value) => JSON.parse(value) as unknown)
  .pipe(z.object({ newUI: z.boolean() }))
```

`.pipe()` keeps the output type of the schema it pipes into, so the getter is
still `{ newUI: boolean } | undefined` - the `string` input type does not leak
through.

> Environment schemas must be synchronous. Async validators are rejected by both
> the getters and `next-env check`.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for local setup, workflow, and
conventions.

## License

MIT
