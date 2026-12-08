import type { ComponentProps, ComponentPropsWithRef, ReactNode } from "react";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { Check, ChevronsUpDown } from "lucide-react";

import { cx } from "#styles";
import styles from "./select.module.css";

type SelectSize = "s" | "m";

const SIZE_CLASS = {
  s: styles.sizeS,
  m: styles.sizeM,
} satisfies Record<SelectSize, string>;

const POPUP_SIZE_CLASS = {
  s: styles.popupSizeS,
  m: styles.popupSizeM,
} satisfies Record<SelectSize, string>;

type SelectProps<Value, Multiple extends boolean | undefined = false> = Omit<
  SelectPrimitive.Root.Props<Value, Multiple>,
  "children"
> & {
  size?: SelectSize;
  /**
   * Trigger content. A string renders as placeholder text shown until a value
   * is picked; any other node replaces the default selected-value display.
   */
  trigger?: ReactNode;
  renderValue?: ComponentProps<typeof SelectPrimitive.Value>["children"];
  scrollArrows?: boolean;
  triggerProps?: Pick<
    ComponentPropsWithRef<typeof SelectPrimitive.Trigger>,
    "aria-describedby" | "aria-label" | "aria-labelledby"
  >;
  sideOffset?: number;
  alignItemWithTrigger?: boolean;
  children: ReactNode;
  classNames?: {
    trigger?: string;
    positioner?: string;
    popup?: string;
    list?: string;
  };
};

function SelectRoot<Value, Multiple extends boolean | undefined = false>({
  size = "m",
  trigger,
  triggerProps,
  renderValue,
  scrollArrows = false,
  sideOffset = 8,
  alignItemWithTrigger,
  children,
  classNames,
  ...rootProps
}: SelectProps<Value, Multiple>) {
  const placeholder = typeof trigger === "string" ? trigger : undefined;
  const customTrigger = trigger != null && typeof trigger !== "string" ? trigger : null;

  return (
    <SelectPrimitive.Root<Value, Multiple> {...rootProps}>
      <SelectPrimitive.Trigger
        {...triggerProps}
        className={cx(styles.trigger, SIZE_CLASS[size], classNames?.trigger)}
      >
        {customTrigger ?? (
          <SelectPrimitive.Value className={styles.value} placeholder={placeholder}>
            {renderValue}
          </SelectPrimitive.Value>
        )}
        <SelectPrimitive.Icon className={styles.icon}>
          <ChevronsUpDown className={styles.iconSvg} />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner
          className={cx(styles.positioner, classNames?.positioner)}
          sideOffset={sideOffset}
          alignItemWithTrigger={alignItemWithTrigger}
        >
          <SelectPrimitive.Popup
            className={cx(styles.popup, POPUP_SIZE_CLASS[size], classNames?.popup)}
          >
            {scrollArrows && (
              <SelectPrimitive.ScrollUpArrow className={styles.scrollArrow}>
                ▲
              </SelectPrimitive.ScrollUpArrow>
            )}
            <SelectPrimitive.List className={cx(styles.list, classNames?.list)}>
              {children}
            </SelectPrimitive.List>
            {scrollArrows && (
              <SelectPrimitive.ScrollDownArrow className={styles.scrollArrow}>
                ▼
              </SelectPrimitive.ScrollDownArrow>
            )}
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

type ItemProps = Omit<ComponentPropsWithRef<typeof SelectPrimitive.Item>, "className"> & {
  className?: string;
};

function SelectItem({ className, children, ...props }: ItemProps) {
  return (
    <SelectPrimitive.Item className={cx(styles.item, className)} {...props}>
      <SelectPrimitive.ItemIndicator className={styles.itemIndicator}>
        <Check className={styles.itemIndicatorIcon} />
      </SelectPrimitive.ItemIndicator>
      <SelectPrimitive.ItemText className={styles.itemText}>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

type GroupProps = Omit<ComponentPropsWithRef<typeof SelectPrimitive.Group>, "className"> & {
  className?: string;
};

function SelectGroup({ className, ...props }: GroupProps) {
  return <SelectPrimitive.Group className={cx(styles.group, className)} {...props} />;
}

type GroupLabelProps = Omit<
  ComponentPropsWithRef<typeof SelectPrimitive.GroupLabel>,
  "className"
> & {
  className?: string;
};

function SelectGroupLabel({ className, ...props }: GroupLabelProps) {
  return <SelectPrimitive.GroupLabel className={cx(styles.groupLabel, className)} {...props} />;
}

type SeparatorProps = Omit<ComponentPropsWithRef<typeof SelectPrimitive.Separator>, "className"> & {
  className?: string;
};

function SelectSeparator({ className, ...props }: SeparatorProps) {
  return <SelectPrimitive.Separator className={cx(styles.separator, className)} {...props} />;
}

export const Select = Object.assign(SelectRoot, {
  Item: SelectItem,
  Group: SelectGroup,
  GroupLabel: SelectGroupLabel,
  Separator: SelectSeparator,
}) as typeof SelectRoot & {
  Item: typeof SelectItem;
  Group: typeof SelectGroup;
  GroupLabel: typeof SelectGroupLabel;
  Separator: typeof SelectSeparator;
};

export type { SelectProps, SelectSize };
