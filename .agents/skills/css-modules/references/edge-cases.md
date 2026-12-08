# CSS Modules edge cases

Read this reference when selectors cross elements, when a component has unusual roots, or when a third-party integration needs exceptions.

## Relationship selectors

Every authored element that has styling gets a class. Do not use bare descendant element selectors. Relationships between owned roles are valid.

```css
/* Root state controls an owned child. */
.root[data-loading] .spinner {
  opacity: 1;
}

/* Native interaction state. */
.root:hover,
.root:focus-visible {
  /* ... */
}

/* Generated visual part owned by root. */
.root::before {
  /* ... */
}

/* Avoid: the h2 has no explicit local role. */
.root h2 {
  /* ... */
}
```

Injected HTML is the exception. Markdown, CMS, rich-text, or WYSIWYG output may need scoped element selectors, because application code cannot add classes to it.

Native CSS nesting has the same relationship contract as the equivalent flat selector:

```css
.root {
  & h2,
  h3 {
    /* both still target an unowned descendant type */
  }

  & .title {
    /* the descendant owns a local role class */
  }
}
```

Nested `@media`, `@supports`, and `@container` rules keep the class context of the nearest authored class. A `:global(.markdown)` wrapper is a narrow injected-content boundary. Its nested element selectors are exempt, the same as the flat scoped form. When the checker cannot parse a selector, it reports the selector for review. It does not treat the selector as clean.

## Inline geometry owned by libraries

Pass values that the application owns through private custom properties:

```tsx
<Progress style={cssVars({ "--_progress": progress })} />
```

Computed geometry that a library owns can stay inline:

```tsx
<div ref={refs.setFloating} style={floatingStyles} />
```

Keep the exception at the integration boundary. Do not copy inline style patterns that a library owns into general component APIs.

## Color exceptions

When the profile enables the semantic color contract:

- You can use `currentColor` when a component inherits its semantic foreground.
- You can use CSS system colors for forced-colors support.
- You can use the `transparent` keyword.
- Mixed colors start from semantic tokens.
- Do not put raw authored colors or palette variables in component modules.

## Fragment and multi-root components

A component that returns a Fragment or more than one root has no single styling root. Give each owned root a role class. Put each state on the element that owns that state semantically.

Do not add a wrapper only to satisfy the `root` naming convention, if the wrapper changes layout, accessibility, or DOM semantics.

## `asChild` and slot composition

When a slot transfers props to its child:

- Make sure that class merging keeps the caller classes.
- Make sure that state attributes go on the interactive DOM element.
- Do not assume a fixed element selector.
- Test the supported child shapes.

## Composition ownership

The project profile records `markup`, `composes`, or `mixed-with-rule`.

One useful mixed rule is:

- Use markup composition when the combinations change from one call site to another.
- Use `composes` when one local role always includes the same shared classes.

This rule is only a proposal. The first agent in a project must not silently select a permanent composition architecture.

## Shared extraction

Follow the project's `sharedApi.admissionRule`.

Semantic identity is more important than equal declarations. Two rules that look the same now may have different reasons to change. Keep them separate.

The second-semantic-consumer rule is a conservative default. It is not a universal invariant.
