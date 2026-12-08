import { createPortal } from "react-dom";

import { useIsHydrated } from "@/shared/lib/hydration";

import styles from "./line-loader.module.css";

export function LineLoader() {
  return <div className={styles.root} data-testid="line-loader" />;
}

export function TopLineLoader() {
  const mounted = useIsHydrated();

  if (!mounted) {
    return null;
  }

  return createPortal(<LineLoader />, document.body);
}
