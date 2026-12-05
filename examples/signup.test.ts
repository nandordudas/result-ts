import assert from "node:assert/strict";

import { describe, it, vi } from "vitest";

import { signupHandler, validateSignup, validateSignupAll, type UserRepo } from "./signup.ts";

const valid = { email: " Ada@Example.com ", password: "correct horse battery", age: 36 };

function repo(overrides: Partial<UserRepo> = {}) {
  const emailExists = vi.fn(overrides.emailExists ?? (async () => false));
  const insert = vi.fn(overrides.insert ?? (async () => ({ id: "u_1" })));
  return { repo: { emailExists, insert } satisfies UserRepo, emailExists, insert };
}

describe("validation", () => {
  it("normalizes valid input", () => {
    assert.deepEqual(validateSignup(valid).unwrap(), { email: "ada@example.com", password: valid.password, age: 36 });
  });

  it("fail-fast returns the first invalid field", () => {
    assert.equal(validateSignup({ email: "x", password: "short", age: 3 }).unwrapErr().field, "email");
  });

  it("collect-all returns every invalid field, in field order", () => {
    const errors = validateSignupAll({ email: "x", password: "short", age: 17.5 }).unwrapErr();
    assert.deepEqual(
      errors.map((e) => e.field),
      ["email", "password", "age"],
    );
  });

  it("collect-all passes valid input through", () => {
    assert.equal(validateSignupAll(valid).unwrap().age, 36);
  });
});

describe("signupHandler", () => {
  it("201 with the new user", async () => {
    const { repo: r, insert } = repo();
    assert.deepEqual(await signupHandler(r, valid), { status: 201, body: { id: "u_1" } });
    assert.equal(insert.mock.calls[0]?.[0].email, "ada@example.com");
  });

  it("422 on invalid input; repository untouched", async () => {
    const { repo: r, emailExists } = repo();
    assert.deepEqual(await signupHandler(r, { ...valid, age: 12 }), {
      status: 422,
      body: { field: "age", reason: "must be an integer ≥ 18" },
    });
    assert.equal(emailExists.mock.calls.length, 0);
  });

  it("409 when the email is taken; no insert", async () => {
    const { repo: r, insert } = repo({ emailExists: async () => true });
    assert.equal((await signupHandler(r, valid)).status, 409);
    assert.equal(insert.mock.calls.length, 0);
  });

  it("503 when the repository fails (lookup or insert)", async () => {
    const down = async () => {
      throw new Error("db down");
    };
    assert.equal((await signupHandler(repo({ emailExists: down }).repo, valid)).status, 503);
    assert.equal((await signupHandler(repo({ insert: down }).repo, valid)).status, 503);
  });
});
