# Disposable Vite + React reference fixture

For the Astro fixture in `fixtures/astro/`, read `adapters/astro.md`. For the Vite + Vue fixture in `fixtures/vite-vue/`, read `adapters/vite-vue.md`. For the Nuxt fixture in `fixtures/nuxt/`, read `adapters/nuxt.md`. For the Next.js fixture in `fixtures/next/`, read `adapters/next.md`.

Read this reference in two cases: `verify` cannot use an existing CSS fixture in the project, or you change the setup templates, the audit, the adapter, or the runtime claims in this skill.

The bundled fixture is in `fixtures/vite-react/`. Verification copies it to a temporary directory before Vite generates declarations. Thus the canonical fixture and the target project do not change.

Run the deterministic build and type contract:

```sh
node <css-modules-setup-skill>/scripts/verify-reference.mjs
```

It must:

- Generate declarations and declaration maps for every fixture CSS Module.
- Pass `tsc --noEmit` against the generated class interface.
- Pass a Vite production build, including external `composes` through the alias.
- Prove that typechecking fails for a CSS class lookup that is invalid on purpose.

The generated-project tests also follow the actual setup path for two custom cases:

1. A compact profile with zero shared modules. Setup creates the helpers, the global layers, and an empty barrel with no placeholder CSS. Then the test:
   - admits a real shared module through an explicit project review
   - runs the real declaration CLI, TypeScript, the build, and the source checks
   - verifies the inferred public classes
   - adds classes to and removes classes from a frozen list
2. A custom legacy profile that `migrate --to compact` migrates. The test compares the resolved choices before and after, keeps the aliases, helpers, and topology, and runs alignment again with no changes.

These tests record static-audit uncertainty separately from the stronger evidence of generated declarations, typechecking, and builds. They do not copy the maintained fixture into a target.

Run the browser assertions from the skills repository:

```sh
npm run css:browser
```

The spec in `browser-tests/reference.spec.mjs` covers the runtime behaviors that setup step 6 must prove:

- light, dark, and system semantic mappings
- Tab focus and Enter or Space activation
- disabled and loading suppression, and deterministic completion
- a pressed toggle with a meaningful false value
- caller classes and custom properties
- reduced motion
- a forced-colors rule that belongs to a component

Its disposable mutation controls remove the reduced-motion rule or the forced-colors rule. The related assertion must then fail. The spec reports DOM ARIA evidence separately from screen-reader announcement evidence. These browser tests do not claim screen-reader evidence.

The same spec builds the fixture with its real `vite.config.ts` and serves the production output. In a disposable copy, it reverses the fixture import order. Then it checks alias composition and the selected precedence of local styles over shared styles. The test helper closes and removes every temporary copy and server.

Do not copy the fixture into the production source of a target application. The fixture is evidence for the adapter. It is not a starter component for an application.
