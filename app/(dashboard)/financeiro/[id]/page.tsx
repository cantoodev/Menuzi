"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Banknote,
  CircleDollarSign,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { ContentCard } from "@/components/layout/content-card";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";

type CashRegister = {
  id: string;
  status: "open" | "closed";
  opening_balance: number;
  closing_balance: number | null;
  opened_at: string;
  closed_at: string | null;
};

type CashTransaction = {
  id: string;
  type: string;
  amount: number;
  payment_method: string | null;
  description: string | null;
  created_at: string;
};

function isCashOutTransaction(type: string) {
  return type === "expense" || type === "withdraw";
}

function isCashInTransaction(type: string) {
  return (
    type === "opening" ||
    type === "income" ||
    type === "supply" ||
    type === "sale"
  );
}

function getTransactionLabel(type: string) {
  const labels: Record<string, string> = {
    opening: "Abertura",
    sale: "Venda",
    income: "Reforço",
    supply: "Reforço",
    expense: "Sangria",
    withdraw: "Sangria",
    closing: "Fechamento",
  };

  return labels[type] || type;
}

function getTransactionClass(type: string) {
  if (isCashOutTransaction(type)) {
    return "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400";
  }

  if (type === "sale") {
    return "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400";
  }

  if (type === "income" || type === "supply") {
    return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400";
  }

  return "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-400";
}

function getPaymentMethodLabel(method: string | null) {
  if (!method) return "-";

  const methods: Record<string, string> = {
    pix: "Pix",
    money: "Dinheiro",
    debit_card: "Débito",
    credit_card: "Crédito",
  };

  return methods[method] || method;
}

function calculateByPaymentMethod(
  transactions: CashTransaction[],
  method: string
) {
  return transactions
    .filter((transaction) => transaction.payment_method === method)
    .reduce((acc, transaction) => {
      if (isCashOutTransaction(transaction.type)) {
        return acc - Number(transaction.amount);
      }

      if (isCashInTransaction(transaction.type)) {
        return acc + Number(transaction.amount);
      }

      return acc;
    }, 0);
}

function calculateSalesTotal(transactions: CashTransaction[]) {
  return transactions
    .filter((transaction) => transaction.type === "sale")
    .reduce((acc, transaction) => acc + Number(transaction.amount), 0);
}

function calculateWithdrawTotal(transactions: CashTransaction[]) {
  return transactions
    .filter((transaction) => isCashOutTransaction(transaction.type))
    .reduce((acc, transaction) => acc + Number(transaction.amount), 0);
}

function calculateSupplyTotal(transactions: CashTransaction[]) {
  return transactions
    .filter((transaction) => transaction.type === "income" || transaction.type === "supply")
    .reduce((acc, transaction) => acc + Number(transaction.amount), 0);
}

export default function CaixaDetalhesPage() {
  const supabase = useMemo(() => createClient(), []);
  const params = useParams<{ id: string }>();
  const cashRegisterId = params.id;

  const [cashRegister, setCashRegister] = useState<CashRegister | null>(null);
  const [transactions, setTransactions] = useState<CashTransaction[]>([]);

  const getCashRegister = useCallback(async () => {
    const { data, error } = await supabase
      .from("cash_registers")
      .select(
        "id, status, opening_balance, closing_balance, opened_at, closed_at"
      )
      .eq("id", cashRegisterId)
      .limit(1);

    if (error) {
      toast.error(error.message);
      return null;
    }

    return (data?.[0] || null) as CashRegister | null;
  }, [cashRegisterId, supabase]);

  const getTransactions = useCallback(async () => {
    const { data, error } = await supabase
      .from("cash_transactions")
      .select("id, type, amount, payment_method, description, created_at")
      .eq("cash_register_id", cashRegisterId)
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(error.message);
      return [];
    }

    return (data || []) as CashTransaction[];
  }, [cashRegisterId, supabase]);

  const loadCashRegisterDetails = useCallback(async () => {
    const [cashRegisterData, transactionsData] = await Promise.all([
      getCashRegister(),
      getTransactions(),
    ]);

    setCashRegister(cashRegisterData);
    setTransactions(transactionsData);
  }, [getCashRegister, getTransactions]);

  useEffect(() => {
    if (!cashRegisterId) return;

    const timeoutId = window.setTimeout(() => {
      void loadCashRegisterDetails();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [cashRegisterId, loadCashRegisterDetails]);

  const salesTotal = calculateSalesTotal(transactions);
  const withdrawTotal = calculateWithdrawTotal(transactions);
  const supplyTotal = calculateSupplyTotal(transactions);

  const moneyTotal = calculateByPaymentMethod(transactions, "money");
  const pixTotal = calculateByPaymentMethod(transactions, "pix");
  const debitCardTotal = calculateByPaymentMethod(transactions, "debit_card");
  const creditCardTotal = calculateByPaymentMethod(transactions, "credit_card");

  return (
    <div>
      <Link
        href="/financeiro"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-neutral-500 transition hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-50"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar para financeiro
      </Link>

      <PageHeader
        title="Detalhes do Caixa"
        description="Confira o resumo financeiro e todas as movimentações registradas neste caixa."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Saldo inicial
              </p>

              <h2 className="mt-3 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
                {Number(cashRegister?.opening_balance || 0).toLocaleString(
                  "pt-BR",
                  {
                    style: "currency",
                    currency: "BRL",
                  }
                )}
              </h2>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-500/10">
              <Wallet className="h-5 w-5 text-orange-500" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Saldo final
              </p>

              <h2 className="mt-3 text-2xl font-bold text-orange-600 dark:text-orange-400">
                {Number(cashRegister?.closing_balance || 0).toLocaleString(
                  "pt-BR",
                  {
                    style: "currency",
                    currency: "BRL",
                  }
                )}
              </h2>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 dark:bg-green-500/10">
              <CircleDollarSign className="h-5 w-5 text-green-500" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Total em vendas
          </p>

          <h2 className="mt-3 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
            {salesTotal.toLocaleString("pt-BR", {
              style: "currency",
              currency: "BRL",
            })}
          </h2>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Movimentações
          </p>

          <h2 className="mt-3 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
            {transactions.length}
          </h2>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
        <ContentCard
          title="Movimentações do caixa"
          description="Entradas, saídas, vendas, sangrias, reforços e fechamento."
        >
          {transactions.length === 0 ? (
            <EmptyState
              icon={Banknote}
              title="Nenhuma movimentação encontrada"
              description="Não há movimentações registradas neste caixa."
            />
          ) : (
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {transactions.map((transaction) => (
                <div
                  key={transaction.id}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${getTransactionClass(
                          transaction.type
                        )}`}
                      >
                        {getTransactionLabel(transaction.type)}
                      </span>

                      <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
                        {getPaymentMethodLabel(transaction.payment_method)}
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-medium text-neutral-950 dark:text-neutral-50">
                      {transaction.description || "Sem descrição"}
                    </p>

                    <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                      {new Date(transaction.created_at).toLocaleDateString(
                        "pt-BR",
                        {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        }
                      )}
                    </p>
                  </div>

                  <p
                    className={`font-semibold ${
                      isCashOutTransaction(transaction.type)
                        ? "text-red-600 dark:text-red-400"
                        : "text-green-600 dark:text-green-400"
                    }`}
                  >
                    {isCashOutTransaction(transaction.type) ? "-" : "+"}{" "}
                    {Number(transaction.amount).toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
                  </p>
                </div>
              ))}
            </div>
          )}
        </ContentCard>

        <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <ContentCard title="Resumo por pagamento">
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <span className="text-sm text-neutral-500 dark:text-neutral-400">
                  Dinheiro
                </span>

                <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                  {moneyTotal.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <span className="text-sm text-neutral-500 dark:text-neutral-400">
                  Pix
                </span>

                <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                  {pixTotal.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <span className="text-sm text-neutral-500 dark:text-neutral-400">
                  Débito
                </span>

                <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                  {debitCardTotal.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <span className="text-sm text-neutral-500 dark:text-neutral-400">
                  Crédito
                </span>

                <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                  {creditCardTotal.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </span>
              </div>
            </div>
          </ContentCard>

          <ContentCard title="Resumo operacional">
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <span className="text-sm text-neutral-500 dark:text-neutral-400">
                  Reforços
                </span>

                <span className="font-semibold text-blue-600 dark:text-blue-400">
                  {supplyTotal.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <span className="text-sm text-neutral-500 dark:text-neutral-400">
                  Sangrias
                </span>

                <span className="font-semibold text-red-600 dark:text-red-400">
                  {withdrawTotal.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <span className="text-sm text-neutral-500 dark:text-neutral-400">
                  Status
                </span>

                <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                  {cashRegister?.status === "closed" ? "Fechado" : "Aberto"}
                </span>
              </div>
            </div>
          </ContentCard>
        </div>
      </div>
    </div>
  );
}