import { isOnboardingCompleted } from "@/database/repositories/app-metadata.repository";
import {
  getActiveBusiness,
  getAllBusinesses,
  getBusinessById,
  setActiveBusiness,
  updateBusiness,
} from "@/database/repositories/business.repository";
import { createOwner, getOwnerById, updateOwner } from "@/database/repositories/owner.repository";
import type { Database } from "@/database/types/database.types";
import type { Business } from "@/domain/business";
import type { Owner } from "@/domain/owner";

import { businessProfileSchema, toBusinessUpdate, type BusinessProfileInput } from "./schemas/business-profile.schema";
import { ownerProfileSchema, toOwnerUpdate, type OwnerProfileInput } from "./schemas/owner-profile.schema";

export type Session = {
  business: Business | null;
  owner: Owner | null;
};

export class BusinessNotFoundError extends Error {
  constructor(id: string) {
    super(`Business ${id} not found.`);
    this.name = "BusinessNotFoundError";
  }
}

export async function loadActiveBusiness(db: Database): Promise<Business | null> {
  if (!(await isOnboardingCompleted(db))) return null;

  const active = await getActiveBusiness(db);
  if (active) return active;

  const [first] = await getAllBusinesses(db);
  if (!first) return null;

  await setActiveBusiness(db, first.id);
  return first;
}

export async function loadSession(db: Database): Promise<Session> {
  const business = await loadActiveBusiness(db);
  const owner = business?.ownerId ? await getOwnerById(db, business.ownerId) : null;
  return { business, owner };
}

export async function switchActiveBusiness(db: Database, businessId: string): Promise<Session> {
  const business = await getBusinessById(db, businessId);
  if (!business) throw new BusinessNotFoundError(businessId);
  await setActiveBusiness(db, business.id);
  const owner = business.ownerId ? await getOwnerById(db, business.ownerId) : null;
  return { business, owner };
}

export async function saveBusinessProfile(db: Database, businessId: string, input: BusinessProfileInput): Promise<Business> {
  const values = businessProfileSchema.parse(input);
  if (!(await getBusinessById(db, businessId))) throw new BusinessNotFoundError(businessId);
  return updateBusiness(db, businessId, toBusinessUpdate(values));
}

export async function saveOwnerProfile(db: Database, businessId: string, input: OwnerProfileInput): Promise<Owner> {
  const changes = toOwnerUpdate(ownerProfileSchema.parse(input));

  return db.transaction(async (tx) => {
    const business = await getBusinessById(tx, businessId);
    if (!business) throw new BusinessNotFoundError(businessId);

    if (business.ownerId) {
      const existing = await getOwnerById(tx, business.ownerId);
      if (existing) return updateOwner(tx, existing.id, changes);
    }

    const owner = await createOwner(tx, changes);
    await updateBusiness(tx, businessId, { ownerId: owner.id });
    return owner;
  });
}
