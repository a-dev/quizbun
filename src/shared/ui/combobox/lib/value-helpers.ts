import type {
  ComboboxOption,
  ComboboxOptionValue,
  ComboboxRootProps,
  ComboboxValue,
} from "../types";

function isSameOption<T extends ComboboxOptionValue>(
  left: ComboboxOption<T> | undefined,
  right: ComboboxOption<T> | undefined,
): boolean {
  return Boolean(left && right && left.value === right.value);
}

export function shouldClearOnRepeat<T extends ComboboxOptionValue>({
  isClearable,
  currentValue,
  nextValue,
}: {
  isClearable: boolean | undefined;
  currentValue: ComboboxValue<T>;
  nextValue: ComboboxValue<T>;
}): boolean {
  if (!isClearable) {
    return false;
  }

  const currentValues = currentValue ?? [];
  const nextValues = nextValue ?? [];

  return (
    currentValues.length === 1 &&
    nextValues.length === 1 &&
    isSameOption(currentValues[0], nextValues[0])
  );
}

export function toRootValue<T extends ComboboxOptionValue>(
  value: ComboboxValue<T>,
): ComboboxRootProps<T>["value"] {
  return value ?? [];
}

// `Array.isArray` does not narrow `readonly` arrays out of a union.
function isOptionList<T extends ComboboxOptionValue>(
  value: readonly ComboboxOption<T>[] | ComboboxOption<T> | null | undefined,
): value is readonly ComboboxOption<T>[] {
  return Array.isArray(value);
}

export function fromRootValue<T extends ComboboxOptionValue>(
  value: readonly ComboboxOption<T>[] | ComboboxOption<T> | null | undefined,
): ComboboxValue<T> {
  if (isOptionList(value)) return [...value];

  return value ? [value] : undefined;
}
