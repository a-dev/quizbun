---
name: css-modules
description: Use when you style React components in a project that adopted this typed CSS Modules methodology. A project adopts it through a valid .agents/css-modules.json profile, explicit repository instructions, or a direct user request. Trigger for CSS Modules, className or style props, variants, component state, semantic colors, or themes. Do not apply to Tailwind, CSS-in-JS, MUI sx, or CSS Modules projects that did not adopt the methodology. Project-local conventions win.
---

# Typed CSS Modules for styling edits

Use this skill for styling edits in a project that adopted the methodology. Project conventions override the examples and defaults in this file. For installation, bootstrap, alignment, migration, and verification planning, use the manual `css-modules-setup` skill.

## Start with adoption

Activate when at least one condition is true:

1. `.agents/css-modules.json` exists and is valid (legacy or compact format).
2. Repository instructions explicitly adopt this methodology.
3. The user directly asks to apply the methodology or to migrate to it.

A `*.module.css` file, a `className` prop, or a React component does not show adoption by itself. If a project explicitly adopts the methodology but has no JSON profile, follow its recorded repository conventions and read the related implementation. Do not invent a permanent profile.

Ask only about missing choices that affect the edit. Examples are competing shared entry points, incompatible layer ownership, or a required color value. If the user only asks you to inspect or verify a project without a profile, do not write files. Use the audit route of the setup skill.

## Example

Compose shared styles and local role classes in JSX. Use the names and layers that the project contract records:

```css
/* shared/styles/atoms.module.css */
.cluster {
  display: flex;
  gap: 0.5rem;
}

/* Button.module.css */
.root {
  color: var(--color-action-fg);
}

.variant-primary {
  background: var(--color-action-bg);
}

.variant-secondary {
  background: transparent;
}

.spinner {
  opacity: 0;
}

.root[data-loading] .spinner {
  opacity: 1;
}
```

```tsx
import type { ReactNode } from "react";
import { cx, atoms } from "#styles";
import styles from "./Button.module.css";

type Variant = "primary" | "secondary";

const VARIANT_CLASS = {
  primary: styles.variantPrimary,
  secondary: styles.variantSecondary,
} satisfies Record<Variant, string>;

type ButtonProps = {
  variant?: Variant;
  loading?: boolean;
  className?: string;
  children: ReactNode;
};

export function Button({ variant = "primary", loading = false, className, children }: ButtonProps) {
  return (
    <button
      className={cx(atoms.cluster, styles.root, VARIANT_CLASS[variant], className)}
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      disabled={loading}
    >
      <span className={styles.spinner} aria-hidden="true" />
      {children}
    </button>
  );
}
```

Change the example to match the project's alias, helper, shared admission rule, semantic roles, layers, spacing, and loading policy. Use an exhaustive typed lookup for closed variants. In the example, one `loading` value does three things. It disables the button, it sets `aria-busy`, and it adds a private visual marker that is present only when true.

## Load the project contract

Before you edit, read:

1. `.agents/css-modules.json`, if it exists.
2. The repository instructions.
3. The nearest comparable component and the shared-style entry point.
4. The project commands that apply to the change.

Legacy and compact profiles both resolve to one contract, which the scripts generate in memory. The executable configuration is the authority. If it conflicts with the authored profile, report drift. Do not guess. Do not convert formats during a daily edit. Migration is an explicit setup operation.

## Contract boundaries

| Kind                 | Meaning                                                     | Examples                                                                                                                                              |
| -------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Methodology contract | Invariants that this skill relies on                        | one owner for each authored styled element, exhaustive closed variants, private booleans that are present only when true, ARIA false values that stay |
| Project policy       | Choices that the repository must record or clearly document | aliases and helpers, shared admission, composition, layer order and ownership, colors, spacing and sizing, local fallback                             |
| Adapter detail       | How the selected stack makes the policy executable          | Vite alias and `patchCssModules`, the generated declaration command, package scripts, host-specific lint integration                                  |

Examples do not set project policy. Do not invent a spacing, sizing, typography, or shape scale, unless the user or the project policy explicitly selects one. A request to "invent" or "pick" a scale is not a selection. Propose a scale in the report and do not write tokens.

A requested variant can need values that the project did not record. In that case, write local literal values in the component module. Do not add new tokens or empty classes. List the values in the report as unreviewed choices.

## Classify before editing

| Concern                  | Route                            |
| ------------------------ | -------------------------------- |
| Closed design variant    | exhaustive typed class lookup    |
| Native state             | native attribute or pseudo-class |
| Accessibility state      | ARIA value selector              |
| Private boolean state    | presence-based `data-*`          |
| Headless-library state   | library-owned attribute          |
| Continuous runtime value | private custom property          |
| Reusable class           | project shared-admission policy  |
| Local composition        | local CSS Module                 |

For loading, disabled, pressed, expanded, selected, invalid, busy, or headless-library state, read `references/state-and-accessibility.md`. For fragments, injected HTML, nesting, `asChild`, composition, or library geometry, read `references/edge-cases.md`.

## State and layer boundaries

One state value can control several different behaviors. For example, `loading` can disable a native button, set `aria-busy`, and add a private visual marker. Do not show the same meaning in two ways.

Private booleans must omit the attribute when false. Use `value || undefined` or another supported presence expression. Keep `aria-pressed={false}`, because the false value has a meaning.

Use the layer order and ownership from the profile. Do not hardcode reference names. Do not add wrappers only to make a check pass. Compare the selected contract with the cascade:

- Normal declarations follow the configured layer order. Important declarations reverse it.
- Rules with equal specificity in one layer still depend on source order.
- A local module with no layer match can be unlayered on purpose, or it can follow a project fallback. Report drift. Do not normalize it.

## Edit and verify

1. Inspect. Find the owners, the shared API, the state channels, the color contract, the related scripts, and any existing failure. For a small local selector edit, do not run checks that do not apply.
2. Classify. For each new class, decide if it is local or admitted shared API. Select the state, variant, or runtime route before you write.
3. Edit. Make the smallest scoped change. Keep caller classes, generated key names, and project-owned values.
4. Check. Select the check from the type of change:
   - A class-key change or a shared or layer change needs declaration, type, and contract checks.
   - A state or theme change needs the applicable browser or component runtime case.
   - A comment-only edit needs the narrowest related check.

   Use the nearest existing build, preview, component test, or package or type command if it gives the necessary evidence. Do not change application configuration only to create a check.

5. Report. Keep these items separate: authored edits, generated outputs, command results, DOM state, accessibility behavior, visual output, pre-existing failures, and evidence you could not get. When a check fails, state separately if your change caused a new failure. DOM ARIA attributes do not prove that a screen reader announced anything.

Run the applicable `css:generate`, `css:types`, `css:check`, and `css:verify` commands from the profile. If the profile does not record a command, report that check as unverified. If the user asks you to skip a check, skip it and report it as unverified. Never call a skipped check passed. Never claim runtime behavior from static checks alone.

## Source rules

- Use one co-located `*.module.css` for each component boundary. Use short role names such as `root`, `icon`, `label`, and `action`.
- Write local class names in kebab-case (`.variant-ghost`, never `.variantGhost`). Read them as camelCase in TS and JS (`styles.variantGhost`). Exception: for a `next` adapter profile, write them in camelCase (`.variantGhost`), because Turbopack exports class keys as written. `styles["variantGhost"]` is the same key as `styles.variantGhost`. Never build a key from a string at runtime. Use an exhaustive typed lookup map for closed variants.
- After you add or rename a class, run the declaration command. Make sure that the generated key is camelCase. If the key stays kebab-case, the executable configuration does not have `camelCaseOnly` (this check does not apply to `next` profiles). Report that drift. Do not rename the CSS class. Do not use `styles["variant-ghost"]` as a workaround.
- Every authored styled element owns a class. `references/edge-cases.md` documents the exceptions: relationship selectors between owned classes, pseudo-elements, and narrow injected-content cases.
- Component modules use semantic roles only when the profile enables the color contract. `currentColor`, `transparent`, and applicable CSS system colors are always valid.
- Runtime values that the application owns use the configured custom-property helper with private `--_` names. If the configured helper does not exist, do not add it to the shared API, because setup owns the shared API. Set the property locally with a typed style object (``style={{ "--_width": `${width}px` } as CSSProperties}``) and report the missing helper. Geometry that a library owns can stay inline, but only at the documented integration boundary.
- Follow the composition policy of the profile (`markup`, `composes`, or `mixed-with-rule`) and its exact shared admission rule.

## Completion

The edit is complete when every changed style has an owner and every state has one semantic source. Run the applicable profile checks. Observe the related runtime behavior when you can, and report the cases you did not verify. Do not start setup implicitly.
