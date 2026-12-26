---
description: 'A layered signup flow, validation to service to HTTP controller, that maps every error to a status code.'
---

# Form validation & controllers

A layered signup flow: **validation → service → HTTP controller**, with each layer adding its own failure modes and the controller mapping every variant to a status code.

## Highlights

- **Fail-fast** validation with `Result.all` over a record, or **collect-all** for forms that show every problem at once.
- The service composes validation and repository calls with `Result.genAsync`; repository exceptions become `{ type: 'Unavailable' }` through `Result.fromAsync`.
- The controller is one `match` + `matchTag`: adding an error variant to the service is a compile error until the controller handles it.

| Error          | Status |
| -------------- | ------ |
| `InvalidField` | 422    |
| `EmailTaken`   | 409    |
| `Unavailable`  | 503    |

## Source

Tested in [`examples/signup.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/signup.test.ts):

<<< @/../examples/signup.ts
