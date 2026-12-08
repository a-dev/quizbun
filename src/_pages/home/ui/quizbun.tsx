import type { ReactNode } from "react";

import { QuizbunCreate } from "./quizbun-create";

import styles from "./quizbun.module.css";

type Props = {
  copyPrompt?: ReactNode;
};

export function Quizbun({ copyPrompt }: Readonly<Props>) {
  return (
    <section className={styles.root}>
      <div className={styles.inner}>
        <p className={styles.body}>
          With Quizbun, every answer comes with an explanation, so you learn something new with each
          try.
        </p>

        <QuizbunCreate copyPrompt={copyPrompt} />
      </div>
    </section>
  );
}
