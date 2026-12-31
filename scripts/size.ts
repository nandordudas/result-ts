// Size budget for the published files. Fails (exit 1) when a file exceeds its budget.
// Run after `pnpm build`.
import { readFileSync } from 'node:fs'
import { brotliCompressSync, gzipSync } from 'node:zlib'

const budgets = {
  // 1.4.0: setMessages (+~150 B; +~75 B minified).
  // 1.4.3: isResultJSON accepts a lone `{ ok }`, the JSON form of `ok()` (+~65 B with its comment; +~30 B minified),
  // and results compare and print correctly in Jest, Vitest and Chai (+~30 B; +~10 B minified).
  // 1.5.0: more errors keep their payload in `cause` (+~20 B; +~10 B minified).
  // 1.5.0: errors show a key, the English texts are only in /messages (-~135 B; -~125 B minified).
  // 1.5.0: `gen` finishes the cleanup when a `finally` block yields an Err (+~20 B; +~10 B minified).
  // 1.6.0: rollbackOnErr (+~125 B; +~75 B minified).
  // 1.9.0: gen and genAsync take the `this` of their body (+~27 B; +~13 B minified).
  // 1.10.3: a text function that throws no longer hides the error (+7 B; +6 B minified, within its budget).
  // 1.10.3: every attempt of rollbackOnErr starts clean (+3 B; +14 B minified).
  // 1.10.4: nor does one that returns what cannot become a string, such as a symbol (+8 B; +9 B minified).
  'dist/result.js': 2_488, // gzip bytes
  // 1.2.0: ResultPromise + taggedBy (+~200 B), and the complexity lint rule splitting all() (+~10 B).
  // 1.3.0: hardening for untrusted input: own-key checks in all(record), matchTag and isResultJSON,
  // `this` forwarding in wrap, a never-throwing default mapper, quoted tags in errors (+~60 B).
  // 1.3.x: ResultPromise.inspect / inspectErr await async callbacks (no unhandled rejection), own `ok` in isResultJSON (+~30 B).
  // 1.4.0: setMessages, see above. 1.4.3: isResultJSON, see above. 1.5.0, 1.6.0, 1.9.0, 1.10.3 and 1.10.4: see above.
  'dist/result.min.js': 1_799,
  // 1.11.0: the /mini entry.
  'dist/mini.js': 619,
} as const

/** Bytes as kB with two decimals. */
const kb = (n: number) => `${(n / 1_024).toFixed(2)} kB`
let failed = false

for (const [file, budget] of Object.entries(budgets)) {
  const source = readFileSync(file)
  const gzip = gzipSync(source, { level: 9 }).length
  const brotli = brotliCompressSync(source).length
  const ok = gzip <= budget
  failed ||= !ok
  console.log(
    `${ok ? '✓' : '✗'} ${file.padEnd(20)} raw ${kb(source.length).padStart(9)}  gzip ${kb(gzip).padStart(9)}  brotli ${kb(brotli).padStart(9)}  (budget ${kb(budget)} gzip)`,
  )
}

if (failed) process.exitCode = 1
