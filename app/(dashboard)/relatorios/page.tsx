"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  BarChart3,
  CalendarDays,
  ChevronDown,
  CreditCard,
  DollarSign,
  RefreshCw,
  ReceiptText,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";

type Period = "today" | "7days" | "30days" | "custom";

type PaymentStatus = "pending" | "paid" | "partial" | "canceled" | "refunded";

type OrderStatus =
  | "pending"
  | "open"
  | "confirmed"
  | "in_progress"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "finished"
  | "canceled"
  | "closed";

type OrderOrigin = "counter" | "table" | "delivery" | "whatsapp" | "qr_code";

type Payment = {
  payment_method: string;
  amount: number;
};

type Order = {
  id: string;
  order_number: number | null;
  total: number;
  status: OrderStatus;
  payment_status: PaymentStatus | null;
  origin: OrderOrigin | null;
  table_name: string | null;
  customer_name: string | null;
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
  price: number | null;
  unit_price: number | null;
  total: number | null;
  canceled: boolean | null;
  created_at: string;
  orders:
    | {
        company_id: string;
        status: OrderStatus;
        payment_status: PaymentStatus | null;
        created_at: string;
      }
    | {
        company_id: string;
        status: OrderStatus;
        payment_status: PaymentStatus | null;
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

type ReportCard = {
  label: string;
  value: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  iconClassName: string;
  iconBoxClassName: string;
};

const periodOptions: {
  label: string;
  value: Period;
}[] = [
  { label: "Hoje", value: "today" },
  { label: "Últimos 7 dias", value: "7days" },
  { label: "Últimos 30 dias", value: "30days" },
  { label: "Personalizado", value: "custom" },
];

const paymentMethods = [
  { label: "Pix", value: "pix" },
  { label: "Dinheiro", value: "money" },
  { label: "Débito", value: "debit_card" },
  { label: "Crédito", value: "credit_card" },
];

const originLabels: Record<OrderOrigin, string> = {
  counter: "PDV / Balcão",
  table: "Mesa / Comanda",
  delivery: "Delivery",
  whatsapp: "WhatsApp",
  qr_code: "Cardápio QR Code",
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
    date.setDate(date.getDate() - 6);
    date.setHours(0, 0, 0, 0);
    return date.toISOString();
  }

  date.setDate(date.getDate() - 29);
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
  if (order.table_name) return order.table_name;

  if (!order.tables) return null;

  if (Array.isArray(order.tables)) {
    return order.tables[0]?.number ? `Mesa ${order.tables[0].number}` : null;
  }

  return order.tables.number ? `Mesa ${order.tables.number}` : null;
}

function getOrderReference(order: Order) {
  const orderNumber = order.order_number ? `#${order.order_number}` : order.id;

  return `Pedido ${orderNumber}`;
}

function getOrderMainLabel(order: Order) {
  const tableNumber = getTableNumber(order);

  if (tableNumber) return tableNumber;
  if (order.customer_name) return order.customer_name;

  if (order.origin) {
    return originLabels[order.origin] || order.origin;
  }

  return getOrderReference(order);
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
    return "Sem pagamento";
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

function getOrderItemTotal(item: OrderItem) {
  if (item.total !== null && item.total !== undefined) {
    return Number(item.total);
  }

  const unitPrice = Number(item.unit_price ?? item.price ?? 0);

  return Number(item.quantity || 0) * unitPrice;
}

function isValidReportOrderStatus(status: OrderStatus) {
  return status !== "canceled";
}

function isValidReportPaymentStatus(status: PaymentStatus | null) {
  return status === "paid" || status === "partial";
}

function isDateInsideRange(value: string, startIso: string, endIso: string) {
  const currentTime = new Date(value).getTime();
  const startTime = new Date(startIso).getTime();
  const endTime = new Date(endIso).getTime();

  return currentTime >= startTime && currentTime <= endTime;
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

function getStatusLabel(status: OrderStatus) {
  if (status === "pending") return "Pendente";
  if (status === "open") return "Aberto";
  if (status === "confirmed") return "Confirmado";
  if (status === "in_progress") return "Em preparo";
  if (status === "ready") return "Pronto";
  if (status === "out_for_delivery") return "Saiu para entrega";
  if (status === "delivered") return "Entregue";
  if (status === "finished") return "Finalizado";
  if (status === "closed") return "Fechado";
  if (status === "canceled") return "Cancelado";

  return status;
}

function getStatusClass(status: OrderStatus) {
  if (status === "closed" || status === "finished" || status === "delivered") {
    return "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "canceled") {
    return "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400";
  }

  return "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300";
}

function formatMoney(value: number | null | undefined) {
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

function ReportDropdown({
  title,
  description,
  icon: Icon,
  children,
  defaultOpen = false,
}: {
  title: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details
      {...(defaultOpen ? { open: true } : {})}
      className="group overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 transition hover:bg-neutral-50 dark:hover:bg-neutral-950/70 [&::-webkit-details-marker]:hidden">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
            <Icon className="h-5 w-5" />
          </div>

          <div className="min-w-0">
            <h2 className="font-semibold text-neutral-950 dark:text-neutral-50">
              {title}
            </h2>

            <p className="mt-1 text-sm leading-5 text-neutral-500 dark:text-neutral-400">
              {description}
            </p>
          </div>
        </div>

        <ChevronDown className="h-4 w-4 shrink-0 text-neutral-400 transition group-open:rotate-180" />
      </summary>

      <div className="border-t border-neutral-200 p-5 dark:border-neutral-800">
        {children}
      </div>
    </details>
  );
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
          order_number,
          total,
          status,
          payment_status,
          origin,
          table_name,
          customer_name,
          created_at,
          tables:table_id (
            number
          ),
          payments (
            payment_method,
            amount
          )
        `,
        )
        .eq("company_id", companyId)
        .neq("status", "canceled")
        .in("payment_status", ["paid", "partial"])
        .gte("created_at", getReportStartDate(period, startDate))
        .lte("created_at", getReportEndDate(period, endDate))
        .order("created_at", { ascending: false });

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as unknown as Order[];
    },
    [endDate, period, startDate, supabase],
  );

  const getBestSellingProducts = useCallback(
    async (companyId: string) => {
      const reportStartDate = getReportStartDate(period, startDate);
      const reportEndDate = getReportEndDate(period, endDate);

      const { data, error } = await supabase
        .from("order_items")
        .select(
          `
          id,
          quantity,
          price,
          unit_price,
          total,
          canceled,
          created_at,
          orders:order_id (
            company_id,
            status,
            payment_status,
            created_at
          ),
          products:product_id (
            id,
            name
          )
        `,
        )
        .gte("created_at", reportStartDate)
        .lte("created_at", reportEndDate);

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
        if (!isValidReportOrderStatus(order.status)) return;
        if (!isValidReportPaymentStatus(order.payment_status)) return;
        if (!isDateInsideRange(order.created_at, reportStartDate, reportEndDate)) {
          return;
        }
        if (item.canceled) return;

        if (!groupedProducts[product.id]) {
          groupedProducts[product.id] = {
            id: product.id,
            name: product.name,
            quantity: 0,
            total: 0,
          };
        }

        groupedProducts[product.id].quantity += Number(item.quantity || 0);
        groupedProducts[product.id].total += getOrderItemTotal(item);
      });

      return Object.values(groupedProducts)
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 5);
    },
    [endDate, period, startDate, supabase],
  );

  const loadReports = useCallback(async () => {
    if (period === "custom" && (!startDate || !endDate)) {
      toast.warning("Selecione a data inicial e final.");
      return;
    }

    if (period === "custom" && startDate > endDate) {
      toast.warning("A data inicial não pode ser maior que a data final.");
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

  const totalSold = useMemo(() => {
    return orders.reduce((acc, order) => {
      return acc + Number(order.total);
    }, 0);
  }, [orders]);

  const totalPayments = useMemo(() => {
    return orders.reduce((acc, order) => {
      return acc + getOrderPaymentTotal(order);
    }, 0);
  }, [orders]);

  const averageTicket = orders.length > 0 ? totalSold / orders.length : 0;
  const pendingAmount = Math.max(totalSold - totalPayments, 0);

  const reportCards: ReportCard[] = [
    {
      label: "Total vendido",
      value: loading ? "..." : formatMoney(totalSold),
      description: "Soma dos pedidos pagos/parciais, sem cancelados.",
      icon: DollarSign,
      iconClassName: "text-green-600 dark:text-green-400",
      iconBoxClassName: "bg-green-50 dark:bg-green-500/10",
    },
    {
      label: "Total recebido",
      value: loading ? "..." : formatMoney(totalPayments),
      description: "Soma real dos pagamentos registrados.",
      icon: CreditCard,
      iconClassName: "text-purple-600 dark:text-purple-400",
      iconBoxClassName: "bg-purple-50 dark:bg-purple-500/10",
    },
    {
      label: "Vendas consideradas",
      value: loading ? "..." : String(orders.length),
      description: "Pedidos não cancelados com pagamento pago/parcial.",
      icon: ReceiptText,
      iconClassName: "text-orange-600 dark:text-orange-400",
      iconBoxClassName: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      label: "Ticket médio",
      value: loading ? "..." : formatMoney(averageTicket),
      description:
        pendingAmount > 0
          ? `Há ${formatMoney(pendingAmount)} ainda não recebido.`
          : "Média calculada pelo total vendido.",
      icon: TrendingUp,
      iconClassName: "text-blue-600 dark:text-blue-400",
      iconBoxClassName: "bg-blue-50 dark:bg-blue-500/10",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatórios de Vendas"
        description="Acompanhe faturamento, recebimentos, ticket médio, produtos mais vendidos e formas de pagamento por período."
      />

      <section className="overflow-hidden rounded-[2rem] border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div className="relative overflow-hidden bg-neutral-950 p-6 text-white dark:bg-neutral-900 sm:p-7">
          <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-orange-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-10 h-48 w-48 rounded-full bg-blue-500/20 blur-3xl" />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/80 ring-1 ring-white/10">
                <BarChart3 className="h-3.5 w-3.5" />
                {getPeriodLabel(period, startDate, endDate)}
              </div>

              <p className="mt-6 text-sm font-medium text-white/55">
                Total vendido no período
              </p>

              <h2 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
                {loading ? "..." : formatMoney(totalSold)}
              </h2>

              <p className="mt-3 text-sm leading-6 text-white/60">
                {orders.length} venda(s) consideradas • {formatMoney(totalPayments)} recebido(s)
                {pendingAmount > 0 ? ` • ${formatMoney(pendingAmount)} pendente(s)` : ""}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-3xl bg-white/10 p-2 ring-1 ring-white/10 backdrop-blur">
              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-white/55">
                  Vendas
                </p>

                <p className="mt-1 text-sm font-semibold text-white">
                  {loading ? "..." : orders.length}
                </p>
              </div>

              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-white/55">
                  Ticket
                </p>

                <p className="mt-1 text-sm font-semibold text-white">
                  {loading ? "..." : formatMoney(averageTicket)}
                </p>
              </div>

              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-white/55">
                  Produtos
                </p>

                <p className="mt-1 text-sm font-semibold text-white">
                  {loading ? "..." : bestSellingProducts.length}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="grid gap-4 xl:grid-cols-[260px_1fr_auto] xl:items-end">
            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Período
              </label>

              <select
                value={period}
                onChange={(event) => setPeriod(event.target.value as Period)}
                className="h-11 w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-3 text-sm font-medium text-neutral-950 outline-none transition focus:border-orange-500 focus:bg-white dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50"
              >
                {periodOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {period === "custom" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Data inicial
                  </label>

                  <input
                    type="date"
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                    className="h-11 w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-3 text-sm text-neutral-950 outline-none transition focus:border-orange-500 focus:bg-white dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Data final
                  </label>

                  <input
                    type="date"
                    value={endDate}
                    onChange={(event) => setEndDate(event.target.value)}
                    className="h-11 w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-3 text-sm text-neutral-950 outline-none transition focus:border-orange-500 focus:bg-white dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50"
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="mt-1 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  Períodos rápidos atualizam automaticamente.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={loadReports}
              disabled={loading}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-neutral-950 px-4 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-neutral-50 dark:text-neutral-950 dark:hover:bg-neutral-200"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Atualizar
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {reportCards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.label}
              className="rounded-[1.75rem] border border-neutral-200 bg-white p-5 shadow-sm transition hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800/60"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                    {card.label}
                  </p>

                  <h2 className="mt-3 text-2xl font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
                    {card.value}
                  </h2>

                  <p className="mt-2 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                    {card.description}
                  </p>
                </div>

                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${card.iconBoxClassName}`}
                >
                  <Icon className={`h-5 w-5 ${card.iconClassName}`} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
        <div className="space-y-6">
          <div className="rounded-[1.75rem] border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">
                <CreditCard className="h-5 w-5" />
              </div>

              <div>
                <h2 className="font-semibold text-neutral-950 dark:text-neutral-50">
                  Formas de pagamento
                </h2>

                <p className="mt-1 text-sm leading-5 text-neutral-500 dark:text-neutral-400">
                  Recebimento por método no período.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {paymentMethods.map((method) => {
                const methodTotal = calculatePaymentMethodTotal(
                  orders,
                  method.value,
                );

                const percentage =
                  totalPayments > 0 ? (methodTotal / totalPayments) * 100 : 0;

                return (
                  <div key={method.value}>
                    <div className="mb-2 flex items-center justify-between gap-4">
                      <span className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
                        {method.label}
                      </span>

                      <span className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        {formatMoney(methodTotal)}
                      </span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                      <div
                        className="h-full rounded-full bg-orange-500"
                        style={{
                          width: `${Math.min(Math.max(percentage, 0), 100)}%`,
                        }}
                      />
                    </div>

                    <p className="mt-1 text-xs text-neutral-400 dark:text-neutral-500">
                      {percentage.toLocaleString("pt-BR", {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 1,
                      })}
                      % do recebido
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-[1.75rem] border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
                <BarChart3 className="h-5 w-5" />
              </div>

              <div>
                <h2 className="font-semibold text-neutral-950 dark:text-neutral-50">
                  Produtos mais vendidos
                </h2>

                <p className="mt-1 text-sm leading-5 text-neutral-500 dark:text-neutral-400">
                  Ranking por quantidade vendida.
                </p>
              </div>
            </div>

            <div className="mt-5">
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
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-sm font-bold text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
                          {index + 1}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                            {product.name}
                          </p>

                          <p className="text-xs text-neutral-500 dark:text-neutral-400">
                            {product.quantity} unidade(s)
                          </p>
                        </div>
                      </div>

                      <p className="shrink-0 text-sm font-semibold text-orange-600 dark:text-orange-400">
                        {formatMoney(product.total)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-[1.75rem] border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex flex-col gap-3 border-b border-neutral-200 pb-5 dark:border-neutral-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">
                <ReceiptText className="h-5 w-5" />
              </div>

              <div>
                <h2 className="font-semibold text-neutral-950 dark:text-neutral-50">
                  Vendas recentes
                </h2>

                <p className="mt-1 text-sm leading-5 text-neutral-500 dark:text-neutral-400">
                  Últimas vendas consideradas no período selecionado.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5">
            {loading ? (
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Carregando relatório...
              </p>
            ) : orders.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="Nenhuma venda encontrada"
                description="Não encontramos vendas pagas ou parcialmente pagas no período selecionado."
              />
            ) : (
              <div className="space-y-3">
                {orders.map((order) => {
                  const paymentTotal = getOrderPaymentTotal(order);

                  return (
                    <div
                      key={order.id}
                      className="grid gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-800/70 md:grid-cols-[1fr_auto] md:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                            {getOrderReference(order)}
                          </p>

                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium ${getStatusClass(
                              order.status,
                            )}`}
                          >
                            {getStatusLabel(order.status)}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                          {getOrderMainLabel(order)} • {formatDateTime(order.created_at)}
                        </p>

                        <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                          {getPaymentSummaryLabel(order)}
                          {getPayments(order).length > 1
                            ? ` • ${getPayments(order)
                                .map((payment) =>
                                  getPaymentMethodLabel(payment.payment_method),
                                )
                                .join(" + ")}`
                            : ""}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3 md:min-w-[210px]">
                        <div className="rounded-xl bg-white px-3 py-2 text-right dark:bg-neutral-900">
                          <p className="text-[11px] text-neutral-400">
                            Recebido
                          </p>

                          <p className="text-sm font-semibold text-green-600 dark:text-green-400">
                            {formatMoney(paymentTotal)}
                          </p>
                        </div>

                        <div className="rounded-xl bg-white px-3 py-2 text-right dark:bg-neutral-900">
                          <p className="text-[11px] text-neutral-400">
                            Total
                          </p>

                          <p className="text-sm font-semibold text-orange-600 dark:text-orange-400">
                            {formatMoney(order.total)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
