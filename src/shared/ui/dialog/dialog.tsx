import { Dialog as DialogPrimitive } from "@base-ui/react";

import { DialogRoot } from "./dialog.parts";

export type { DialogTrigger } from "./dialog.parts";

export const Dialog = Object.assign(DialogRoot, {
  Trigger: DialogPrimitive.Trigger,
  Close: DialogPrimitive.Close,
  createHandle: DialogPrimitive.createHandle,
}) as typeof DialogRoot & {
  Trigger: typeof DialogPrimitive.Trigger;
  Close: typeof DialogPrimitive.Close;
  createHandle: typeof DialogPrimitive.createHandle;
};
