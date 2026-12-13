# Contributing

`@strollby/next-env` provides typed, validated environment variables for Next.js.
You declare variables once in a root `env.ts` with any
[Standard Schema](https://standardschema.dev) validator, read them through scoped
getters (`env.server`, `env.client`, `env.runtime`), and optionally inject
`RUNTIME_PUBLIC_*` values at request time so one build can run in multiple
environments.

Under the hood:

- `src/standard-schema.ts` — the Standard Schema v1 interface (no validator shipped).
- `src/env/` — `createEnv`, typed getters, `validateEnv`.
- `src/runtime/` — collects `RUNTIME_PUBLIC_*` vars, builds the script, and renders it.
- `src/cli/` — the `next-env check` command.
- Built with tsdown; tested with Vitest (node + headless Chromium).

> Never put secrets in `RUNTIME_PUBLIC_*` variables — they are embedded in the
> HTML and readable by anyone. Use the `server` group with `env.server()`.

## Setup

```bash
git clone git@github.com:strollby/next-public-runtime-env.git
cd next-public-runtime-env
pnpm install
pnpm exec playwright install chromium
```

| Command            | Purpose                      |
| ------------------ | ---------------------------- |
| `pnpm test`        | Run tests (watch)            |
| `pnpm test -- run` | Run tests once               |
| `pnpm typecheck`   | `tsc --noEmit`               |
| `pnpm build`       | Build `dist/`                |
| `pnpm play`        | Start the Vite playground    |

## Workflow

1. Fork and branch from the default branch (e.g. `feat/enum-validator`).
2. Change `src/` and add tests in `tests/`.
3. Run `pnpm typecheck && pnpm test -- run && pnpm build`.
4. Open a PR explaining the problem and approach.

## Conventions

- Match existing style: single quotes, no semicolons, named exports, strict TS.
- No runtime dependencies; keep the package dependency-free.
- Use `vi.stubEnv()` and `vi.unstubAllEnvs()` when touching `process.env`.
- Tests: `*.test.ts` for node, `*.test.tsx` for browser; fixtures in
  `tests/fixtures/`.
- Commits use Conventional prefixes: `feat:`, `fix:`, `test:`, `docs:`.
- Never commit secrets or build artifacts (`dist/`, `node_modules/`).

## Adding things

- **Standard Schema validator:** any library implementing
  [Standard Schema](https://standardschema.dev) works out of the box. Add an
  interop test with that library in `tests/env.test.ts` to confirm.
- **CLI command:** add a `case` in `run()` (`src/cli/run.ts`) using the injected
  `io`/`loadOptions`, and cover it in `tests/cli.test.ts`.
- **Env group:** update `EnvOptions`, the getters, `validateEnv`, the CLI, types,
  tests, and README together.
