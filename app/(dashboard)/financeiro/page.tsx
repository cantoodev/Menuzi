"use client";

import Link from "next/link";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  Banknote,
  CircleDollarSign,
  DollarSign,
  Lock,
  Plus,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { createClient } from "@/lib/supabase/client";
import { ContentCard } from "@/components/layout/content-card";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";

type CashRegister = {
  id: string;
  company_id: string;
  status: "open" | "closed";
  opening_balance: number;
  closing_balance: number | null;
  opened_at: string;
  closed_at: string | null;
};

type ClosedCashRegister = {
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

function calculateBalance(transactions: CashTransaction[]) {
  return transactions.reduce((acc, transaction) => {
    if (isCashOutTransaction(transaction.type)) {
      return acc - Number(transaction.amount);
    }

    if (isCashInTransaction(transaction.type)) {
      return acc + Number(transaction.amount);
    }

    return acc;
  }, 0);
}

function calculateBalanceByPaymentMethod(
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

function formatCurrency(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";

  return new Date(value).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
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

function getOrderPaymentTransactionDescription(orderNumber: number | null) {
  return `Pagamento do pedido #${orderNumber || "-"}`;
}

function shouldHideCanceledOrderSaleTransaction({
  transaction,
  canceledOrderPaymentDescriptions,
}: {
  transaction: CashTransaction;
  canceledOrderPaymentDescriptions: Set<string>;
}) {
  return (
    transaction.type === "sale" &&
    !!transaction.description &&
    canceledOrderPaymentDescriptions.has(transaction.description)
  );
}

function filterCanceledOrderSaleTransactions({
  transactions,
  canceledOrderPaymentDescriptions,
}: {
  transactions: CashTransaction[];
  canceledOrderPaymentDescriptions: Set<string>;
}) {
  return transactions.filter((transaction) => {
    return !shouldHideCanceledOrderSaleTransaction({
      transaction,
      canceledOrderPaymentDescriptions,
    });
  });
}

export default function FinanceiroPage() {
  const supabase = useMemo(() => createClient(), []);

  const [companyId, setCompanyId] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);

  const [cashRegister, setCashRegister] = useState<CashRegister | null>(null);
  const [transactions, setTransactions] = useState<CashTransaction[]>([]);

  const [openingBalance, setOpeningBalance] = useState("");
  const [transactionAmount, setTransactionAmount] = useState("");
  const [transactionDescription, setTransactionDescription] = useState("");
  const [closeCashModalOpen, setCloseCashModalOpen] = useState(false);

  const [closedCashRegisters, setClosedCashRegisters] = useState<
    ClosedCashRegister[]
  >([]);

  const getCanceledOrderPaymentDescriptions = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("orders")
        .select("order_number")
        .eq("company_id", currentCompanyId)
        .eq("status", "canceled");

      if (error) {
        toast.error(error.message);
        return new Set<string>();
      }

      return new Set(
        (data || []).map((order) => {
          const orderNumber =
            order.order_number === null || order.order_number === undefined
              ? null
              : Number(order.order_number);

          return getOrderPaymentTransactionDescription(orderNumber);
        })
      );
    },
    [supabase]
  );

  const getTransactions = useCallback(
    async (cashRegisterId: string, currentCompanyId: string) => {
      const [{ data, error }, canceledOrderPaymentDescriptions] =
        await Promise.all([
          supabase
            .from("cash_transactions")
            .select("id, type, amount, payment_method, description, created_at")
            .eq("cash_register_id", cashRegisterId)
            .order("created_at", { ascending: false }),
          getCanceledOrderPaymentDescriptions(currentCompanyId),
        ]);

      if (error) {
        toast.error(error.message);
        return [];
      }

      return filterCanceledOrderSaleTransactions({
        transactions: (data || []) as CashTransaction[],
        canceledOrderPaymentDescriptions,
      });
    },
    [getCanceledOrderPaymentDescriptions, supabase]
  );

  const getOpenCashRegister = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("cash_registers")
        .select("*")
        .eq("company_id", currentCompanyId)
        .eq("status", "open")
        .order("opened_at", { ascending: false })
        .limit(1);

      if (error) {
        toast.error(error.message);
        return null;
      }

      return (data?.[0] || null) as CashRegister | null;
    },
    [supabase]
  );

  const getClosedCashRegisters = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("cash_registers")
        .select(
          "id, status, opening_balance, closing_balance, opened_at, closed_at"
        )
        .eq("company_id", currentCompanyId)
        .eq("status", "closed")
        .order("closed_at", { ascending: false })
        .limit(10);

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as ClosedCashRegister[];
    },
    [supabase]
  );

  const loadCompanyData = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    const { data, error } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (error) {
      toast.error(error.message);
      return;
    }

    const currentCompanyId = data?.[0]?.company_id;

    if (!currentCompanyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    const [currentCashRegister, closedRegistersData] = await Promise.all([
      getOpenCashRegister(currentCompanyId),
      getClosedCashRegisters(currentCompanyId),
    ]);

    const transactionsData = currentCashRegister
      ? await getTransactions(currentCashRegister.id, currentCompanyId)
      : [];

    setProfileId(user.id);
    setCompanyId(currentCompanyId);
    setCashRegister(currentCashRegister);
    setTransactions(transactionsData);
    setClosedCashRegisters(closedRegistersData);
  }, [
    getClosedCashRegisters,
    getOpenCashRegister,
    getTransactions,
    supabase,
  ]);

  const refreshClosedCashRegisters = useCallback(
    async (currentCompanyId: string) => {
      const closedRegistersData =
        await getClosedCashRegisters(currentCompanyId);

      setClosedCashRegisters(closedRegistersData);
    },
    [getClosedCashRegisters]
  );

  const refreshOpenCashRegister = useCallback(
    async (currentCompanyId: string) => {
      const currentCashRegister = await getOpenCashRegister(currentCompanyId);
      const transactionsData = currentCashRegister
        ? await getTransactions(currentCashRegister.id, currentCompanyId)
        : [];

      setCashRegister(currentCashRegister);
      setTransactions(transactionsData);
    },
    [getOpenCashRegister, getTransactions]
  );

  async function handleOpenCashRegister(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!companyId || !profileId) {
      toast.error("Empresa ou usuário não encontrado.");
      return;
    }

    const formattedOpeningBalance = Number(
      openingBalance.replace(",", ".") || 0
    );

    if (Number.isNaN(formattedOpeningBalance) || formattedOpeningBalance < 0) {
      toast.warning("Informe um saldo inicial válido.");
      return;
    }

    const { data, error } = await supabase
      .from("cash_registers")
      .insert({
        company_id: companyId,
        opened_by: profileId,
        opening_balance: formattedOpeningBalance,
        status: "open",
      })
      .select("*")
      .single();

    if (error) {
      toast.error(error.message);
      return;
    }

    const currentCashRegister = data as CashRegister;

    const { error: transactionError } = await supabase
      .from("cash_transactions")
      .insert({
        company_id: companyId,
        cash_register_id: currentCashRegister.id,
        type: "opening",
        amount: formattedOpeningBalance,
        payment_method: "money",
        description: "Abertura de caixa",
      });

    if (transactionError) {
      toast.error(transactionError.message);
      return;
    }

    const transactionsData = await getTransactions(currentCashRegister.id, companyId);

    setOpeningBalance("");
    setCashRegister(currentCashRegister);
    setTransactions(transactionsData);

    toast.success("Caixa aberto com sucesso!");
  }

  async function handleCreateTransaction(type: "supply" | "withdraw") {
    if (!companyId || !cashRegister) {
      toast.error("Nenhum caixa aberto encontrado.");
      return;
    }

    const amount = Number(transactionAmount.replace(",", ".") || 0);

    if (Number.isNaN(amount) || amount <= 0) {
      toast.warning("Informe um valor válido.");
      return;
    }

    const transactionType = type === "supply" ? "income" : "expense";
    const defaultDescription =
      type === "supply" ? "Reforço de caixa" : "Sangria de caixa";

    const { error } = await supabase.from("cash_transactions").insert({
      company_id: companyId,
      cash_register_id: cashRegister.id,
      type: transactionType,
      amount,
      payment_method: "money",
      description: transactionDescription || defaultDescription,
    });

    if (error) {
      toast.error(error.message);
      return;
    }

    const transactionsData = await getTransactions(cashRegister.id, companyId);

    setTransactionAmount("");
    setTransactionDescription("");
    setTransactions(transactionsData);

    toast.success(
      type === "supply" ? "Reforço registrado!" : "Sangria registrada!"
    );
  }

  async function handleCloseCashRegister() {
    if (!cashRegister) return;

    const finalBalance = calculateBalance(transactions);

    const { error: closeError } = await supabase
      .from("cash_registers")
      .update({
        status: "closed",
        closing_balance: finalBalance,
        closed_at: new Date().toISOString(),
      })
      .eq("id", cashRegister.id);

    if (closeError) {
      toast.error(closeError.message);
      return;
    }

    const { error: transactionError } = await supabase
      .from("cash_transactions")
      .insert({
        company_id: cashRegister.company_id,
        cash_register_id: cashRegister.id,
        type: "closing",
        amount: finalBalance,
        payment_method: null,
        description: "Fechamento de caixa",
      });

    if (transactionError) {
      toast.error(transactionError.message);
      return;
    }

    const currentCompanyId = cashRegister.company_id;

    setCloseCashModalOpen(false);
    setCashRegister(null);
    setTransactions([]);

    await refreshClosedCashRegisters(currentCompanyId);

    toast.success("Caixa fechado com sucesso!");
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadCompanyData();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadCompanyData]);

  const currentBalance = calculateBalance(transactions);

  const moneyBalance = calculateBalanceByPaymentMethod(transactions, "money");
  const pixBalance = calculateBalanceByPaymentMethod(transactions, "pix");
  const debitCardBalance = calculateBalanceByPaymentMethod(
    transactions,
    "debit_card"
  );
  const creditCardBalance = calculateBalanceByPaymentMethod(
    transactions,
    "credit_card"
  );
  const cardsBalance = debitCardBalance + creditCardBalance;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Controle de Caixa"
        description="Acompanhe o caixa em tempo real com saldo, formas de pagamento, sangrias, reforços e histórico de fechamentos."
      />

      {!cashRegister ? (
        <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <div className="overflow-hidden rounded-[2rem] border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <div className="relative overflow-hidden bg-neutral-950 p-6 text-white dark:bg-neutral-900">
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-orange-500/25 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-14 left-10 h-36 w-36 rounded-full bg-green-500/20 blur-3xl" />

              <div className="relative">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-white ring-1 ring-white/10">
                  <Wallet className="h-5 w-5" />
                </div>

                <p className="mt-6 text-sm font-medium text-white/60">
                  Status do caixa
                </p>

                <h2 className="mt-2 text-3xl font-semibold tracking-tight">
                  Caixa fechado
                </h2>

                <p className="mt-3 max-w-xl text-sm leading-6 text-white/65">
                  Abra o caixa para começar a registrar vendas, reforços,
                  sangrias e pagamentos do expediente.
                </p>
              </div>
            </div>

            <form onSubmit={handleOpenCashRegister} className="p-6">
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Saldo inicial em dinheiro
              </label>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="flex h-12 flex-1 items-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 transition focus-within:border-orange-500 focus-within:bg-white dark:border-neutral-800 dark:bg-neutral-950 dark:focus-within:border-orange-500">
                  <span className="text-sm font-semibold text-neutral-400">
                    R$
                  </span>

                  <input
                    type="text"
                    placeholder="Ex: 100,00"
                    value={openingBalance}
                    onChange={(e) => setOpeningBalance(e.target.value)}
                    className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-neutral-950 px-5 text-sm font-semibold text-white transition hover:bg-neutral-800 dark:bg-neutral-50 dark:text-neutral-950 dark:hover:bg-neutral-200"
                >
                  <Wallet className="h-4 w-4" />
                  Abrir caixa
                </button>
              </div>

              <p className="mt-3 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                O saldo inicial será registrado como a primeira movimentação do
                caixa aberto.
              </p>
            </form>
          </div>

          <ContentCard
            title="Últimos fechamentos"
            description="Resumo rápido dos caixas encerrados recentemente."
          >
            {closedCashRegisters.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="Nenhum caixa fechado"
                description="Os caixas fechados aparecerão aqui após o encerramento das operações."
              />
            ) : (
              <div className="space-y-3">
                {closedCashRegisters.slice(0, 4).map((register) => (
                  <Link
                    key={register.id}
                    href={`/financeiro/${register.id}`}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-800/70"
                  >
                    <div>
                      <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        {formatDateTime(register.closed_at)}
                      </p>

                      <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                        Aberto em {formatDateTime(register.opened_at)}
                      </p>
                    </div>

                    <p className="text-sm font-bold text-orange-600 dark:text-orange-400">
                      {formatCurrency(register.closing_balance)}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </ContentCard>
        </div>
      ) : (
        <div className="space-y-6">
          <section className="overflow-hidden rounded-[2rem] border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <div className="relative overflow-hidden bg-neutral-950 p-6 text-white dark:bg-neutral-900 sm:p-7">
              <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-orange-500/25 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-20 left-10 h-48 w-48 rounded-full bg-green-500/20 blur-3xl" />

              <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/80 ring-1 ring-white/10">
                    <span className="h-2 w-2 rounded-full bg-green-400" />
                    Caixa aberto
                  </div>

                  <p className="mt-6 text-sm font-medium text-white/55">
                    Saldo atual
                  </p>

                  <h2 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
                    {formatCurrency(currentBalance)}
                  </h2>

                  <p className="mt-3 text-sm leading-6 text-white/60">
                    Aberto em {formatDateTime(cashRegister.opened_at)} • Saldo
                    inicial {formatCurrency(cashRegister.opening_balance)}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-3xl bg-white/10 p-2 ring-1 ring-white/10 backdrop-blur">
                  <div className="rounded-2xl bg-white/10 px-4 py-3">
                    <p className="text-[11px] font-medium text-white/55">
                      Entradas
                    </p>

                    <p className="mt-1 text-sm font-semibold text-white">
                      {
                        transactions.filter((transaction) =>
                          isCashInTransaction(transaction.type)
                        ).length
                      }
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/10 px-4 py-3">
                    <p className="text-[11px] font-medium text-white/55">
                      Saídas
                    </p>

                    <p className="mt-1 text-sm font-semibold text-white">
                      {
                        transactions.filter((transaction) =>
                          isCashOutTransaction(transaction.type)
                        ).length
                      }
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/10 px-4 py-3">
                    <p className="text-[11px] font-medium text-white/55">
                      Total
                    </p>

                    <p className="mt-1 text-sm font-semibold text-white">
                      {transactions.length}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-px bg-neutral-200 dark:bg-neutral-800 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: "Dinheiro",
                  value: moneyBalance,
                  helper: "Disponível no caixa físico",
                },
                {
                  label: "Pix",
                  value: pixBalance,
                  helper: "Pagamentos instantâneos",
                },
                {
                  label: "Débito",
                  value: debitCardBalance,
                  helper: "Recebido em cartão",
                },
                {
                  label: "Crédito",
                  value: creditCardBalance,
                  helper: "Recebido em cartão",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="bg-white p-5 dark:bg-neutral-900"
                >
                  <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                    {item.label}
                  </p>

                  <p className="mt-2 text-2xl font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
                    {formatCurrency(item.value)}
                  </p>

                  <p className="mt-1 text-xs text-neutral-400 dark:text-neutral-500">
                    {item.helper}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
            <ContentCard
              title="Movimentações"
              description="Entradas e saídas registradas no caixa aberto."
            >
              {transactions.length === 0 ? (
                <EmptyState
                  icon={Banknote}
                  title="Nenhuma movimentação"
                  description="As movimentações do caixa aparecerão aqui."
                />
              ) : (
                <div className="space-y-2">
                  {transactions.map((transaction) => {
                    const isOut = isCashOutTransaction(transaction.type);

                    return (
                      <div
                        key={transaction.id}
                        className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-4 transition hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-900"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                              isOut
                                ? "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400"
                                : "bg-green-50 text-green-600 dark:bg-green-500/10 dark:text-green-400"
                            }`}
                          >
                            {isOut ? (
                              <DollarSign className="h-4 w-4" />
                            ) : (
                              <Plus className="h-4 w-4" />
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                                {transaction.description || "Sem descrição"}
                              </p>

                              <span
                                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${getTransactionClass(
                                  transaction.type
                                )}`}
                              >
                                {getTransactionLabel(transaction.type)}
                              </span>
                            </div>

                            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                              {formatDateTime(transaction.created_at)}
                              {transaction.payment_method
                                ? ` • ${transaction.payment_method}`
                                : ""}
                            </p>
                          </div>
                        </div>

                        <p
                          className={`shrink-0 text-sm font-bold ${
                            isOut
                              ? "text-red-600 dark:text-red-400"
                              : "text-green-600 dark:text-green-400"
                          }`}
                        >
                          {isOut ? "-" : "+"} {formatCurrency(transaction.amount)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </ContentCard>

            <div className="space-y-6">
              <ContentCard
                title="Nova movimentação"
                description="Registre reforço ou sangria de forma rápida."
              >
                <div className="space-y-4">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Valor
                    </label>

                    <div className="flex h-11 items-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-3 transition focus-within:border-orange-500 focus-within:bg-white dark:border-neutral-800 dark:bg-neutral-950">
                      <span className="text-sm font-semibold text-neutral-400">
                        R$
                      </span>

                      <input
                        type="text"
                        placeholder="Ex: 50,00"
                        value={transactionAmount}
                        onChange={(e) => setTransactionAmount(e.target.value)}
                        className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Descrição
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: Compra de troco"
                      value={transactionDescription}
                      onChange={(e) =>
                        setTransactionDescription(e.target.value)
                      }
                      className="h-11 w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 focus:bg-white dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleCreateTransaction("supply")}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700"
                    >
                      <Plus className="h-4 w-4" />
                      Reforço
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCreateTransaction("withdraw")}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
                    >
                      <DollarSign className="h-4 w-4" />
                      Sangria
                    </button>
                  </div>
                </div>
              </ContentCard>

              <div className="rounded-[1.75rem] border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">
                  <Lock className="h-4 w-4" />
                </div>

                <h3 className="mt-4 font-semibold text-neutral-950 dark:text-neutral-50">
                  Fechamento do caixa
                </h3>

                <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                  Finalize o expediente após conferir as movimentações e os
                  valores por forma de pagamento.
                </p>

                <button
                  type="button"
                  onClick={() => setCloseCashModalOpen(true)}
                  className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-neutral-950 px-4 text-sm font-semibold text-white transition hover:bg-neutral-800 dark:bg-neutral-50 dark:text-neutral-950 dark:hover:bg-neutral-200"
                >
                  <Lock className="h-4 w-4" />
                  Fechar caixa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ContentCard
        title="Histórico de caixas"
        description="Consulte os últimos caixas fechados do estabelecimento."
      >
        {closedCashRegisters.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="Nenhum caixa fechado"
            description="Os caixas fechados aparecerão aqui após o encerramento das operações."
          />
        ) : (
          <div className="space-y-3">
            {closedCashRegisters.map((register) => (
              <div
                key={register.id}
                className="grid gap-4 rounded-2xl border border-neutral-200 bg-white p-4 transition hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-900 md:grid-cols-[1fr_1fr_1fr_1fr_auto] md:items-center"
              >
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">
                    Abertura
                  </p>

                  <p className="mt-1 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    {formatDateTime(register.opened_at)}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">
                    Fechamento
                  </p>

                  <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">
                    {formatDateTime(register.closed_at)}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:text-right">
                    Saldo inicial
                  </p>

                  <p className="mt-1 text-sm font-semibold text-neutral-950 dark:text-neutral-50 md:text-right">
                    {formatCurrency(register.opening_balance)}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:text-right">
                    Saldo final
                  </p>

                  <p className="mt-1 text-sm font-bold text-orange-600 dark:text-orange-400 md:text-right">
                    {formatCurrency(register.closing_balance)}
                  </p>
                </div>

                <div className="md:text-right">
                  <Link
                    href={`/financeiro/${register.id}`}
                    className="inline-flex h-9 items-center justify-center rounded-xl border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  >
                    Ver detalhes
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </ContentCard>

      <Dialog open={closeCashModalOpen} onOpenChange={setCloseCashModalOpen}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Fechar caixa</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Confira os valores antes de finalizar o caixa.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-[1.75rem] border border-neutral-200 bg-neutral-950 p-5 text-white dark:border-neutral-800">
              <p className="text-sm text-white/55">Saldo final</p>

              <p className="mt-2 text-4xl font-semibold tracking-tight">
                {formatCurrency(currentBalance)}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ["Dinheiro", moneyBalance],
                ["Pix", pixBalance],
                ["Débito", debitCardBalance],
                ["Crédito", creditCardBalance],
              ].map(([label, value]) => (
                <div
                  key={String(label)}
                  className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900"
                >
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    {label}
                  </p>

                  <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
                    {formatCurrency(Number(value))}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Movimentações registradas
              </p>

              <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
                {transactions.length} movimentação(ões)
              </p>
            </div>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setCloseCashModalOpen(false)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            <button
              type="button"
              onClick={handleCloseCashRegister}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-neutral-950 px-4 text-sm font-semibold text-white transition hover:bg-neutral-800 dark:bg-neutral-50 dark:text-neutral-950 dark:hover:bg-neutral-200"
            >
              Confirmar fechamento
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}