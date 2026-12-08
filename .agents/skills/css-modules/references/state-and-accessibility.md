# State and accessibility contracts

Read this reference when a component has loading, disabled, pressed, expanded, selected, checked, invalid, busy, or headless-library state.

## One semantic source

| Component state                      | Required source                       | Styling source           |
| ------------------------------------ | ------------------------------------- | ------------------------ |
| Native disabled control              | `disabled`                            | `:disabled`              |
| Focus-preserving unavailable control | `aria-disabled` plus guarded handlers | `[aria-disabled="true"]` |
| Toggle button                        | `aria-pressed={boolean}`              | value selector           |
| Disclosure                           | `aria-expanded={boolean}`             | value selector           |
| Checkbox or switch                   | native `checked` or required ARIA     | native or ARIA selector  |
| Invalid field                        | native validity or `aria-invalid`     | native or ARIA selector  |
| Private visual loading state         | `data-loading`                        | presence selector        |
| Headless component                   | library-owned state                   | library attribute        |

Do not copy a native, ARIA, or library state into `data-*` only for styling.

## Boolean attributes are not interchangeable

A private boolean data state uses presence:

```tsx
<div data-loading={loading || undefined} />
```

```css
.root[data-loading] {
  cursor: progress;
}
```

Write the attribute as `value || undefined`, or as a ternary with `undefined` in one branch. Do not use `value ?? undefined` or a literal `false` branch. Both can render `data-loading="false"`, and the presence selector matches that value. The checker rule `css-modules/data-boolean-presence` enforces this rule.

Keep ARIA false values that have a meaning:

```tsx
<button aria-pressed={pressed} />
```

```css
.root[aria-pressed="true"] {
  /* pressed appearance */
}
```

Do not use `[aria-pressed]` for the pressed appearance. It also matches `aria-pressed="false"`.

## Loading button decision

Select one product contract explicitly.

### Native disabled while loading

```tsx
<button
  disabled={disabled || loading}
  data-loading={loading || undefined}
  aria-busy={loading || undefined}
/>
```

This contract blocks pointer and keyboard activation. It also prevents duplicate submission. The button loses normal focus behavior. Ask if the product accepts that loss.

### Focus-preserving unavailable state

```tsx
<button
  aria-disabled={loading || undefined}
  aria-busy={loading || undefined}
  data-loading={loading || undefined}
  onClick={(event) => {
    if (loading) {
      event.preventDefault();
      return;
    }

    onClick?.(event);
  }}
/>
```

Guard every activation path. This includes keyboard behavior that custom controls supply. Use a native button when you can.

## Spinner and announcements

Hide a decorative spinner from the accessibility tree:

```tsx
<Spinner aria-hidden="true" className={styles.spinner} />
```

Keep the accessible name of the control stable, unless the product requirements say otherwise. Announce progress or completion only when the surrounding workflow needs it.

`aria-busy` tells assistive technology that content is updating. It does not control naming, focus, duplicate activation, or live announcements.

## Verification checklist

- The DOM contains one source for each semantic state.
- ARIA false values that have a meaning stay present.
- Keyboard and pointer activation follow the chosen loading contract.
- Decorative spinners are hidden from the accessibility tree.
- Accessible names stay correct in every state.
- You checked reduced-motion and forced-colors behavior, when they apply.
- The existing headless-library attributes stay.

DOM evidence and assistive-technology evidence are different. An assertion such as `aria-busy="true"` or `aria-pressed="false"` proves the DOM state that the accessibility tree receives. It does not prove that a screen reader announced the change. Report a screen-reader announcement only when a screen-reader test or a host trace actually observed it.
