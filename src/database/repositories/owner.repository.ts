import type { NewOwner, Owner, OwnerUpdate } from "@/domain/owner";

import type { OwnerRow, SqlExecutor, SqlValue } from "../types/database.types";
import { emptyToNull, newId, nowIso } from "../utils";

function toOwner(row: OwnerRow): Owner {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getOwnerById(db: SqlExecutor, id: string): Promise<Owner | null> {
  const row = await db.getFirst<OwnerRow>("SELECT * FROM owners WHERE id = ?", [id]);
  return row ? toOwner(row) : null;
}

export async function createOwner(db: SqlExecutor, input: NewOwner): Promise<Owner> {
  const id = newId();
  const timestamp = nowIso();
  await db.run("INSERT INTO owners (id, name, phone, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)", [
    id,
    emptyToNull(input.name),
    emptyToNull(input.phone),
    emptyToNull(input.email),
    timestamp,
    timestamp,
  ]);
  const created = await getOwnerById(db, id);
  if (!created) throw new Error("Owner was not saved.");
  return created;
}

export async function updateOwner(db: SqlExecutor, id: string, changes: OwnerUpdate): Promise<Owner> {
  const assignments: string[] = [];
  const params: SqlValue[] = [];

  for (const key of ["name", "phone", "email"] as const) {
    if (changes[key] === undefined) continue;
    assignments.push(`${key} = ?`);
    params.push(emptyToNull(changes[key]));
  }

  assignments.push("updated_at = ?");
  params.push(nowIso(), id);

  const result = await db.run(`UPDATE owners SET ${assignments.join(", ")} WHERE id = ?`, params);
  if (result.changes === 0) throw new Error(`Owner ${id} not found.`);

  const updated = await getOwnerById(db, id);
  if (!updated) throw new Error(`Owner ${id} not found.`);
  return updated;
}
