---
title: Dobó kód becsomagolása Result-ba
info: Kísérleti diasor a @nandordudas/result-ts-hez
theme: default
routerMode: hash
colorSchema: dark
transition: slide-left
mdc: true
---

# Dobó kód becsomagolása

<span class="opacity-70">`Result.try` és `Result.fromAsync`, lépésről lépésre</span>

<div class="abs-br m-6 text-sm opacity-50">KÍSÉRLETI · @nandordudas/result-ts</div>

---

# Egy függvény, ami dobhat

````md magic-move {lines: false}
```ts
const config = JSON.parse(text)
// config: any
```

```ts
const config = JSON.parse('{oops')
// 💥 throws SyntaxError: the next line never runs
```

```ts
let config
try {
  config = JSON.parse(text)
} catch (error) {
  config = { port: 3000 }
}
// remember this at every call; `error` is unknown
```
````

<v-click>

A típus (`any`) nem árulja el, hogy elbukhat. Semmi nem emlékeztet az elkapásra.

</v-click>

---

# Csomagold be egyszer

````md magic-move {lines: false}
```ts
const config = JSON.parse(text)
```

```ts
const config = Result.try(() => JSON.parse(text) as Config)
// config: Result<Config, Error>
```

```ts
const config = Result.try(
  () => JSON.parse(text) as Config,
  (thrown): ConfigError => {
    if (thrown instanceof SyntaxError) return { type: 'InvalidJson' }
    throw thrown // a bug, not an expected failure
  },
)
// config: Result<Config, ConfigError>
```
````

<div class="grid grid-cols-2 gap-4 mt-6">
  <div v-click class="box ok"><b>Ok</b> <code>{ port: 8080 }</code><br><small>visszatért</small></div>
  <div v-click class="box err"><b>Err</b> <code>{ type: 'InvalidJson' }</code><br><small>SyntaxError-t dobott</small></div>
</div>

<style>
.box { padding: 0.8rem 1rem; border-radius: 10px; border: 2px solid; }
.ok { border-color: #10b981; background: #10b98122; }
.err { border-color: #f43f5e; background: #f43f5e22; }
</style>

---

# Mit ad a doboz?

<div class="grid grid-cols-2 gap-x-10 gap-y-3 mt-4">
  <div v-click><b>Átalakítás</b><br><code>.map()</code> <code>.mapErr()</code><br><small class="opacity-70">az értéket vagy a hibát alakítja, csak a saját oldalán</small></div>
  <div v-click><b>Folytatás</b><br><code>.andThen()</code> <code>.orElse()</code><br><small class="opacity-70">újabb lépés, ami elbukhat, vagy B-terv</small></div>
  <div v-click><b>Kivétel</b><br><code>.unwrapOr()</code> <code>.match()</code><br><small class="opacity-70">tartalékkal, vagy mindkét kimenetet kezelve</small></div>
  <div v-click><b>Megnézés</b><br><code>.ok</code> <code>.inspectErr()</code><br><small class="opacity-70">melyik eset áll fenn, belenézés naplózáshoz</small></div>
  <div v-click><b>Továbbküldés</b><br><code>.toJSON()</code><br><small class="opacity-70">sima adat HTTP-hez, workerhez, tároláshoz</small></div>
  <div v-click class="opacity-70"><b>A nyers értéknek</b><br>egyik sem volt: használod, és reméled</div>
</div>

---

# Az eszközök egyenként

````md magic-move {lines: false}
```ts
const port = config.map(c => c.port)
// Ok(8080)  ·  Err({ type: 'InvalidJson' })
```

```ts
const port = config.andThen(c => (c.port > 0 ? ok(c.port) : err({ type: 'BadPort' })))
// the first failure wins, later steps are skipped
```

```ts
const port = config.map(c => c.port).unwrapOr(3000)
// 8080  ·  3000
```

```ts
const message = config.match({
  ok: c => `listening on ${c.port}`,
  err: e => `using defaults (${e.type})`,
})
// 'listening on 8080'  ·  'using defaults (InvalidJson)'
```
````

---

# Aszinkron: `Result.fromAsync`

````md magic-move {lines: false}
```ts
const config = await loadJson('/config.json')
// rejects when offline or when the body is broken
```

```ts
const config = await Result.fromAsync(() => loadJson('/config.json') as Promise<Config>)
// config: Result<Config, Error>, never rejects
```

```ts
const config = await Result.fromAsync(
  () => loadJson('/config.json') as Promise<Config>,
  (thrown): ConfigError => {
    if (thrown instanceof TypeError) return { type: 'Network' }
    if (thrown instanceof SyntaxError) return { type: 'InvalidJson' }
    throw thrown // a bug, not an expected failure
  },
)
// config: Result<Config, ConfigError>
```
````

<v-click>

A `Result.try` nem vár: aszinkron függvényre `Ok(promise)`-t ad vissza. Aszinkron kódhoz a `fromAsync` kell.

</v-click>

---

layout: center
class: text-center
---

# Csomagold be egyszer, a határon

Utána a kód többi része olyan értékekkel dolgozik, amelyek elárulják, hogy elbukhatnak-e.

<div class="mt-6 text-sm opacity-60">nandordudas.github.io/result-ts/hu/</div>
