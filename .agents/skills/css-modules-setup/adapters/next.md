# Next.js adapter

This adapter has a declaration, build, contract, and real-browser fixture at `../fixtures/next`. `../versions.json` records its version and the dependency versions that it was tested against.

The compact authoring preset is `next@1`. It resolves to the Next.js adapter version `1.0.0`, the baseline layers `reset, base, atoms, ui`, and the default helpers `cx` and `cssVars`. These are the same defaults as `vite-react@1`. The browser tests cover the Next.js development server and a production server started with `next start` after `next build`. Both use Turbopack.

Read this adapter only for a Next.js 16 application that uses the App Router and Turbopack, the default bundler. It does not cover the Pages Router, `next build --webpack`, `output: "export"`, the `src/` directory, or monorepos.

## Class names are camelCase

Next.js does not use Vite. Turbopack exports each CSS Module class key exactly as the CSS writes it, and it has no option that converts keys to camelCase. A kebab-case class such as `.variant-ghost` exports the key `variant-ghost`, so `styles.variantGhost` is `undefined` at runtime. The browser tests prove this in a production build.

For this adapter only, write authored local classes in camelCase and read them with the same name:

```css
.variantGhost {
  color: currentColor;
}
```

```tsx
<button className={styles.variantGhost} />
```

The `css-modules/class-pattern` rule enforces camelCase for `next` profiles and kebab-case for all other adapters. Do not use bracket access such as `styles["variant-ghost"]`.

## Dependencies

Install `typed-css-modules` as a development dependency. Next.js already bundles Turbopack and the CSS Modules transform. `vite-css-modules` does not apply.

When the profile enables mechanical enforcement, install the dependencies that the setup plan prints.

Use the detected package manager and the selected workspace package.

## Next.js configuration

The adapter needs no `next.config.*` entry. The audit accepts a project without a Next.js config, and it reports more than one config file as ambiguous. Keep the existing config as it is.

## Declaration workflow

Record these package scripts:

- `css:generate`: `tcm --pattern "app/**/*.module.css" --silent`
- `css:types`: `next typegen && tsc --noEmit`

`tcm` writes a `.module.css.d.ts` file next to each module. Its keys are the authored class names. Do not pass `--camelCase` or `-c`. That flag renames the declaration keys, but Turbopack still exports the authored names, so a renamed key typechecks and reads `undefined` at runtime. The audit reports the flag as blocking `next.declarations` drift. It reports a `css:generate` script that does not run `tcm` as `not-verifiable`.

The declarations must exist before `css:types` runs. Without them, `next-env.d.ts` types every CSS Module as an object that accepts any key, so `className={local.missingKey}` passes. The browser tests prove both cases. `next typegen` writes `next-env.d.ts` and the route types without a full build.

Add `*.module.css.d.ts` to `.gitignore`, or commit the files and regenerate them in CI. Keep `next-env.d.ts` out of version control, as Next.js recommends.

## Aliases

Node subpath imports in `package.json` resolve in Next.js and in `tsc`, without a `paths` entry in `tsconfig.json`:

```json
{
  "imports": {
    "#styles": "./app/styles/index.ts",
    "#styles/*": "./app/styles/*"
  }
}
```

The App Router routes only special files such as `page.tsx` and `layout.tsx`, so a styles root at `app/styles` creates no route.

## Global CSS and layer order

Import the global stylesheet exactly one time, in the root `app/layout.tsx`:

```tsx
import "#styles/global.css";
```

Next.js emits the stylesheet of the root layout before the stylesheets of its pages. Lightning CSS rewrites `@layer reset, base, atoms, ui;` into separate statements, but it keeps the order. The audit reports a missing or duplicate source import as blocking `styles.global-import` drift.

## cssVars helper

Setup renders `cssVars` with React's `CSSProperties` type. Pass its result to `style`, for example `style={cssVars({ "--gap": "4px" })}`.

## Verification

Run the narrowest profile command that gives the necessary evidence. Do not restyle production UI during setup.

To verify this harness, run `npm run css:next:install` and then `npm run css:browser` from the repository root.
