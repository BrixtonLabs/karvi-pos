import { randomUUID } from "expo-crypto";

import type { SqlBoolean } from "./types/database.types";

/** Generates a v4 UUID locally (no network). */
export function newId(): string {
  return randomUUID();
}

/** Current time as an ISO 8601 UTC string, the format used for every timestamp column. */
export function nowIso(): string {
  return new Date().toISOString();
}

export function toSqlBoolean(value: boolean): SqlBoolean {
  return value ? 1 : 0;
}

export function fromSqlBoolean(value: number): boolean {
  return value === 1;
}

/** Normalizes optional text: trims it and stores empty strings as NULL. */
export function emptyToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}
