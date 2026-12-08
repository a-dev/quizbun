// Static Vite config analysis for the audit. It tokenizes the config source and
// never imports or executes it, so it must stay dependency-free.

function tokenizeJavaScript(source) {
  const tokens = [];
  let index = 0;

  while (index < source.length) {
    const character = source[index];
    const next = source[index + 1];

    if (/\s/.test(character)) {
      index += 1;
      continue;
    }
    if (character === "/" && next === "/") {
      index += 2;
      while (index < source.length && source[index] !== "\n") index += 1;
      continue;
    }
    if (character === "/" && next === "*") {
      index += 2;
      while (index < source.length && !(source[index] === "*" && source[index + 1] === "/")) {
        index += 1;
      }
      index += 2;
      continue;
    }
    if (character === '"' || character === "'") {
      const start = index;
      const quote = character;
      index += 1;
      let value = "";
      let closed = false;
      while (index < source.length) {
        if (source[index] === "\\") {
          const escaped = source[index + 1];
          const escapes = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", v: "\v" };
          value += escapes[escaped] ?? escaped ?? "";
          index += 2;
        } else if (source[index] === quote) {
          index += 1;
          closed = true;
          break;
        } else {
          value += source[index];
          index += 1;
        }
      }
      tokens.push({ type: closed ? "string" : "unsupported", value, start, end: index });
      continue;
    }
    if (character === "`") {
      const start = index;
      index += 1;
      while (index < source.length) {
        if (source[index] === "\\") index += 2;
        else if (source[index] === "`") {
          index += 1;
          break;
        } else index += 1;
      }
      tokens.push({ type: "unsupported", value: source.slice(start, index), start, end: index });
      continue;
    }
    if (/[A-Za-z_$]/.test(character)) {
      const start = index;
      index += 1;
      while (index < source.length && /[\w$]/.test(source[index])) index += 1;
      tokens.push({ type: "identifier", value: source.slice(start, index), start, end: index });
      continue;
    }
    if (/[0-9]/.test(character)) {
      const start = index;
      index += 1;
      while (index < source.length && /[\w.]/.test(source[index])) index += 1;
      tokens.push({ type: "number", value: source.slice(start, index), start, end: index });
      continue;
    }

    const threeCharacter = source.slice(index, index + 3);
    if (threeCharacter === "...") {
      tokens.push({ type: "punctuation", value: threeCharacter, start: index, end: index + 3 });
      index += 3;
      continue;
    }
    const twoCharacter = source.slice(index, index + 2);
    if (["=>", "&&", "||", "??", "?."].includes(twoCharacter)) {
      tokens.push({ type: "punctuation", value: twoCharacter, start: index, end: index + 2 });
      index += 2;
      continue;
    }
    tokens.push({ type: "punctuation", value: character, start: index, end: index + 1 });
    index += 1;
  }

  return tokens;
}

function isPunctuation(token, value) {
  return token?.type === "punctuation" && token.value === value;
}

function matchingToken(tokens, start, opening, closing) {
  if (!isPunctuation(tokens[start], opening)) return -1;
  let depth = 0;
  for (let index = start; index < tokens.length; index += 1) {
    if (isPunctuation(tokens[index], opening)) depth += 1;
    else if (isPunctuation(tokens[index], closing)) {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
}

function unwrapParentheses(tokens, start, end) {
  while (isPunctuation(tokens[start], "(") && matchingToken(tokens, start, "(", ")") === end - 1) {
    start += 1;
    end -= 1;
  }
  return { start, end };
}

function splitObjectProperties(tokens, start, end) {
  const properties = [];
  let index = start + 1;
  let hasSpread = false;

  while (index < end) {
    if (isPunctuation(tokens[index], ",")) {
      index += 1;
      continue;
    }
    if (isPunctuation(tokens[index], "...")) {
      hasSpread = true;
      index += 1;
      while (index < end && tokens[index].value !== ",") index += 1;
      continue;
    }

    const keyToken = tokens[index];
    const key =
      keyToken?.type === "string" || keyToken?.type === "identifier" ? keyToken.value : null;
    if (!key || !isPunctuation(tokens[index + 1], ":")) {
      return { properties, hasSpread: true, unsupported: true };
    }

    const valueStart = index + 2;
    let cursor = valueStart;
    const stack = [];
    while (cursor < end) {
      const value = tokens[cursor].value;
      if (tokens[cursor].type === "punctuation" && ["{", "[", "("].includes(value)) {
        stack.push(value);
      } else if (tokens[cursor].type === "punctuation" && ["}", "]", ")"].includes(value)) {
        stack.pop();
      }
      if (isPunctuation(tokens[cursor], ",") && stack.length === 0) break;
      cursor += 1;
    }
    properties.push({ key, start: valueStart, end: cursor });
    index = cursor + 1;
  }

  return { properties, hasSpread, unsupported: false };
}

function objectProperties(tokens, start, end) {
  const unwrapped = unwrapParentheses(tokens, start, end);
  if (!isPunctuation(tokens[unwrapped.start], "{")) return null;
  const close = matchingToken(tokens, unwrapped.start, "{", "}");
  if (close !== unwrapped.end - 1) return null;
  return splitObjectProperties(tokens, unwrapped.start, close);
}

function arrayElements(tokens, start, end) {
  const unwrapped = unwrapParentheses(tokens, start, end);
  if (!isPunctuation(tokens[unwrapped.start], "[")) return null;
  const close = matchingToken(tokens, unwrapped.start, "[", "]");
  if (close !== unwrapped.end - 1) return null;

  const elements = [];
  let cursor = unwrapped.start + 1;
  while (cursor < close) {
    if (isPunctuation(tokens[cursor], ",")) {
      cursor += 1;
      continue;
    }
    const elementStart = cursor;
    const stack = [];
    while (cursor < close) {
      const value = tokens[cursor].value;
      if (tokens[cursor].type === "punctuation" && ["{", "[", "("].includes(value)) {
        stack.push(value);
      } else if (tokens[cursor].type === "punctuation" && ["}", "]", ")"].includes(value)) {
        stack.pop();
      }
      if (isPunctuation(tokens[cursor], ",") && stack.length === 0) break;
      cursor += 1;
    }
    elements.push({ start: elementStart, end: cursor });
    cursor += 1;
  }
  return elements;
}

function propertyValue(properties, name) {
  for (let index = (properties?.properties.length ?? 0) - 1; index >= 0; index -= 1) {
    if (properties.properties[index].key === name) return properties.properties[index];
  }
  return undefined;
}

function literalValue(tokens, start, end) {
  const unwrapped = unwrapParentheses(tokens, start, end);
  if (unwrapped.end !== unwrapped.start + 1) return undefined;
  const token = tokens[unwrapped.start];
  if (token?.type === "string") return token.value;
  if (token?.value === "true") return true;
  if (token?.value === "false") return false;
  return undefined;
}

function expressionEnd(tokens, start) {
  const stack = [];
  for (let index = start; index < tokens.length; index += 1) {
    const value = tokens[index].value;
    if (tokens[index].type === "punctuation" && ["{", "[", "("].includes(value)) {
      stack.push(value);
    } else if (tokens[index].type === "punctuation" && ["}", "]", ")"].includes(value)) {
      stack.pop();
    } else if (isPunctuation(tokens[index], ";") && stack.length === 0) {
      return index;
    }
  }
  return tokens.length;
}

function importedNamedBindings(tokens, moduleName, importedName) {
  const bindings = new Set();
  for (let index = 0; index < tokens.length; index += 1) {
    if (tokens[index].value !== "import") continue;
    if (tokens[index + 1]?.value === "type") continue;
    let from = index + 1;
    while (from < tokens.length && tokens[from].value !== "from" && tokens[from].value !== ";") {
      from += 1;
    }
    if (
      tokens[from]?.value !== "from" ||
      tokens[from + 1]?.type !== "string" ||
      tokens[from + 1]?.value !== moduleName
    ) {
      continue;
    }
    const open = tokens.slice(index, from).findIndex((token) => isPunctuation(token, "{"));
    if (open < 0) continue;
    const openIndex = index + open;
    const closeIndex = matchingToken(tokens, openIndex, "{", "}");
    if (closeIndex < 0 || closeIndex > from) continue;
    for (let cursor = openIndex + 1; cursor < closeIndex; cursor += 1) {
      if (tokens[cursor].value !== importedName) continue;
      const alias = tokens[cursor + 1]?.value === "as" ? tokens[cursor + 2]?.value : undefined;
      bindings.add(alias ?? importedName);
    }
  }
  return bindings;
}

function findExportedConfig(tokens, defineConfigModule, defineConfigName = "defineConfig") {
  const exportIndex = tokens.findIndex(
    ({ value }, index) => value === "export" && tokens[index + 1]?.value === "default",
  );
  if (exportIndex < 0) return { status: "not-verifiable", reason: "no export default was found" };

  const start = exportIndex + 2;
  const end = expressionEnd(tokens, start);
  if (isPunctuation(tokens[start], "{")) {
    const close = matchingToken(tokens, start, "{", "}");
    return close < 0
      ? { status: "not-verifiable", reason: "exported config object is incomplete" }
      : close + 1 === end
        ? { status: "supported", start, end }
        : {
            status: "not-verifiable",
            reason: "exported config has unsupported trailing expressions",
          };
  }

  const defineConfigBindings = importedNamedBindings(tokens, defineConfigModule, defineConfigName);
  if (
    tokens[start]?.type === "identifier" &&
    defineConfigBindings.has(tokens[start].value) &&
    isPunctuation(tokens[start + 1], "(")
  ) {
    const close = matchingToken(tokens, start + 1, "(", ")");
    if (close < 0) {
      return { status: "not-verifiable", reason: `${defineConfigName} call is incomplete` };
    }
    const objectStart = start + 2;
    const object = objectProperties(tokens, objectStart, close);
    return close + 1 === end && object
      ? { status: "supported", start: objectStart, end: close }
      : {
          status: "not-verifiable",
          reason: `${defineConfigName} receives a dynamic config or has trailing expressions`,
        };
  }

  let arrow = -1;
  let parameterNames = [];
  if (isPunctuation(tokens[start], "(")) {
    const parametersEnd = matchingToken(tokens, start, "(", ")");
    if (parametersEnd >= 0 && tokens[parametersEnd + 1]?.value === "=>") {
      parameterNames = tokens
        .slice(start + 1, parametersEnd)
        .filter(({ type }) => type === "identifier")
        .map(({ value }) => value);
      arrow = parametersEnd + 1;
    }
  } else if (tokens[start]?.type === "identifier" && tokens[start + 1]?.value === "=>") {
    parameterNames = [tokens[start].value];
    arrow = start + 1;
  }
  if (tokens[start]?.value === defineConfigName && defineConfigName !== "defineConfig") {
    return {
      status: "not-verifiable",
      reason: `${defineConfigName} is not imported from ${defineConfigModule}`,
    };
  }
  if (arrow >= 0) {
    const bodyStart = arrow + 1;
    const body = objectProperties(tokens, bodyStart, end);
    if (body) return { status: "supported", start: bodyStart, end, parameterNames };
    if (isPunctuation(tokens[bodyStart], "(")) {
      const close = matchingToken(tokens, bodyStart, "(", ")");
      if (close >= 0 && close + 1 === end && objectProperties(tokens, bodyStart + 1, close)) {
        return { status: "supported", start: bodyStart + 1, end: close, parameterNames };
      }
    }
  }

  return { status: "not-verifiable", reason: "exported Vite config uses an unsupported factory" };
}

function importedPatchBindings(tokens) {
  return importedNamedBindings(tokens, "vite-css-modules", "patchCssModules");
}

function findCall(tokens, start, end) {
  const open = start + 1;
  if (tokens[start]?.type !== "identifier" || !isPunctuation(tokens[open], "(")) return null;
  const close = matchingToken(tokens, open, "(", ")");
  return close === end - 1 ? { open, close } : null;
}

function notVerifiable(reason, verifyCommand) {
  return {
    status: "not-verifiable",
    reason,
    verifyCommand,
    patch: "not-verifiable",
    sourceTypes: "not-verifiable",
    classes: "not-verifiable",
  };
}

// viteKey names the property that holds Vite options inside a framework
// config, as Astro's `vite` does. Without it the exported object is the Vite
// config itself.
export function analyzeViteConfig(
  source,
  verifyCommand = "npm run css:verify",
  { defineConfigModule = "vite", defineConfigName, viteKey } = {},
) {
  const tokens = tokenizeJavaScript(source);
  const exported = findExportedConfig(tokens, defineConfigModule, defineConfigName);
  if (exported.status !== "supported") {
    return notVerifiable(exported.reason, verifyCommand);
  }

  const exportedConfig = objectProperties(tokens, exported.start, exported.end);
  if (!exportedConfig || exportedConfig.unsupported || exportedConfig.hasSpread) {
    return notVerifiable(
      "exported Vite config contains a spread or unsupported property syntax",
      verifyCommand,
    );
  }
  let config = exportedConfig;
  if (viteKey) {
    const nested = propertyValue(exportedConfig, viteKey);
    if (!nested) {
      return {
        status: "supported",
        reason: `exported config has no ${viteKey} options`,
        verifyCommand,
        patch: "missing",
        sourceTypes: "missing",
        classes: "missing",
      };
    }
    config = objectProperties(tokens, nested.start, nested.end);
    if (!config || config.unsupported || config.hasSpread) {
      return notVerifiable(
        `exported ${viteKey} options are dynamic or contain a spread`,
        verifyCommand,
      );
    }
  }

  const css = propertyValue(config, "css");
  const cssProperties = css && objectProperties(tokens, css.start, css.end);
  const modules = cssProperties && propertyValue(cssProperties, "modules");
  const moduleProperties = modules && objectProperties(tokens, modules.start, modules.end);
  const transformer =
    cssProperties &&
    literalValue(
      tokens,
      propertyValue(cssProperties, "transformer")?.start ?? -1,
      propertyValue(cssProperties, "transformer")?.end ?? -1,
    );
  let classes;
  if (!css) {
    classes = "missing";
  } else if (!cssProperties || cssProperties.hasSpread || (modules && !moduleProperties)) {
    classes = "not-verifiable";
  } else if (!modules) {
    classes = "missing";
  } else if (
    literalValue(
      tokens,
      propertyValue(moduleProperties, "localsConvention")?.start ?? -1,
      propertyValue(moduleProperties, "localsConvention")?.end ?? -1,
    ) === "camelCaseOnly" ||
    (transformer === "lightningcss" && propertyValue(moduleProperties, "pattern"))
  ) {
    classes = "aligned";
  } else {
    classes = "missing";
  }

  const plugins = propertyValue(config, "plugins");
  const pluginElements = plugins && arrayElements(tokens, plugins.start, plugins.end);
  const bindings = importedPatchBindings(tokens);
  const effectiveBindings = new Set(
    [...bindings].filter((binding) => !exported.parameterNames?.includes(binding)),
  );
  let patch = "missing";
  let sourceTypes = "missing";
  let unresolvedPluginExpression = false;
  if (!plugins) {
    patch = "missing";
    sourceTypes = "missing";
  } else if (
    !pluginElements ||
    pluginElements.some(({ start }) => tokens[start]?.value === "...")
  ) {
    patch = "not-verifiable";
    sourceTypes = "not-verifiable";
  } else {
    for (const element of pluginElements) {
      const binding = tokens[element.start]?.value;
      const call = findCall(tokens, element.start, element.end);
      if (
        call &&
        tokens[element.start]?.type === "identifier" &&
        bindings.has(binding) &&
        !effectiveBindings.has(binding)
      ) {
        patch = "not-verifiable";
        sourceTypes = "not-verifiable";
        continue;
      }
      if (!call) {
        if (!(
          tokens[element.start]?.type === "identifier" &&
          isPunctuation(tokens[element.start + 1], "(")
        )) {
          unresolvedPluginExpression = true;
        }
        continue;
      }
      if (!effectiveBindings.has(binding)) continue;
      patch = "aligned";
      const argumentsStart = call.open + 1;
      if (argumentsStart === call.close) {
        sourceTypes = "missing";
        continue;
      }
      const options = objectProperties(tokens, argumentsStart, call.close);
      if (!options || options.hasSpread || options.unsupported) {
        patch = "not-verifiable";
        sourceTypes = "not-verifiable";
        continue;
      }
      sourceTypes =
        literalValue(
          tokens,
          propertyValue(options, "generateSourceTypes")?.start ?? -1,
          propertyValue(options, "generateSourceTypes")?.end ?? -1,
        ) === true
          ? "aligned"
          : "missing";
    }
    if (
      pluginElements.some(
        ({ start }) =>
          tokens[start]?.type === "identifier" && tokens[start]?.value === "patchCssModules",
      ) &&
      !effectiveBindings.size
    ) {
      patch = "not-verifiable";
      sourceTypes = "not-verifiable";
    }
  }
  if (unresolvedPluginExpression) {
    patch = "not-verifiable";
    sourceTypes = "not-verifiable";
  }

  return {
    status: "supported",
    reason: "exported Vite config uses supported static syntax",
    verifyCommand,
    patch,
    sourceTypes,
    classes,
  };
}

// True when the exported config calls defineConfigName without importing it,
// as Nuxt's auto-imported global defineNuxtConfig does.
export function usesUnimportedDefineConfig(source, { defineConfigModule, defineConfigName }) {
  const tokens = tokenizeJavaScript(source);
  return (
    findExportedConfig(tokens, defineConfigModule, defineConfigName).reason ===
    `${defineConfigName} is not imported from ${defineConfigModule}`
  );
}

// Reads a top-level array of string literals, such as Nuxt's `css` entries.
// Returns { status: "supported", values }, { status: "missing" }, or
// { status: "not-verifiable", reason }.
export function readConfigStringArray(source, { defineConfigModule, defineConfigName, key }) {
  const tokens = tokenizeJavaScript(source);
  const exported = findExportedConfig(tokens, defineConfigModule, defineConfigName);
  if (exported.status !== "supported") return exported;
  const config = objectProperties(tokens, exported.start, exported.end);
  if (!config || config.unsupported || config.hasSpread) {
    return { status: "not-verifiable", reason: "exported config contains a spread" };
  }
  const property = propertyValue(config, key);
  if (!property) return { status: "missing" };
  const elements = arrayElements(tokens, property.start, property.end);
  const values = elements?.map(({ start, end }) => literalValue(tokens, start, end));
  if (!values || values.some((value) => typeof value !== "string")) {
    return { status: "not-verifiable", reason: `exported ${key} entries are not string literals` };
  }
  return { status: "supported", values };
}
