export type Owner = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NewOwner = {
  name?: string | null;
  phone?: string | null;
  email?: string | null;
};

export type OwnerUpdate = Partial<Pick<Owner, "name" | "phone" | "email">>;
