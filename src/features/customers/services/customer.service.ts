import {
  createCustomer,
  findCustomerByPhone,
  getCustomerById,
  getCustomerCounts,
  getCustomersByBusiness,
  setCustomerActive,
  updateCustomer,
} from "@/database/repositories/customer.repository";
import type { Database, SqlExecutor } from "@/database/types/database.types";
import { formatPhone, type Customer, type CustomerCounts, type CustomerQuery, type CustomerWithStats } from "@/domain/customer";

import { customerFormSchema, type CustomerFormInput } from "../schemas/customer.schema";

export class CustomerPhoneTakenError extends Error {
  constructor(readonly existing: Customer) {
    super(
      existing.isActive
        ? `${existing.name} already has the number ${formatPhone(existing.phone)}.`
        : `${existing.name} with the number ${formatPhone(existing.phone)} is archived. Restore them instead of adding them again.`,
    );
    this.name = "CustomerPhoneTakenError";
  }
}

export class CustomerNotFoundError extends Error {
  constructor() {
    super("This customer no longer exists.");
    this.name = "CustomerNotFoundError";
  }
}

export type CustomersPage = {
  items: CustomerWithStats[];
  hasMore: boolean;
};

export async function listCustomers(db: Database, businessId: string, query: CustomerQuery = {}): Promise<CustomersPage> {
  const limit = query.limit ?? 30;
  const rows = await getCustomersByBusiness(db, businessId, { ...query, limit: limit + 1 });
  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}

export function countCustomers(db: Database, businessId: string): Promise<CustomerCounts> {
  return getCustomerCounts(db, businessId);
}

export async function getCustomer(db: SqlExecutor, businessId: string, id: string): Promise<CustomerWithStats> {
  const customer = await getCustomerById(db, businessId, id);
  if (!customer) throw new CustomerNotFoundError();
  return customer;
}

async function checkPhone(db: SqlExecutor, businessId: string, phone: string, id?: string) {
  const existing = await findCustomerByPhone(db, businessId, phone);
  if (existing && existing.id !== id) throw new CustomerPhoneTakenError(existing);
}

export async function addCustomer(db: Database, businessId: string, input: CustomerFormInput): Promise<CustomerWithStats> {
  const values = customerFormSchema.parse(input);
  return db.transaction(async (tx) => {
    await checkPhone(tx, businessId, values.phone);
    return createCustomer(tx, { businessId, ...values });
  });
}

export async function editCustomer(db: Database, businessId: string, id: string, input: CustomerFormInput): Promise<CustomerWithStats> {
  const values = customerFormSchema.parse(input);
  return db.transaction(async (tx) => {
    await getCustomer(tx, businessId, id);
    await checkPhone(tx, businessId, values.phone, id);
    const updated = await updateCustomer(tx, businessId, id, values);
    if (!updated) throw new CustomerNotFoundError();
    return updated;
  });
}

export async function setCustomerArchived(db: Database, businessId: string, id: string, archived: boolean): Promise<CustomerWithStats> {
  const updated = await setCustomerActive(db, businessId, id, !archived);
  if (!updated) throw new CustomerNotFoundError();
  return updated;
}
