import { cx as classix } from "classix";

export type ClassValue = string | false | null | undefined;

export const cx = (...args: ClassValue[]): string => classix(...args);
