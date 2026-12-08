import renderHtml from "dom-serializer";
import { Text, hasChildren, isTag, isText, type ChildNode, type Element } from "domhandler";
import { parseDocument } from "htmlparser2";
import { marked } from "marked";
import Prism from "prismjs";
// Grammar registrations (side-effecting imports). HTML (Prism's `markup`), CSS,
// and JavaScript ship in Prism core, so they need no import here. Order matters
// where one grammar extends another: tsx builds on jsx + typescript.
import "prismjs/components/prism-bash.js";
import "prismjs/components/prism-json.js";
import "prismjs/components/prism-python.js";
import "prismjs/components/prism-sql.js";
import "prismjs/components/prism-typescript.js";
import "prismjs/components/prism-jsx.js";
import "prismjs/components/prism-tsx.js";
import sanitizeHtml, { type IOptions as SanitizeHtmlOptions } from "sanitize-html";

const MARKDOWN_OPTIONS = {
  async: false,
  breaks: false,
  gfm: true,
} as const;

const DEFAULT_EXCERPT_MAX_WORD_LENGTH = 32;

const INLINE_TAGS = ["a", "br", "code", "em", "strong"];
const BLOCK_TAGS = [
  "blockquote",
  "h1",
  "h2",
  "h3",
  "h4",
  "li",
  "ol",
  "p",
  "pre",
  "table",
  "tbody",
  "td",
  "th",
  "thead",
  "tr",
  "ul",
];

const PLAIN_TEXT_BLOCK_TAGS = new Set(BLOCK_TAGS);
const LANGUAGE_CLASS_PATTERN = /^language-[a-z0-9-]+$/;
const TOKEN_CLASS_PATTERN = /^[a-z][a-z0-9-]*$/;

const PRISM_LANGUAGE_BY_MARKDOWN_LANGUAGE = {
  bash: "bash",
  css: "css",
  html: "markup",
  javascript: "javascript",
  js: "javascript",
  json: "json",
  jsx: "jsx",
  py: "python",
  python: "python",
  sh: "bash",
  shell: "bash",
  sql: "sql",
  ts: "typescript",
  tsx: "tsx",
  typescript: "typescript",
} as const;

type MarkdownCodeLanguage = keyof typeof PRISM_LANGUAGE_BY_MARKDOWN_LANGUAGE;

const transformAnchor: NonNullable<SanitizeHtmlOptions["transformTags"]>[string] = (
  _tagName,
  attribs,
) => {
  const href = attribs.href?.trim();

  if (!href) {
    return {
      attribs: {},
      tagName: "a",
    };
  }

  const transformedAttribs: Record<string, string> = { href };

  if (/^https?:\/\//i.test(href)) {
    transformedAttribs.rel = "noreferrer";
  }

  return {
    attribs: transformedAttribs,
    tagName: "a",
  };
};

const INLINE_SANITIZE_OPTIONS: SanitizeHtmlOptions = {
  allowedAttributes: {
    a: ["href", "rel"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedTags: [...INLINE_TAGS],
  allowProtocolRelative: false,
  transformTags: {
    a: transformAnchor,
  },
};

const SANITIZE_OPTIONS: SanitizeHtmlOptions = {
  allowedAttributes: {
    a: ["href", "rel"],
    code: ["class"], // marked emits `language-*` classes on fenced code blocks.
  },
  allowedClasses: {
    code: [LANGUAGE_CLASS_PATTERN],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedTags: [...INLINE_TAGS, ...BLOCK_TAGS],
  allowProtocolRelative: false,
  transformTags: {
    a: transformAnchor,
    h1: (_tagName, attribs) => ({
      attribs,
      tagName: "h2",
    }),
  },
};

const HIGHLIGHTED_SANITIZE_OPTIONS: SanitizeHtmlOptions = {
  ...SANITIZE_OPTIONS,
  allowedAttributes: {
    a: ["href", "rel"],
    code: ["class"],
    pre: ["class"],
    span: ["class"],
  },
  allowedClasses: {
    code: [LANGUAGE_CLASS_PATTERN],
    pre: [LANGUAGE_CLASS_PATTERN],
    span: [TOKEN_CLASS_PATTERN],
  },
  allowedTags: [...INLINE_TAGS, "span", ...BLOCK_TAGS],
};

function markdownToSafeHtml(markdown: string): string {
  if (markdown.trim().length === 0) {
    return "";
  }

  const safeHtml = sanitizeHtml(marked.parse(markdown, MARKDOWN_OPTIONS), SANITIZE_OPTIONS);

  return highlightCodeBlocks(safeHtml);
}

export function renderMarkdown(markdown: string): string {
  return addHeadingIds(markdownToSafeHtml(markdown));
}

/**
 * Inline tier: emphasis, code spans, and links only — never block elements.
 * Block Markdown in a short field degrades to literal text per the standard's
 * degradation rule. Output carries no wrapping `<p>`, so it is safe to drop
 * inside a `<label>` or list item.
 */
export function renderInlineMarkdown(markdown: string): string {
  if (markdown.trim().length === 0) {
    return "";
  }

  return sanitizeHtml(marked.parseInline(markdown, MARKDOWN_OPTIONS), INLINE_SANITIZE_OPTIONS);
}

function highlightCodeBlocks(html: string): string {
  if (!html.includes("<pre")) {
    return html;
  }

  const nodes = parseHtmlFragment(html);

  highlightCodeBlocksInNodes(nodes);

  return sanitizeHtml(renderHtmlFragment(nodes), HIGHLIGHTED_SANITIZE_OPTIONS);
}

function highlightCodeBlocksInNodes(nodes: ChildNode[]): void {
  for (const node of nodes) {
    if (!isTag(node)) {
      continue;
    }

    if (node.name === "pre") {
      highlightPreCodeBlock(node);
      continue;
    }

    if (hasChildren(node)) {
      highlightCodeBlocksInNodes(node.children);
    }
  }
}

function highlightPreCodeBlock(pre: Element): void {
  const code = pre.children.find(
    (child): child is Element => isTag(child) && child.name === "code",
  );

  if (code === undefined) {
    return;
  }

  const markdownLanguage = getMarkdownCodeLanguage(code.attribs.class);

  if (markdownLanguage === undefined) {
    return;
  }

  const prismLanguage = PRISM_LANGUAGE_BY_MARKDOWN_LANGUAGE[markdownLanguage];
  const grammar = Prism.languages[prismLanguage];

  if (grammar === undefined) {
    return;
  }

  const languageClass = `language-${markdownLanguage}`;
  const highlightedHtml = Prism.highlight(
    extractText(code.children, { separateBlocks: false }),
    grammar,
    prismLanguage,
  );

  pre.attribs.class = languageClass;
  code.attribs.class = languageClass;
  code.children = parseHtmlFragment(highlightedHtml);
}

function getMarkdownCodeLanguage(className: string | undefined): MarkdownCodeLanguage | undefined {
  const language = className
    ?.split(/\s+/)
    .map((part) => part.match(/^language-([a-z0-9-]+)$/)?.[1])
    .find(
      (part): part is MarkdownCodeLanguage =>
        part !== undefined && part in PRISM_LANGUAGE_BY_MARKDOWN_LANGUAGE,
    );

  return language;
}

function createHeadingSlug(text: string): string {
  const baseSlug = text
    .replace(/<[^<>]+>/g, " ")
    .toLowerCase()
    .trim()
    .replace(/&[a-z0-9#]+;/gi, " ")
    .replace(/[^a-z0-9]+/g, "-")
    // The collapse above leaves no two adjacent hyphens, so a single one is
    // all there can ever be at either end — matching `-+` here would only add
    // backtracking.
    .replace(/^-|-$/g, "");

  return baseSlug.length > 0 ? baseSlug : "section";
}

/**
 * Adds GitHub-style slug ids to bare `<h1>`–`<h6>` tags so in-page anchors work.
 * Runs on already-sanitized HTML, where marked's heading markup is stable and
 * trusted, so a regex is sufficient and no re-parse is needed.
 */
export function addHeadingIds(html: string): string {
  const seenHeadings = new Map<string, number>();

  return html.replace(/<h([1-6])>(.*?)<\/h\1>/g, (_match, level, content) => {
    const baseSlug = createHeadingSlug(content);
    const duplicateCount = seenHeadings.get(baseSlug) ?? 0;
    const nextCount = duplicateCount + 1;

    seenHeadings.set(baseSlug, nextCount);

    const slug = nextCount === 1 ? baseSlug : `${baseSlug}-${nextCount}`;

    return `<h${level} id="${slug}">${content}</h${level}>`;
  });
}

export function renderMarkdownPlainText(markdown: string): string {
  return htmlToPlainText(markdownToSafeHtml(markdown));
}

export function renderInlineMarkdownPlainText(markdown: string): string {
  return htmlToPlainText(renderInlineMarkdown(markdown));
}

function htmlToPlainText(html: string): string {
  return normalizePlainText(extractText(parseHtmlFragment(html), { separateBlocks: true }));
}

function parseHtmlFragment(html: string): ChildNode[] {
  // decodeEntities turns `&amp;` back into `&` in text nodes, so visible-text
  // counting sees one character; dom-serializer re-encodes it on the way out.
  return parseDocument(html, { decodeEntities: true }).children;
}

function renderHtmlFragment(nodes: ChildNode[]): string {
  // encodeEntities: "utf8" re-encodes only the HTML-significant characters
  // (& < > "), mirroring the decode in parseHtmlFragment.
  return renderHtml(nodes, { encodeEntities: "utf8" });
}

interface ExtractTextOptions {
  separateBlocks: boolean;
}

function extractText(nodes: readonly ChildNode[], options: ExtractTextOptions): string {
  let text = "";

  for (const node of nodes) {
    if (isText(node)) {
      text += node.data;
      continue;
    }

    if (isTag(node) && node.name === "br") {
      text += "\n";
      continue;
    }

    if (!hasChildren(node)) {
      continue;
    }

    const inner = extractText(node.children, options);

    text +=
      options.separateBlocks && isTag(node) && PLAIN_TEXT_BLOCK_TAGS.has(node.name)
        ? `\n${inner}\n`
        : inner;
  }

  return text;
}

function normalizePlainText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export interface InlineMarkdownExcerptOptions {
  maxLength: number;
  maxWordLength?: number;
  ellipsis?: string;
}

/**
 * Renders inline Markdown, then truncates by visible text while preserving the
 * sanitized HTML tree (tags stay balanced and closed). Normal words are omitted
 * whole; a single very long word may be cut at a grapheme boundary so card grids
 * cannot be stretched indefinitely.
 */
export function renderInlineMarkdownExcerpt(
  markdown: string,
  {
    ellipsis = "...",
    maxLength,
    maxWordLength = DEFAULT_EXCERPT_MAX_WORD_LENGTH,
  }: InlineMarkdownExcerptOptions,
): string {
  const html = renderInlineMarkdown(markdown);
  const text = extractText(parseHtmlFragment(html), { separateBlocks: false });
  const cutLength = findExcerptCutLength(text, {
    ellipsis,
    maxLength,
    maxWordLength,
  });

  if (cutLength === undefined) {
    return html;
  }

  return truncateHtmlFragment(html, cutLength, ellipsis);
}

interface ExcerptCutOptions {
  ellipsis: string;
  maxLength: number;
  maxWordLength: number;
}

function findExcerptCutLength(
  text: string,
  { ellipsis, maxLength, maxWordLength }: ExcerptCutOptions,
): number | undefined {
  const textGraphemes = splitGraphemes(text);

  if (textGraphemes.length <= maxLength) {
    return undefined;
  }

  const ellipsisLength = splitGraphemes(ellipsis).length;
  const targetLength = Math.max(0, maxLength - ellipsisLength);
  const candidate = textGraphemes.slice(0, targetLength).join("");
  const wordBoundaryLength = getLastWordBoundaryLength(candidate);

  if (wordBoundaryLength > 0) {
    return wordBoundaryLength;
  }

  const firstWordLength = getFirstWordLength(text);
  const forcedCutLength =
    firstWordLength > maxWordLength ? Math.min(targetLength, maxWordLength) : targetLength;

  return trimEndGraphemeLength(textGraphemes.slice(0, forcedCutLength).join(""));
}

function getLastWordBoundaryLength(text: string): number {
  const graphemes = splitGraphemes(text);

  for (let index = graphemes.length - 1; index >= 0; index -= 1) {
    if (/\s/u.test(graphemes[index] ?? "")) {
      return trimEndGraphemeLength(graphemes.slice(0, index).join(""));
    }
  }

  return 0;
}

function getFirstWordLength(text: string): number {
  const firstWord = text.match(/^\S+/u)?.[0] ?? "";

  return splitGraphemes(firstWord).length;
}

function trimEndGraphemeLength(text: string): number {
  return splitGraphemes(text.trimEnd()).length;
}

// Splits on grapheme clusters (not UTF-16 code units) so emoji and combined
// characters are never cut in half. Falls back to spread for older runtimes.
function splitGraphemes(text: string): string[] {
  if (typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });

    return [...segmenter.segment(text)].map(({ segment }) => segment);
  }

  return [...text];
}

interface HtmlTruncationState {
  remaining: number;
  truncated: boolean;
}

function truncateHtmlFragment(html: string, cutLength: number, ellipsis: string): string {
  const nodes = parseHtmlFragment(html);
  const state = {
    remaining: cutLength,
    truncated: false,
  };

  truncateChildren(nodes, state, ellipsis);

  return renderHtmlFragment(nodes);
}

function truncateChildren(
  children: ChildNode[],
  state: HtmlTruncationState,
  ellipsis: string,
  appendEllipsis = true,
): void {
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index];

    if (child === undefined) {
      continue;
    }

    if (truncateChild(children, index, child, state, ellipsis, appendEllipsis)) {
      return;
    }
  }
}

function truncateChild(
  siblings: ChildNode[],
  index: number,
  child: ChildNode,
  state: HtmlTruncationState,
  ellipsis: string,
  appendEllipsis: boolean,
): boolean {
  if (isText(child)) {
    truncateTextNode(siblings, index, child, state, ellipsis, appendEllipsis);

    return state.truncated;
  }

  if (isTag(child) && child.name === "br") {
    truncateBreakNode(siblings, index, state, ellipsis, appendEllipsis);

    return state.truncated;
  }

  if (!hasChildren(child)) {
    return false;
  }

  truncateChildren(child.children, state, ellipsis, false);

  if (!state.truncated) {
    return false;
  }

  siblings.splice(index + 1);
  appendEllipsisNode(siblings, index, ellipsis, appendEllipsis);

  return true;
}

function truncateTextNode(
  siblings: ChildNode[],
  index: number,
  node: Text,
  state: HtmlTruncationState,
  ellipsis: string,
  appendEllipsis: boolean,
): void {
  const graphemes = splitGraphemes(node.data);

  if (graphemes.length <= state.remaining) {
    state.remaining -= graphemes.length;

    return;
  }

  node.data = graphemes.slice(0, state.remaining).join("").trimEnd();
  state.truncated = true;
  siblings.splice(index + 1);
  appendEllipsisNode(siblings, index, ellipsis, appendEllipsis);
}

function truncateBreakNode(
  siblings: ChildNode[],
  index: number,
  state: HtmlTruncationState,
  ellipsis: string,
  appendEllipsis: boolean,
): void {
  if (state.remaining > 0) {
    state.remaining -= 1;

    return;
  }

  siblings.splice(index);

  if (appendEllipsis) {
    siblings.splice(index, 0, new Text(ellipsis));
  }

  state.truncated = true;
}

function appendEllipsisNode(
  siblings: ChildNode[],
  index: number,
  ellipsis: string,
  appendEllipsis: boolean,
): void {
  if (appendEllipsis) {
    siblings.splice(index + 1, 0, new Text(ellipsis));
  }
}
