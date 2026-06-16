"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  CreditCard,
  DollarSign,
  RefreshCw,
  ReceiptText,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { ContentCard } from "@/components/layout/content-card";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";

type Period = "today" | "7days" | "30days" | "custom";

type Payment = {
  payment_method: string;
  amount: number;
};

type Order = {
  id: string;
  total: number;
  status: string;
  created_at: string;
  tables:
    | {
        number: string;
      }
    | {
        number: string;
      }[]
    | null;
  payments: Payment | Payment[] | null;
};

type OrderItem = {
  id: string;
  quantity: number;
  price: number;
  canceled: boolean | null;
  orders:
    | {
        company_id: string;
        status: string;
        created_at: string;
      }
    | {
        company_id: string;
        status: string;
        created_at: string;
      }[]
    | null;
  products:
    | {
        id: string;
        name: string;
      }
    | {
        id: string;
        name: string;
      }[]
    | null;
};

type BestSellingProduct = {
  id: string;
  name: string;
  quantity: number;
  total: number;
};

function getReportStartDate(period: Period, startDate: string) {
  const date = new Date();

  if (period === "custom" && startDate) {
    return new Date(`${startDate}T00:00:00`).toISOString();
  }

  if (period === "today") {
    date.setHours(0, 0, 0, 0);
    return date.toISOString();
  }

  if (period === "7days") {
    date.setDate(date.getDate() - 7);
    date.setHours(0, 0, 0, 0);
    return date.toISOString();
  }

  date.setDate(date.getDate() - 30);
  date.setHours(0, 0, 0, 0);

  return date.toISOString();
}

function getReportEndDate(period: Period, endDate: string) {
  if (period === "custom" && endDate) {
    return new Date(`${endDate}T23:59:59`).toISOString();
  }

  return new Date().toISOString();
}

function getTableNumber(order: Order) {
  if (!order.tables) return "Sem mesa";

  if (Array.isArray(order.tables)) {
    return order.tables[0]?.number || "Sem mesa";
  }

  return order.tables.number || "Sem mesa";
}

function getPayments(order: Order): Payment[] {
  if (!order.payments) return [];

  if (Array.isArray(order.payments)) {
    return order.payments;
  }

  return [order.payments];
}

function getPaymentMethodLabel(method: string | null | undefined) {
  if (!method) return "Pendente";

  const methods: Record<string, string> = {
    pix: "Pix",
    money: "Dinheiro",
    debit_card: "Débito",
    credit_card: "Crédito",
  };

  return methods[method] || method;
}

function getPaymentSummaryLabel(order: Order) {
  const orderPayments = getPayments(order);

  if (orderPayments.length === 0) {
    return "Pendente";
  }

  if (orderPayments.length === 1) {
    return getPaymentMethodLabel(orderPayments[0].payment_method);
  }

  return "Múltiplos pagamentos";
}

function getOrderPaymentTotal(order: Order) {
  return getPayments(order).reduce((acc, payment) => {
    return acc + Number(payment.amount);
  }, 0);
}

function getOrderFromItem(item: OrderItem) {
  if (!item.orders) return null;

  if (Array.isArray(item.orders)) {
    return item.orders[0] || null;
  }

  return item.orders;
}

function getProductFromItem(item: OrderItem) {
  if (!item.products) return null;

  if (Array.isArray(item.products)) {
    return item.products[0] || null;
  }

  return item.products;
}

function calculatePaymentMethodTotal(orders: Order[], method: string) {
  return orders.reduce((acc, order) => {
    const orderPayments = getPayments(order);

    const paymentTotal = orderPayments.reduce((paymentAcc, payment) => {
      if (payment.payment_method !== method) {
        return paymentAcc;
      }

      return paymentAcc + Number(payment.amount);
    }, 0);

    return acc + paymentTotal;
  }, 0);
}

function getPeriodLabel(period: Period, startDate: string, endDate: string) {
  if (period === "today") return "Hoje";
  if (period === "7days") return "Últimos 7 dias";
  if (period === "30days") return "Últimos 30 dias";

  return `${startDate || "Data inicial"} até ${endDate || "Data final"}`;
}

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export default function RelatoriosPage() {
  const supabase = useMemo(() => createClient(), []);

  const [orders, setOrders] = useState<Order[]>([]);
  const [bestSellingProducts, setBestSellingProducts] = useState<
    BestSellingProduct[]
  >([]);

  const [period, setPeriod] = useState<Period>("today");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [loading, setLoading] = useState(true);

  const getCompanyId = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    const { data, error } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (error) {
      toast.error(error.message);
      return null;
    }

    return data?.[0]?.company_id || null;
  }, [supabase]);

  const getOrders = useCallback(
    async (companyId: string) => {
      const { data, error } = await supabase
        .from("orders")
        .select(
          `
          id,
          total,
          status,
          created_at,
          tables:table_id (
            number
          ),
          payments (
            payment_method,
            amount
          )
        `
        )
        .eq("company_id", companyId)
        .eq("status", "closed")
        .gte("created_at", getReportStartDate(period, startDate))
        .lte("created_at", getReportEndDate(period, endDate))
        .order("created_at", { ascending: false });

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as unknown as Order[];
    },
    [endDate, period, startDate, supabase]
  );

  const getBestSellingProducts = useCallback(
    async (companyId: string) => {
      const { data, error } = await supabase
        .from("order_items")
        .select(
          `
          id,
          quantity,
          price,
          canceled,
          orders:order_id (
            company_id,
            status,
            created_at
          ),
          products:product_id (
            id,
            name
          )
        `
        )
        .gte("created_at", getReportStartDate(period, startDate))
        .lte("created_at", getReportEndDate(period, endDate));

      if (error) {
        toast.error(error.message);
        return [];
      }

      const groupedProducts: Record<string, BestSellingProduct> = {};

      ((data || []) as unknown as OrderItem[]).forEach((item) => {
        const order = getOrderFromItem(item);
        const product = getProductFromItem(item);

        if (!order || !product) return;
        if (order.company_id !== companyId) return;
        if (order.status !== "closed") return;
        if (item.canceled) return;

        if (!groupedProducts[product.id]) {
          groupedProducts[product.id] = {
            id: product.id,
            name: product.name,
            quantity: 0,
            total: 0,
          };
        }

        groupedProducts[product.id].quantity += Number(item.quantity);
        groupedProducts[product.id].total +=
          Number(item.quantity) * Number(item.price);
      });

      return Object.values(groupedProducts)
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 5);
    },
    [endDate, period, startDate, supabase]
  );

  const loadReports = useCallback(async () => {
    if (period === "custom" && (!startDate || !endDate)) {
      toast.warning("Selecione a data inicial e final.");
      return;
    }

    setLoading(true);

    const companyId = await getCompanyId();

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      setLoading(false);
      return;
    }

    const [ordersData, rankingData] = await Promise.all([
      getOrders(companyId),
      getBestSellingProducts(companyId),
    ]);

    setOrders(ordersData);
    setBestSellingProducts(rankingData);

    setLoading(false);
  }, [
    endDate,
    getBestSellingProducts,
    getCompanyId,
    getOrders,
    period,
    startDate,
  ]);

  useEffect(() => {
    if (period === "custom") return;

    const timeoutId = window.setTimeout(() => {
      void loadReports();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadReports, period]);

  const totalSold = orders.reduce((acc, order) => {
    return acc + Number(order.total);
  }, 0);

  const averageTicket = orders.length > 0 ? totalSold / orders.length : 0;

  const totalPayments = orders.reduce((acc, order) => {
    return acc + getOrderPaymentTotal(order);
  }, 0);

  return (
    <div>
      <PageHeader
        title="Relatórios de Vendas"
        description="Acompanhe vendas, faturamento, ticket médio, produtos mais vendidos e formas de pagamento por período."
      />

      <div className="mb-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { label: "Hoje", value: "today" },
            { label: "Últimos 7 dias", value: "7days" },
            { label: "Últimos 30 dias", value: "30days" },
            { label: "Personalizado", value: "custom" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setPeriod(item.value as Period)}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                period === item.value
                  ? "bg-orange-500 text-white"
                  : "border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-50"
              }`}
            >
              {item.label}
            </button>
          ))}

          <button
            type="button"
            onClick={loadReports}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <RefreshCw className="h-4 w-4" />
            Atualizar
          </button>
        </div>

        {period === "custom" && (
          <div className="grid gap-4 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900 sm:grid-cols-[1fr_1fr_auto]">
            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Data inicial
              </label>

              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Data final
              </label>

              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={loadReports}
                className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 sm:w-auto"
              >
                Aplicar filtro
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Total vendido
              </p>

              <h2 className="mt-3 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
                {formatMoney(totalSold)}
              </h2>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 dark:bg-green-500/10">
              <DollarSign className="h-5 w-5 text-green-500" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Vendas fechadas
              </p>

              <h2 className="mt-3 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
                {orders.length}
              </h2>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-500/10">
              <ReceiptText className="h-5 w-5 text-orange-500" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Ticket médio
              </p>

              <h2 className="mt-3 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
                {formatMoney(averageTicket)}
              </h2>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/10">
              <TrendingUp className="h-5 w-5 text-blue-500" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Total recebido
              </p>

              <h2 className="mt-3 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
                {formatMoney(totalPayments)}
              </h2>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50 dark:bg-purple-500/10">
              <CreditCard className="h-5 w-5 text-purple-500" />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[360px_1fr]">
        <div className="space-y-6">
          <ContentCard
            title="Formas de pagamento"
            description="Total recebido por método, considerando múltiplos pagamentos por venda."
          >
            <div className="space-y-3">
              {[
                { label: "Pix", value: "pix" },
                { label: "Dinheiro", value: "money" },
                { label: "Débito", value: "debit_card" },
                { label: "Crédito", value: "credit_card" },
              ].map((method) => (
                <div
                  key={method.value}
                  className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                >
                  <span className="text-sm text-neutral-500 dark:text-neutral-400">
                    {method.label}
                  </span>

                  <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                    {formatMoney(
                      calculatePaymentMethodTotal(orders, method.value)
                    )}
                  </span>
                </div>
              ))}
            </div>
          </ContentCard>

          <ContentCard
            title="Produtos mais vendidos"
            description="Ranking dos produtos com maior quantidade vendida."
          >
            {bestSellingProducts.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="Nenhum produto vendido"
                description="Os produtos mais vendidos aparecerão aqui conforme as vendas forem registradas."
              />
            ) : (
              <div className="space-y-3">
                {bestSellingProducts.map((product, index) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-sm font-bold text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
                        {index + 1}
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                          {product.name}
                        </p>

                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          {product.quantity} unidade(s) vendida(s)
                        </p>
                      </div>
                    </div>

                    <p className="text-sm font-semibold text-orange-600 dark:text-orange-400">
                      {formatMoney(product.total)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </ContentCard>

          <ContentCard
            title="Período selecionado"
            description="Intervalo usado para calcular os dados."
          >
            <div className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
              <CalendarDays className="h-5 w-5 text-orange-500" />

              <div>
                <p className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
                  {getPeriodLabel(period, startDate, endDate)}
                </p>

                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Considerando vendas e comandas fechadas no período.
                </p>
              </div>
            </div>
          </ContentCard>
        </div>

        <ContentCard
          title="Vendas recentes"
          description="Últimas vendas e comandas fechadas no período selecionado."
        >
          {loading ? (
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              Carregando relatório...
            </p>
          ) : orders.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="Nenhuma venda encontrada"
              description="Não encontramos vendas fechadas no período selecionado."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
              <div className="hidden grid-cols-[1fr_1fr_1fr_140px_140px] gap-4 border-b border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 md:grid">
                <span>Mesa</span>
                <span>Data</span>
                <span>Pagamento</span>
                <span className="text-right">Recebido</span>
                <span className="text-right">Total</span>
              </div>

              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {orders.map((order) => {
                  const paymentTotal = getOrderPaymentTotal(order);

                  return (
                    <div
                      key={order.id}
                      className="grid gap-3 p-4 md:grid-cols-[1fr_1fr_1fr_140px_140px] md:items-center"
                    >
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                          Mesa
                        </p>

                        <p className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
                          {getTableNumber(order)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                          Data
                        </p>

                        <p className="text-sm text-neutral-600 dark:text-neutral-300">
                          {new Date(order.created_at).toLocaleDateString(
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

                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                          Pagamento
                        </p>

                        <p className="text-sm text-neutral-600 dark:text-neutral-300">
                          {getPaymentSummaryLabel(order)}
                        </p>

                        {getPayments(order).length > 1 && (
                          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                            {getPayments(order)
                              .map((payment) =>
                                getPaymentMethodLabel(payment.payment_method)
                              )
                              .join(" + ")}
                          </p>
                        )}
                      </div>

                      <div className="md:text-right">
                        <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                          Recebido
                        </p>

                        <p className="text-sm font-semibold text-green-600 dark:text-green-400">
                          {formatMoney(paymentTotal)}
                        </p>
                      </div>

                      <div className="md:text-right">
                        <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                          Total
                        </p>

                        <p className="text-sm font-semibold text-orange-600 dark:text-orange-400">
                          {formatMoney(order.total)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </ContentCard>
      </div>
    </div>
  );
}