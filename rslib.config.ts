import { defineConfig } from '@rslib/core'

// One ESM build that runs unchanged in Node (>= 22.12 can also require() it) and browsers:
// the library imports no Node built-ins. No CJS copy: smaller package, no dual-package hazard.
const shared = {
  format: 'esm',
  syntax: 'es2022', // generators, class fields, Symbol.* - no down-levelling needed
  // Entry named after the source file so dist/result.js pairs with dist/result.d.ts.
  source: {
    entry: { result: './src/result.ts' },
    tsconfigPath: './tsconfig.build.json',
    // The source has no decorators. The default decorator transform still rewrites every computed
    // class key (`[Symbol.iterator]`) into top-level helper calls, which bundlers cannot drop.
    decorators: { version: 'legacy' },
  },
  output: { target: 'web' },
} as const

export default defineConfig({
  lib: [
    {
      ...shared,
      // Default for libraries: dead-code elimination only. Readable stack traces;
      // the consumer's bundler minifies.
      dts: { bundle: false }, // declarations via tsgo (auto-detected for TypeScript 7)
    },
    {
      ...shared,
      // Fully minified file for CDNs / <script type="module"> without a bundler.
      output: { ...shared.output, filename: { js: '[name].min.js' }, minify: true },
    },
  ],
})
