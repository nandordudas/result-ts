---
description: 'JSON.parse returns any, so TypeScript believes whatever you call the result. How a config file can fail at the start, with a message that names the field.'
author: Nandor Dudas
date: '2027-01-26'
cover: /blog/config.svg
recipe: config
---

# The config file that lied

This compiles without a complaint:

```ts
type Config = { name: string; ports: number[] }

const config: Config = JSON.parse(await readFile('config.json', 'utf8'))
const adminPort = config.ports[0] + 1
```

Now somebody writes `"ports": ["80"]`, with quotes. `adminPort` is `"801"`, a string, in a variable that TypeScript calls a number. No line of this code fails. Something else will, later and somewhere else, and the message will not mention the config file.

The reason is one word. `JSON.parse` returns `any`, and `any` fits every type. The annotation `: Config` checks nothing. It is a promise, made by somebody who has not looked at the file.

## Three ways to fail

Three things can go wrong with a config file, and whoever has to repair it needs to know which:

1. The file cannot be read.
2. It is not JSON.
3. It is JSON, but not a config.

The [config recipe](/recipes/config) has a tag for each: `Io`, `Syntax` and `Invalid`. The third one also names the field.

## Look before you believe

The first step is to call the parsed value `unknown`. Unlike `any`, it fits nothing until you have checked it:

<<< @/../examples/config.ts#validate{4,11}

The checks run from top to bottom, and after each one TypeScript knows a little more. In the last line, `json.name` is a `string` because a line above has made sure of it, not because somebody said so.

`Result.all` goes through the ports and stops at the first bad one. The error says `ports[1]`, so nobody has to count or guess.

## From the file to the config

<<< @/../examples/config.ts#load{4,16}

Each step has its own error, right where it can happen. `await using` closes the file on every path, also when the content turns out to be wrong.

A directory is an amusing case. On many systems you can open one like a file, and only reading it fails. The recipe has a test for that: the handle is closed all the same, and the result is `Io`.

## A message for a person

At the start of the program, the error becomes a sentence:

<<< @/snippets/blog-config.ts#explain

For the file from the beginning it says: `config.json, ports[0]: not a TCP port: "80"`. The quotes in the message are the bug.

Print it and stop. A service that does not start is found during the deployment. One that starts with a wrong port is found by its users.

## What it does not do

- **It reports one problem at a time.** For a file with many mistakes, collect the errors as the [form recipe](/recipes/forms) does.
- **It ignores unknown keys.** A typing error in the name of an optional setting goes unnoticed. If you have optional settings, compare the keys with a list.
- **Its messages can quote the file.** Newer versions of Node show a piece of the text when `JSON.parse` fails. If the file contains secrets, leave that part out of your log.
- **It does not grow well.** Two fields are easy to check by hand, twenty are not. A schema library does the same work with less code: see [Validation](/recipes/validation).

The complete file and its tests are in the [config recipe](/recipes/config).
