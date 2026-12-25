import { defineConfig } from '@rslib/core'

// One ESM build that runs unchanged in Node (>= 22.12 can also require() it) and browsers:
// the library imports no Node built-ins. No CJS copy: smaller package, no dual-package hazard.
export default defineConfig({
  format: 'esm',
  // Generators, class fields, Symbol.*: nothing to down-level. A newer target gives identical output.
  syntax: 'es2022',
  source: {
    // Entry named after the source file so dist/result.js pairs with dist/result.d.ts.
    entry: { result: './src/result.ts' },
    tsconfigPath: './tsconfig.build.json',
    // The source has no decorators. The default decorator transform still rewrites every computed
    // class key (`[Symbol.iterator]`) into top-level helper calls, which bundlers cannot drop.
    decorators: { version: 'legacy' },
  },
  // Not web-only: the output is byte-identical to `target: 'node'`. 'web' is the stricter check,
  // it fails the build on a `node:` import, which 'node' would let through and break browsers.
  output: { target: 'web' },
  lib: [
    {
      // Default for libraries: dead-code elimination only. Readable stack traces;
      // the consumer's bundler minifies.
      dts: { bundle: false }, // declarations via tsgo (auto-detected for TypeScript 7)
    },
    {
      // Fully minified file for CDNs / <script type="module"> without a bundler.
      output: {
        filename: { js: '[name].min.js' },
        // Like `minify: true`, plus the extra passes. Three is where the output stops shrinking.
        minify: { jsOptions: { minimizerOptions: { compress: { passes: 3 }, mangle: true } } },
      },
    },
  ],
})
