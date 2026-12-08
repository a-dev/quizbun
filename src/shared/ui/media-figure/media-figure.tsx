import { useState } from "react";

import { MarkdownRender } from "@/shared/ui/markdown";

import { cssVars, cx } from "#styles";
import styles from "./media-figure.module.css";

interface MediaFigureProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  captionHtml?: string;
  priority?: boolean;
  className?: string;
}

export function MediaFigure({
  src,
  alt,
  width,
  height,
  captionHtml,
  priority = false,
  className,
}: MediaFigureProps) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const [loadedSrc, setLoadedSrc] = useState<string>();
  const failed = failedSrc === src;
  const hasDimensions = width !== undefined && height !== undefined;
  const sizePending = !hasDimensions && loadedSrc !== src;

  // A server-rendered Image can finish loading before this island hydrates, and
  // React then never fires `onLoad` for an event that already happened. Ask the
  // element itself on attach so a settled Image is never stuck in either
  // pending or unresolved state.
  const settleOnAttach = (image: HTMLImageElement | null) => {
    if (image === null || !image.complete) return;

    // A complete Image with no intrinsic width never decoded.
    if (image.naturalWidth === 0) setFailedSrc(src);
    else setLoadedSrc(src);
  };

  return (
    <figure className={cx(styles.root, className)}>
      {failed ? (
        <div
          className={styles.placeholder}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="img"
          aria-label={alt}
        >
          <span aria-hidden="true" className={styles.placeholderText}>
            {alt}
          </span>
        </div>
      ) : (
        <img
          ref={settleOnAttach}
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          data-size-pending={sizePending || undefined}
          className={styles.image}
          style={hasDimensions ? cssVars({ "--_aspect": `${width} / ${height}` }) : undefined}
          onLoad={() => setLoadedSrc(src)}
          onError={() => setFailedSrc(src)}
        />
      )}
      {captionHtml !== undefined && (
        <figcaption className={styles.caption}>
          <MarkdownRender content={captionHtml} size="xs" as="span" />
        </figcaption>
      )}
    </figure>
  );
}
