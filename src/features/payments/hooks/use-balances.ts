import { useEffect, useState } from "react";

import { getDatabase } from "@/database/db";
import type { BalanceAdjustment, Balances, PaymentTotals } from "@/domain/payment";
import { NO_PAYMENT_TOTALS, NO_WALLET_TOTALS } from "@/domain/payment";
import { dayRange } from "@/features/sales/services/sale.service";
import { useAppStore } from "@/stores/app-store";
import { useBalanceStore } from "@/stores/balance-store";
import { useBankStore } from "@/stores/bank-store";
import { useSaleStore } from "@/stores/sale-store";

import { getBalances, listBalanceAdjustments, summarizePayments } from "../services/balance.service";

type BalancesState = {
  key: string;
  balances: Balances;
  today: PaymentTotals;
  adjustments: BalanceAdjustment[];
  error: string | null;
};

const NO_BALANCES: Balances = { cash: 0, wallets: NO_WALLET_TOTALS, banks: [], openings: { cash: 0, wallets: NO_WALLET_TOTALS } };
const EMPTY: BalancesState = { key: "", balances: NO_BALANCES, today: NO_PAYMENT_TOTALS, adjustments: [], error: null };

export function useBalances() {
  const businessId = useAppStore((state) => state.activeBusiness?.id ?? null);
  const saleRevision = useSaleStore((state) => state.revision);
  const balanceRevision = useBalanceStore((state) => state.revision);
  const bankRevision = useBankStore((state) => state.revision);
  const [state, setState] = useState<BalancesState>(EMPTY);
  const [reloads, setReloads] = useState(0);
  const key = `${businessId}:${saleRevision}:${balanceRevision}:${bankRevision}:${reloads}`;

  useEffect(() => {
    if (!businessId) return;
    let cancelled = false;
    (async () => {
      try {
        const db = await getDatabase();
        const [balances, today, adjustments] = await Promise.all([
          getBalances(db, businessId),
          summarizePayments(db, businessId, dayRange()),
          listBalanceAdjustments(db, businessId),
        ]);
        if (!cancelled) setState({ key, balances, today, adjustments, error: null });
      } catch (error) {
        if (!cancelled) setState({ ...EMPTY, key, error: error instanceof Error ? error.message : String(error) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, businessId]);

  const current = state.key.startsWith(`${businessId}:`) ? state : EMPTY;
  return {
    ...current,
    loading: state.key === "" || !state.key.startsWith(`${businessId}:`),
    reload: () => setReloads((count) => count + 1),
  };
}
