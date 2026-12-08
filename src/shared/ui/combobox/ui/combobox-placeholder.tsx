import { cx } from "#styles";
import styles from "../combobox.module.css";

export function ComboboxPlaceholder({
  placeholder,
  classNames,
}: {
  placeholder?: string;
  classNames?: { placeholder?: string };
}) {
  if (!placeholder) {
    return null;
  }

  return <span className={cx(styles.placeholder, classNames?.placeholder)}>{placeholder}</span>;
}
