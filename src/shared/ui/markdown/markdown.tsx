import { cx } from "#styles";
import styles from "./prose.module.css";

export type MarkdownSize = "xs" | "s" | "m" | "article";

type Props = {
  /**
   * Pre-sanitized HTML — the output of the render lib (e.g. renderMarkdownField
   * for block content, renderInlineMarkdown for inline). Never raw, untrusted
   * HTML: this is injected verbatim via dangerouslySetInnerHTML.
   */
  content: string;
  size?: MarkdownSize;
  as?: "div" | "span" | "p" | "legend";
  className?: string;
};

// Typed class lookup (not styles[`size-${size}`], which is undefined under
// camelCaseOnly). `m` is the `.prose` default, so it has no class.
const sizeClass = {
  xs: styles.sizeXs,
  s: styles.sizeS,
  m: undefined,
  article: styles.sizeArticle,
} satisfies Record<MarkdownSize, string | undefined>;

export function MarkdownRender({ content, size = "m", as: Tag = "div", className }: Props) {
  return (
    <Tag
      className={cx(styles.prose, sizeClass[size], className)}
      dangerouslySetInnerHTML={{ __html: content }}
    />
  );
}
