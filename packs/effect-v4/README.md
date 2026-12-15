# Effect v4 pack

This pack adds [Effect](https://effect.website/) v4 to a repository made from
this template. It includes pinned packages, compiler diagnostics that fail CI,
and coding rules for `AGENTS.md`.

## Install the Effect pack

Run these steps from the repository root, before you delete `packs/`.

1. Copy the diagnostics config:

   ```shell
   cp packs/effect-v4/tsconfig.effect.json .
   ```

2. Extend it from `tsconfig.json`, so that your editor and CI use the same
   rules:

   ```json
   {
     "extends": "./tsconfig.effect.json"
   }
   ```

3. Merge these entries into `package.json`:

   ```json
   {
     "scripts": {
       "lint:effect": "NODE_OPTIONS=--max-old-space-size=4096 effect-language-service diagnostics --project tsconfig.json",
       "check": "pnpm run fmt:check && pnpm run lint && pnpm run typecheck && pnpm run lint:effect && pnpm test"
     },
     "dependencies": {
       "@effect/platform-node": "4.2.1",
       "effect": "4.2.1"
     },
     "devDependencies": {
       "@effect/language-service": "0.87.5",
       "@effect/vitest": "4.2.1"
     },
     "pnpm": {
       "overrides": {
         "effect": "4.2.1",
         "@effect/platform-node": "4.2.1",
         "@effect/platform-node-shared": "4.2.1",
         "@effect/vitest": "4.2.1"
       }
     }
   }
   ```

   The diagnostics can use more than 3 GB of memory, which is over the Node.js
   default on a CI runner. The `NODE_OPTIONS` value raises the limit.

4. Allow Effect's core modules in the domain. In `test/hygiene.test.ts`, set:

   ```ts
   const ALLOWED_PACKAGES: ReadonlyArray<RegExp> = [/^effect(\/[A-Z]\w*)?$/];
   ```

   The pattern accepts `effect` and `effect/Schema`. It rejects I/O modules such
   as `effect/http`, which start with a lowercase letter.

5. Add the [rules for `AGENTS.md`](#rules-for-agentsmd).

6. Install and check:

   ```shell
   pnpm install
   pnpm run check
   ```

## Upgrade Effect

Change every `effect` and `@effect/*` version that shares the Effect version
number in one commit, including `overrides`. Two copies of `effect` in one
program break service lookup, and the `duplicatePackage` diagnostic fails the
check. `@effect/language-service` has its own version number.

## Rules for `AGENTS.md`

Add this to the "Taste" section of your `AGENTS.md`:

```markdown
- **Effect v4:** Keep pure transforms as plain functions. Use Effect for I/O,
  typed failures, dependencies, and owned resources.
  - Define services with `Context.Service`, and layers with `Layer.effect` or
    `Layer.succeed`. Name service methods with `Effect.fn("Service.method")`.
  - Model expected failures with `Schema.TaggedError`. Let bugs be defects.
  - Decode external data with `Schema` and the environment with `Config`. Keep
    secrets `Redacted`.
  - Run effects only at process, framework, and test edges.
  - Test with `it.effect` from `@effect/vitest`. Control time with `TestClock`,
    never with sleeps.
```
