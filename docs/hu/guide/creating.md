# Resultok létrehozása

## `ok` és `err`

<<< @/snippets/creating.ts#basics

Az `err` `as const` nélkül is megtartja a literál típusokat (`'timeout'`, nem `string`), így a címkézett hibák pontosak maradnak.

## Címkézett hibák

`Error` példányok helyett használj egyszerű objektumokat literál `type` mezővel:

<<< @/snippets/creating.ts#tagged{1,5}

|                                      | Címkézett objektum | `Error` példány                                                                     |
| ------------------------------------ | ------------------ | ----------------------------------------------------------------------------------- |
| Kimerítő `matchTag` / `catchTag`     | ✅                 | ❌                                                                                  |
| Költség                              | két kis objektum   | stack trace-t rögzít (~30× lassabb, lásd [Teljesítmény](/hu/reference/performance)) |
| `JSON.stringify`                     | a teljes tartalom  | `{}` - az üzenet és a mezők elvesznek                                               |
| Átmegy workereken / `postMessage`-en | ✅                 | részben                                                                             |

Az `Error`-t tartsd meg a programhibáknak - azoknak, amiket dobsz.

## Annotáld az exportált függvényeket

<<< @/snippets/creating.ts#annotate{2}

A típuskövetkeztetés működik, de egy explicit visszatérési típus stabil, átnézhető szerződéssé teszi a hibauniont - egy új hibamód látható szignatúra-változás lesz.

## A `Result` típus _és_ érték

```ts
import { Result } from '@nandordudas/result-ts'

function f(): Result<number, string> {
  /* … */
} // the type
Result.gen(function* () {
  /* … */
}) // the namespace of helpers
```

Az `Ok` és az `Err` osztályok, így az `instanceof` is működik - még duplikált telepítések között is (lásd [Asszerciók és őrök](./assertions)).
