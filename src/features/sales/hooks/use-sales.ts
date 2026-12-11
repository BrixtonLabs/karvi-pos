import { useEffect, useState } from "react";

import { getDatabase } from "@/database/db";
import { NO_PAYMENT_TOTALS, type PaymentTotals } from "@/domain/payment";
import type { Sale, SalesSummary, SaleWithItems } from "@/domain/sale";
import { summarizePayments } from "@/features/payments/services/balance.service";
import { useAppStore } from "@/stores/app-store";
import { useSaleStore } from "@/stores/sale-store";

import { dayRange, getSale, listSales, SaleNotFoundError, summarizeSales } from "../services/sale.service";

export const RECENT_SALES_LIMIT = 10;

type OverviewState = {
  key: string;
  today: SalesSummary;
  payments: PaymentTotals;
  recent: Sale[];
  error: string | null;
};

const NO_SALES: SalesSummary = { count: 0, total: 0, discount: 0, tax: 0 };
const EMPTY: OverviewState = { key: "", today: NO_SALES, payments: NO_PAYMENT_TOTALS, recent: [], error: null };

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function useSalesOverview() {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const revision = useSaleStore((state) => state.revision);
  const [state, setState] = useState<OverviewState>(EMPTY);
  const key = `${businessId}:${revision}`;

  useEffect(() => {
    if (!businessId) return;
    let cancelled = false;
    (async () => {
      try {
        const db = await getDatabase();
        const range = dayRange();
        const [today, payments, page] = await Promise.all([
          summarizeSales(db, businessId, range),
          summarizePayments(db, businessId, range),
          listSales(db, businessId, { limit: RECENT_SALES_LIMIT }),
        ]);
        if (!cancelled) setState({ key, today, payments, recent: page.items, error: null });
      } catch (error) {
        if (!cancelled) setState({ ...EMPTY, key, error: messageOf(error) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, businessId]);

  const current = state.key.startsWith(`${businessId}:`) ? state : EMPTY;
  return { today: current.today, payments: current.payments, recent: current.recent, error: current.error, loading: state.key !== key && current.recent.length === 0 };
}

type SaleState = {
  key: string;
  sale: SaleWithItems | null;
  notFound: boolean;
  error: string | null;
};

export function useSale(id: string | undefined) {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const [state, setState] = useState<SaleState>({ key: "", sale: null, notFound: false, error: null });
  const [reloads, setReloads] = useState(0);
  const key = `${businessId}:${id}:${reloads}`;

  useEffect(() => {
    if (!businessId || !id) return;
    let cancelled = false;
    (async () => {
      try {
        const sale = await getSale(await getDatabase(), businessId, id);
        if (!cancelled) setState({ key, sale, notFound: false, error: null });
      } catch (error) {
        if (cancelled) return;
        if (error instanceof SaleNotFoundError) setState({ key, sale: null, notFound: true, error: null });
        else setState({ key, sale: null, notFound: false, error: messageOf(error) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, businessId, id]);

  const settled = state.key === key;
  return {
    sale: settled ? state.sale : null,
    loading: !settled,
    notFound: settled && state.notFound,
    error: settled ? state.error : null,
    reload: () => setReloads((count) => count + 1),
  };
}
