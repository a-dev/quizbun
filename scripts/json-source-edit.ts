export interface JsonMember {
  key: string;
  keyStart: number;
  value: JsonNode;
}

interface JsonSpan {
  end: number;
  start: number;
}

export interface JsonObjectNode extends JsonSpan {
  kind: "object";
  members: JsonMember[];
}

export interface JsonArrayNode extends JsonSpan {
  kind: "array";
  items: JsonNode[];
}

export interface JsonScalarNode extends JsonSpan {
  kind: "scalar";
}

export type JsonNode = JsonObjectNode | JsonArrayNode | JsonScalarNode;

/** A replacement of `[start, end)` with `text`. An empty range is an insertion. */
export interface SourceEdit {
  end: number;
  start: number;
  text: string;
}

export function parseJsonSource(text: string): JsonNode {
  let index = 0;

  function fail(message: string): never {
    throw new SyntaxError(`${message} at position ${index}.`);
  }

  function skipWhitespace() {
    while (index < text.length && /[\s]/.test(text[index] as string)) index += 1;
  }

  function consume(character: string) {
    if (text[index] !== character) fail(`Expected \`${character}\``);
    index += 1;
  }

  function parseString(): string {
    consume('"');

    const contentStart = index;

    while (index < text.length) {
      const character = text[index];

      if (character === "\\") {
        index += 2;
        continue;
      }

      if (character === '"') {
        const raw = text.slice(contentStart, index);
        index += 1;

        return JSON.parse(`"${raw}"`) as string;
      }

      index += 1;
    }

    fail("Unterminated string");
  }

  function parseObject(): JsonObjectNode {
    const start = index;
    const members: JsonMember[] = [];

    consume("{");
    skipWhitespace();

    if (text[index] === "}") {
      index += 1;
      return { end: index, kind: "object", members, start };
    }

    for (;;) {
      skipWhitespace();

      const keyStart = index;
      const key = parseString();

      skipWhitespace();
      consume(":");
      skipWhitespace();

      members.push({ key, keyStart, value: parseValue() });
      skipWhitespace();

      if (text[index] === ",") {
        index += 1;
        continue;
      }

      consume("}");

      return { end: index, kind: "object", members, start };
    }
  }

  function parseArray(): JsonArrayNode {
    const start = index;
    const items: JsonNode[] = [];

    consume("[");
    skipWhitespace();

    if (text[index] === "]") {
      index += 1;
      return { end: index, items, kind: "array", start };
    }

    for (;;) {
      skipWhitespace();
      items.push(parseValue());
      skipWhitespace();

      if (text[index] === ",") {
        index += 1;
        continue;
      }

      consume("]");

      return { end: index, items, kind: "array", start };
    }
  }

  function parseLiteral(): JsonScalarNode {
    const start = index;

    for (const literal of ["true", "false", "null"]) {
      if (text.startsWith(literal, index)) {
        index += literal.length;
        return { end: index, kind: "scalar", start };
      }
    }

    while (index < text.length && /[\d+.Ee-]/.test(text[index] as string)) index += 1;

    if (index === start) fail("Expected a JSON value");

    return { end: index, kind: "scalar", start };
  }

  function parseValue(): JsonNode {
    skipWhitespace();

    const character = text[index];

    if (character === "{") return parseObject();
    if (character === "[") return parseArray();

    if (character === '"') {
      const start = index;
      parseString();

      return { end: index, kind: "scalar", start };
    }

    return parseLiteral();
  }

  const root = parseValue();

  skipWhitespace();

  if (index !== text.length) fail("Unexpected trailing content");

  return root;
}

export function findMember(node: JsonNode, key: string): JsonMember | undefined {
  return node.kind === "object" ? node.members.find((member) => member.key === key) : undefined;
}

export function arrayItems(node: JsonNode | undefined): readonly JsonNode[] {
  return node?.kind === "array" ? node.items : [];
}

/**
 * Adds members to an object after `anchor`, matching how the object is already
 * written: one member per line at the existing indentation, or inline when the
 * whole object sits on one line.
 */
export function createMemberInsertion(
  source: string,
  object: JsonObjectNode,
  anchor: JsonMember,
  additions: ReadonlyArray<{ key: string; value: string }>,
): SourceEdit {
  const indent = readMemberIndent(source, object);
  const separator = indent === undefined ? " " : `\n${indent}`;
  const text = additions
    .map((addition) => `,${separator}${JSON.stringify(addition.key)}: ${addition.value}`)
    .join("");

  return { end: anchor.value.end, start: anchor.value.end, text };
}

function readMemberIndent(source: string, object: JsonObjectNode): string | undefined {
  const firstMember = object.members[0];

  if (firstMember === undefined) return undefined;

  const lineBreak = source.lastIndexOf("\n", firstMember.keyStart);

  if (lineBreak === -1 || lineBreak < object.start) return undefined;

  return source.slice(lineBreak + 1, firstMember.keyStart);
}

/**
 * Applies edits back to front so earlier offsets stay valid. Overlapping edits
 * are a bug in the caller, not something to silently resolve.
 */
export function applyJsonEdits(source: string, edits: readonly SourceEdit[]): string {
  const ordered = [...edits].sort((left, right) => right.start - left.start);
  let result = source;
  let previousStart = source.length;

  for (const edit of ordered) {
    if (edit.end > previousStart) {
      throw new Error(`Overlapping edit at position ${edit.start}.`);
    }

    result = result.slice(0, edit.start) + edit.text + result.slice(edit.end);
    previousStart = edit.start;
  }

  return result;
}
