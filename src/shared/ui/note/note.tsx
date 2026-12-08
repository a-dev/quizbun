import type { HTMLAttributes, ReactNode } from "react";

import { CircleAlert, CircleCheck, CircleX, TriangleAlert } from "lucide-react";

import { Button } from "../button";

import { cx, utils } from "#styles";
import styles from "./note.module.css";

export type NoteType = "info" | "warning" | "error" | "success";

type Props = Omit<HTMLAttributes<HTMLElement>, "onClose"> & {
  type: NoteType;
  children: ReactNode;
  onClose?: () => void;
  as?: "div" | "output";
};

const TYPE_CLASS = {
  info: styles.typeInfo,
  warning: styles.typeWarning,
  error: styles.typeError,
  success: styles.typeSuccess,
} as const;

const TYPE_ICON = {
  info: CircleAlert,
  warning: TriangleAlert,
  error: CircleAlert,
  success: CircleCheck,
} as const;

const TYPE_LABEL = {
  info: "Information:",
  warning: "Warning:",
  error: "Error:",
  success: "Success:",
} as const;

const DEFAULT_ROLE = {
  info: "status",
  warning: "alert",
  error: "alert",
  success: "status",
} as const;

export function Note({
  type,
  children,
  className,
  role,
  as: Tag = "div",
  onClose,
  ...props
}: Props) {
  const Icon = TYPE_ICON[type];
  const resolvedRole = role ?? (Tag === "output" ? undefined : DEFAULT_ROLE[type]);

  return (
    <Tag
      className={cx(styles.root, TYPE_CLASS[type], className)}
      role={resolvedRole}
      data-closable={onClose === undefined ? undefined : ""}
      {...props}
    >
      <Icon className={styles.icon} />
      <span className={utils.visuallyHidden}>{TYPE_LABEL[type]}</span>
      <div className={styles.content}>{children}</div>
      {onClose !== undefined && (
        <Button
          type="button"
          variant="icon"
          size="icon-s"
          className={styles.close}
          aria-label="Close note"
          onClick={onClose}
        >
          <CircleX size={24} aria-hidden="true" strokeWidth={2} />
        </Button>
      )}
    </Tag>
  );
}
