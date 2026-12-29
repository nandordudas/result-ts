---
description: 'Click twice, and the slow first answer overwrites the fast second one. A small React hook that ends the race, and keeps bugs apart from failures.'
author: Nandor Dudas
date: '2026-12-29'
cover: /blog/react-race.svg
recipe: react
---

# The answer that came too late

A list of users, a card with the details. Somebody clicks on Ada and then, a moment later, on Grace:

```tsx
useEffect(() => {
  fetchUser(id).then(setUser)
}, [id])
```

The request for Ada is slow, the one for Grace is fast. Grace appears. Then Ada's answer arrives, and `setUser` puts it on the screen. The list says Grace, the card says Ada, and it stays that way.

<DocsVideo name="react-race" title="Without an abort, the slow first answer wins. With one, it never arrives." />

You will not see it on your machine, where every answer takes the same few milliseconds. Your users will see it on a train.

There are two more problems in these three lines. If the request fails, nothing happens at all, because nobody handles the rejection. And while the next user loads, the old one is still there.

## One controller per run

The hook in the [React recipe](/recipes/react) gives every run its own `AbortController`:

<<< @/../examples/react/useAsyncResult.ts#effect{2,6,17}

When `id` changes, React runs the cleanup of the old effect before it starts the new one. The cleanup aborts, and that does two things:

- **It cancels the request**, if `load` passes the signal on to `fetch`. No more bytes for an answer that nobody wants.
- **It closes the door.** `update` ignores everything that arrives after the abort. This matters even for a `load` that does not know about signals, or for an answer that was already on its way.

The second point is what ends the race. The first one is good manners.

## Loading, failed or broken

The state has only two shapes, `loading` and `done` with a `Result`. Three separate variables for data, error and loading would allow combinations that make no sense, such as an error and data at the same time.

The component takes them one by one:

<<< @/../examples/react/UserCard.tsx#component{5,7-8}

`match` needs an answer for both sides, and `matchTag` one for each kind of error. "This user does not exist" and "you are offline" are different messages, because one of them is worth a second try.

There is a third case, and it has no branch here: `load` can reject. A function that returns an `AsyncResult` puts its expected failures into an `Err`. If it rejects anyway, there is a bug in it. The hook does not turn that into a friendly message. It throws the error while React renders, and the nearest error boundary shows it. Without this step, the card would say "Loading…" forever, and you would never hear about the bug.

## Keep `load` stable

The effect runs again when `id` or `load` changes. A function written directly in the JSX is a new one at every render of the parent:

```tsx
<UserCard id={id} load={(id, signal) => api.user(id, signal)} /> // [!code error]
```

Each render of the parent then aborts the request and starts another one. Define the function outside of the component, or wrap it in `useCallback`.

## When to use a library

This hook loads one thing for one component. It has no cache, it does not share a request between two components, and it does not refresh when the window gets the focus. If you need that, take TanStack Query or SWR. They solve the race too, and your typed errors can come along: the [recipe](/recipes/react) shows how.

For a page or two, a hook of this size is enough, and there is nothing in it that you cannot read. The [Vue recipe](/recipes/vue) ends the race in another way: its composable numbers the runs and ignores every answer but the latest.
