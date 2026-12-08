import { parseAndConvertOklchToHex } from "./oklch-to-hex";

export interface SchemeColors {
  light: string;
  dark: string;
}

export function resolveColorToken(name: string, stylesheets: readonly string[]): SchemeColors {
  const value = readDeclaration(name, stylesheets);

  if (!value.startsWith("light-dark(") || !value.endsWith(")")) {
    const hex = resolveToHex(value, stylesheets);

    return { light: hex, dark: hex };
  }

  const [light, dark, ...rest] = value.slice("light-dark(".length, -1).split(",");

  if (light === undefined || dark === undefined || rest.length > 0) {
    throw new Error(`Cannot split \`${value}\` into light and dark colors.`);
  }

  return {
    light: resolveToHex(light.trim(), stylesheets),
    dark: resolveToHex(dark.trim(), stylesheets),
  };
}

function resolveToHex(value: string, stylesheets: readonly string[]): string {
  const reference = /^var\(\s*(--[\w-]+)\s*\)$/.exec(value);

  if (reference !== null)
    return resolveToHex(readDeclaration(reference[1]!, stylesheets), stylesheets);
  if (value.startsWith("oklch(")) return parseAndConvertOklchToHex(value).toLowerCase();

  throw new Error(`Cannot resolve the color value \`${value}\` to hex.`);
}

function readDeclaration(name: string, stylesheets: readonly string[]): string {
  const pattern = new RegExp(`(?:^|[\\s;{])${name}:\\s*([^;]+);`);

  for (const stylesheet of stylesheets) {
    const match = pattern.exec(stylesheet);

    if (match !== null) return match[1]!.trim();
  }

  throw new Error(`The color token \`${name}\` is not declared.`);
}
