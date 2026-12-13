import { defineConfig } from 'tsdown'

export default defineConfig({
  platform: 'neutral',
  entry: ['src/index.ts', 'src/cli/index.ts'],
  deps: {
    neverBundle: [/^node:/],
  },
  dts: true,
  exports: {
    exclude: ['cli/index'],
  },
  // ...config options
})
