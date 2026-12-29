---
description: 'Checking that an email is free does not keep it free. A signup in three layers, where each layer adds its own failures and the last one answers all of them.'
author: Nandor Dudas
date: '2027-01-12'
cover: /blog/signup.svg
recipe: forms
---

# Is this email still free?

Every signup has these lines somewhere:

```ts
if (await repo.emailExists(email)) throw new Error('Email taken')
await repo.insert({ email, password })
```

They look careful, and they have a gap. Between the question and the insert, another request can ask the same question and get the same answer. A double click on a slow connection is enough.

<DocsVideo name="signup-race" title="Two signups with the same email both find it free. Without a unique index both are stored, with one the second insert is refused." />

There is a second problem. The function throws an `Error` for a taken email, and the database driver throws one when the connection is gone. The code that has to answer the browser sees two exceptions and must find out which one deserves a "409 Conflict" and which one a "503 Service Unavailable".

The [form recipe](/recipes/forms) builds the signup in three layers. Each one adds the failures that it knows about.

## First layer: is the input usable?

Each field has a function that returns the clean value or an `InvalidField`. What to do with several bad fields is a decision of its own, so there are two ways to put them together:

<<< @/../examples/signup.ts#validation{10,15-16}

`Result.all` stops at the first bad field, which is all an API client needs. Somebody in front of a form wants to see every problem at once, and not one per attempt. The rules exist only once.

## Second layer: can we store it?

<<< @/../examples/signup.ts#service{6,8-9}

The check is still there, but it has another job now. It saves an insert in the usual case, and nothing depends on it. **The insert decides.** The database has a unique index on the email, and the repository returns `undefined` when the index refuses the row. Both ways lead to the same `EmailTaken`, so nobody further up has to know that there was a race.

A repository that rejects is a different matter: the database is down, or the query is broken. `fromAsync` turns that into `Unavailable` and keeps the cause.

Look at what is not written here: the error type. TypeScript collects it from the body: `InvalidField`, `EmailTaken` or `Unavailable`.

## Third layer: what do we answer?

<<< @/../examples/signup.ts#controller{9-11,12}

One line per failure, and the list is complete. If the service learns a new way to fail, such as a blocked domain, this function stops compiling until somebody has chosen a status code.

The cause of `Unavailable` goes to the log and not into the response. A message from a database can contain table names or somebody's data.

## What it does not do

- **It needs the unique index.** Without it, the insert accepts both rows, and no code in the service can prevent that reliably.
- **It tells a stranger that an email is registered.** A 409 answers that question for anybody who asks. If this matters for your service, answer the same in both cases and send the rest by mail.
- **It does not hash the password.** The example hands it to the repository as it is. Hash it before you store it, with an algorithm made for passwords.
- **It writes its rules by hand.** With more than a few fields, use a schema library: [Validation](/recipes/validation) shows how its errors become a `Result`.

The complete file is in the [form recipe](/recipes/forms). Its tests include the request that loses the race.
