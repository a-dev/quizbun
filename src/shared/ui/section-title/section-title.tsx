import { cx, utils } from "#styles";
import styles from "./section-title.module.css";

type Props = {
  title: string;
  counter?: string;
  level?: "h1" | "h2";
};

export function SectionTitle({ title, counter, level: Heading = "h2" }: Readonly<Props>) {
  return (
    <div className={styles.root}>
      <Heading className={cx(styles.title, utils.cellBackgroundContained)}>
        <span className={utils.cellBackgroundLayer} />
        {title}
        {counter !== undefined && (
          <span className={styles.counter} aria-hidden="true">
            {counter}
          </span>
        )}
      </Heading>
    </div>
  );
}
