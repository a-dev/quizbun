import type { CSSProperties } from "vue";

type CssVariables = Record<`--${string}`, string | number>;

export function cssVars(variables: CssVariables): CSSProperties {
  return variables as CSSProperties;
}
