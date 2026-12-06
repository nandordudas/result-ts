# Gyűjtemények

A `Result.all` sok resultból egyet csinál. Az első `Err` nyer; különben minden értéket megkapsz, **a bemenet alakjában**.

## A tuple-ök pozíciónként megtartják a típust

<<< @/snippets/collections.ts#tuple

A tömbliterál tuple-ként következtetődik ki (az `all` típusparamétere `const`), így minden pozíció megtartja a saját típusát. Üres bemenetre az eredmény `Ok([])` (rekordnál `Ok({})`).

## A rekordok megtartják a kulcsokat

<<< @/snippets/collections.ts#record{2-5}

Ideális több mező egy lépésben, típusos objektummá validálásához. A kulcsok egy egyszerű objektum saját tulajdonságai lesznek, így egy nem megbízható bemenetből jövő `__proto__` kulcs kulcs marad, és nem cserélheti le a prototípust.

## Bármilyen iterálható

<<< @/snippets/collections.ts#iterable

Működik tömbökkel, halmazokkal, generátorokkal és iterátorsegédekkel. Az iterálás az első `Err`-nél megáll - a lusta iterátorokat nem fogyasztja tovább.

## Minden hiba összegyűjtése

A `Result.all` az első hibánál megáll. Az űrlapok általában **minden** problémát egyszerre akarnak látni:

<<< @/snippets/collections.ts#collect{3}

Az [űrlapvalidálás recept](/hu/recipes/forms) mindkét stílust bemutatja egymás mellett.
