---
layout: home
title: result-ts
titleTemplate: Typed Result for TypeScript

hero:
  name: result-ts
  text: Errors you can see in the type
  tagline: A typed <code>Result&lt;T, E&gt;</code> for TypeScript - generator do-notation, <code>using</code> / <code>await using</code> cleanup, exhaustive tagged errors. 1.7 kB, no dependencies.
  image:
    src: /logo.svg
    alt: result-ts
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: Why Result?
      link: /guide/why
    - theme: alt
      text: GitHub
      link: https://github.com/nandordudas/result-ts

features:
  - icon: 🧾
    title: Failures in the signature
    details: Expected failures are typed <code>Err</code> values. The compiler shows every caller what can go wrong - no more reading implementations to find the throws.
  - icon: ⏩
    title: Do-notation with <code>yield*</code>
    details: <code>Result.gen</code> reads like straight-line code. Each <code>yield*</code> unwraps an <code>Ok</code> or exits early with the first <code>Err</code>, like Rust's <code>?</code> operator.
  - icon: 🧹
    title: Cleanup that always runs
    details: An early <code>Err</code> closes the generator, so <code>using</code> / <code>await using</code> resources are disposed and transactions roll back before the <code>Err</code> is returned.
  - icon: 🏷️
    title: Exhaustive tagged errors
    details: <code>matchTag</code> needs a handler per variant; <code>catchTag</code> recovers one and removes it from the type. Adding a variant becomes a compile error.
  - icon: 📦
    title: Small and portable
    details: One ESM file for Node ≥ 22 and every ES2022 browser. 1.7 kB min+gzip, no dependencies, npm provenance on every release.
  - icon: ⚖️
    title: An honest cost
    details: A few percent on the happy path, faster than throw/catch once a few percent of calls fail (no stack traces), and ~280 ns per <code>Result.gen</code> call - for errors the compiler checks.
    link: /reference/cost-benefit
    linkText: See the measurements
---

<div class="home-section">

## The whole idea in one picture

Throwing code goes through interop helpers, your own functions return `ok` / `err`, and every value ends up handled - or crosses a JSON / worker boundary as a plain object.

<ArchifyDiagram name="result-flow" title="How a value becomes a handled Result" :height="380" />

## Thirty seconds of code

<<< @/snippets/getting-started.ts#parse

<<< @/snippets/getting-started.ts#use

</div>
