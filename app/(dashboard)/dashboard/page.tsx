"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Clock,
  DollarSign,
  LockKeyhole,
  Package,
  ReceiptText,
  RefreshCw,
  ShoppingCart,
  Table2,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { EmptyState } from "@/components/layout/empty-state";

type Payment = {
  payment_method: string;
  amount: number;
};

type CompanyConfig = {
  id: string;
  name: string | null;
  opening_time: string | null;
  closing_time: string | null;
};

type Order = {
  id: string;
  total: number;
  status: string;
  created_at: string;
  order_type: string | null;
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

type Table = {
  id: string;
  status: string;
};

type CashRegister = {
  id: string;
  status: string;
  opening_balance: number;
  opened_at: string;
};

type StockItem = {
  id: string;
  name: string;
  current_quantity: number | null;
  minimum_quantity: number | null;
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

type DailySalesPoint = {
  date: string;
  label: string;
  total: number;
  orders: number;
};

type CashOperationStatus =
  | "closed"
  | "open"
  | "previous_day"
  | "closing_time_passed";

const ORDER_PENDING_STATUSES = [
  "pending",
  "open",
  "confirmed",
  "in_progress",
  "ready",
];

function getTodayStartDate() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);

  return date.toISOString();
}

function getTodayEndDate() {
  const date = new Date();
  date.setHours(23, 59, 59, 999);

  return date.toISOString();
}

function getMonthStartDate() {
  const date = new Date();
  date.setDate(1);
  date.setHours(0, 0, 0, 0);

  return date.toISOString();
}

function getLast30DaysStartDate() {
  const date = new Date();
  date.setDate(date.getDate() - 29);
  date.setHours(0, 0, 0, 0);

  return date.toISOString();
}

function getLocalDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getShortDateLabel(date: Date) {
  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });
}

function isPreviousLocalDay(value: string) {
  const openedDate = new Date(value);
  const now = new Date();

  return getLocalDateKey(openedDate) !== getLocalDateKey(now);
}

function getTimeMinutes(value: string | null | undefined) {
  if (!value) return null;

  const [hourValue, minuteValue] = value.split(":");

  const hour = Number(hourValue);
  const minute = Number(minuteValue);

  if (
    Number.isNaN(hour) ||
    Number.isNaN(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  return hour * 60 + minute;
}

function hasPassedClosingTime({
  openingTime,
  closingTime,
}: {
  openingTime: string | null | undefined;
  closingTime: string | null | undefined;
}) {
  const closingMinutes = getTimeMinutes(closingTime);

  if (closingMinutes === null) return false;

  const openingMinutes = getTimeMinutes(openingTime);

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  if (openingMinutes === null) {
    return currentMinutes >= closingMinutes;
  }

  const closesNextDay = closingMinutes <= openingMinutes;

  if (!closesNextDay) {
    return currentMinutes >= closingMinutes;
  }

  if (currentMinutes >= openingMinutes) {
    return false;
  }

  return currentMinutes >= closingMinutes;
}

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatCompactMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";

  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTime(value: string | null | undefined) {
  if (!value) return "Não configurado";

  return value.slice(0, 5);
}

function getTableNumber(order: Order) {
  if (!order.tables) return "Sem mesa";

  if (Array.isArray(order.tables)) {
    return order.tables[0]?.number || "Sem mesa";
  }

  return order.tables.number || "Sem mesa";
}

function getOrderTitle(order: Order) {
  if (order.order_type === "counter") {
    return "Venda balcão / PDV";
  }

  if (order.order_type === "delivery") {
    return "Pedido delivery";
  }

  if (order.order_type === "whatsapp") {
    return "Pedido WhatsApp";
  }

  return `Mesa ${getTableNumber(order)}`;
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
  const payments = getPayments(order);

  if (payments.length === 0) return "Pendente";

  if (payments.length === 1) {
    return getPaymentMethodLabel(payments[0].payment_method);
  }

  return "Múltiplos pagamentos";
}

function getOrderPaymentTotal(order: Order) {
  const paymentTotal = getPayments(order).reduce((acc, payment) => {
    return acc + Number(payment.amount || 0);
  }, 0);

  return paymentTotal > 0 ? paymentTotal : Number(order.total || 0);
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

function getCashOperationStatus({
  company,
  cashRegister,
}: {
  company: CompanyConfig | null;
  cashRegister: CashRegister | null;
}): CashOperationStatus {
  if (!cashRegister) return "closed";

  if (isPreviousLocalDay(cashRegister.opened_at)) {
    return "previous_day";
  }

  if (
    hasPassedClosingTime({
      openingTime: company?.opening_time,
      closingTime: company?.closing_time,
    })
  ) {
    return "closing_time_passed";
  }

  return "open";
}

function getCashStatusContent(status: CashOperationStatus) {
  if (status === "closed") {
    return {
      title: "Caixa fechado",
      description:
        "Abra o caixa antes de iniciar vendas, comandas e pagamentos.",
      buttonLabel: "Abrir caixa",
      icon: LockKeyhole,
      tone: "orange" as const,
    };
  }

  if (status === "previous_day") {
    return {
      title: "Caixa anterior aberto",
      description: "Feche o caixa pendente antes de iniciar uma nova operação.",
      buttonLabel: "Fechar caixa",
      icon: AlertTriangle,
      tone: "red" as const,
    };
  }

  if (status === "closing_time_passed") {
    return {
      title: "Fechamento recomendado",
      description: "O horário de fechamento configurado já passou.",
      buttonLabel: "Fechar caixa",
      icon: Clock,
      tone: "blue" as const,
    };
  }

  return {
    title: "Caixa aberto",
    description: "Operação financeira pronta para registrar vendas.",
    buttonLabel: "Ver caixa",
    icon: CheckCircle2,
    tone: "green" as const,
  };
}

function buildLast30DaysSales(orders: Order[]): DailySalesPoint[] {
  const grouped: Record<string, { total: number; orders: number }> = {};

  orders.forEach((order) => {
    const dateKey = getLocalDateKey(new Date(order.created_at));

    if (!grouped[dateKey]) {
      grouped[dateKey] = {
        total: 0,
        orders: 0,
      };
    }

    grouped[dateKey].total += getOrderPaymentTotal(order);
    grouped[dateKey].orders += 1;
  });

  return Array.from({ length: 30 }).map((_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (29 - index));
    date.setHours(0, 0, 0, 0);

    const dateKey = getLocalDateKey(date);
    const point = grouped[dateKey];

    return {
      date: dateKey,
      label: getShortDateLabel(date),
      total: point?.total || 0,
      orders: point?.orders || 0,
    };
  });
}

export default function DashboardPage() {
  const supabase = useMemo(() => createClient(), []);

  const [company, setCompany] = useState<CompanyConfig | null>(null);
  const [ordersToday, setOrdersToday] = useState<Order[]>([]);
  const [ordersMonth, setOrdersMonth] = useState<Order[]>([]);
  const [ordersLast30Days, setOrdersLast30Days] = useState<Order[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [cashRegister, setCashRegister] = useState<CashRegister | null>(null);
  const [lowStockItems, setLowStockItems] = useState<StockItem[]>([]);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [bestSellingProducts, setBestSellingProducts] = useState<
    BestSellingProduct[]
  >([]);

  const [loading, setLoading] = useState(true);

  const getCompanyContext = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (profileError) {
      toast.error(profileError.message);
      return null;
    }

    const companyId = profileData?.[0]?.company_id;

    if (!companyId) return null;

    const { data: companyData, error: companyError } = await supabase
      .from("companies")
      .select("id, name, opening_time, closing_time")
      .eq("id", companyId)
      .limit(1);

    if (companyError) {
      toast.error(companyError.message);
      return null;
    }

    return (companyData?.[0] || null) as CompanyConfig | null;
  }, [supabase]);

  const getClosedOrdersByRange = useCallback(
    async ({
      companyId,
      startDate,
      endDate,
      limit = 5000,
    }: {
      companyId: string;
      startDate: string;
      endDate: string;
      limit?: number;
    }) => {
      const { data, error } = await supabase
        .from("orders")
        .select(
          `
          id,
          total,
          status,
          created_at,
          order_type,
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
        .eq("status", "closed")
        .gte("created_at", startDate)
        .lte("created_at", endDate)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as unknown as Order[];
    },
    [supabase],
  );

  const getTables = useCallback(
    async (companyId: string) => {
      const { data, error } = await supabase
        .from("tables")
        .select("id, status")
        .eq("company_id", companyId)
        .eq("active", true);

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as Table[];
    },
    [supabase],
  );

  const getOpenCashRegister = useCallback(
    async (companyId: string) => {
      const { data, error } = await supabase
        .from("cash_registers")
        .select("id, status, opening_balance, opened_at")
        .eq("company_id", companyId)
        .eq("status", "open")
        .order("opened_at", { ascending: false })
        .limit(1);

      if (error) {
        toast.error(error.message);
        return null;
      }

      return (data?.[0] || null) as CashRegister | null;
    },
    [supabase],
  );

  const getLowStockItems = useCallback(
    async (companyId: string) => {
      const { data, error } = await supabase
        .from("stock_items")
        .select("id, name, current_quantity, minimum_quantity")
        .eq("company_id", companyId)
        .eq("active", true);

      if (error) {
        toast.error(error.message);
        return [];
      }

      return ((data || []) as StockItem[]).filter((item) => {
        const currentQuantity = Number(item.current_quantity || 0);
        const minimumQuantity = Number(item.minimum_quantity || 0);

        return minimumQuantity > 0 && currentQuantity <= minimumQuantity;
      });
    },
    [supabase],
  );

  const getPendingOrdersCount = useCallback(
    async (companyId: string) => {
      const { count, error } = await supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId)
        .in("status", ORDER_PENDING_STATUSES);

      if (error) {
        toast.error(error.message);
        return 0;
      }

      return count || 0;
    },
    [supabase],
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
        `,
        )
        .gte("created_at", getLast30DaysStartDate())
        .lte("created_at", getTodayEndDate());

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
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);
    },
    [supabase],
  );

  const loadDashboard = useCallback(async () => {
    setLoading(true);

    const companyData = await getCompanyContext();

    if (!companyData) {
      toast.error("Empresa não encontrada.");
      setLoading(false);
      return;
    }

    setCompany(companyData);

    const [
      todayOrdersData,
      monthOrdersData,
      last30DaysOrdersData,
      tablesData,
      cashRegisterData,
      lowStockData,
      pendingOrdersData,
      bestSellingData,
    ] = await Promise.all([
      getClosedOrdersByRange({
        companyId: companyData.id,
        startDate: getTodayStartDate(),
        endDate: getTodayEndDate(),
      }),
      getClosedOrdersByRange({
        companyId: companyData.id,
        startDate: getMonthStartDate(),
        endDate: getTodayEndDate(),
      }),
      getClosedOrdersByRange({
        companyId: companyData.id,
        startDate: getLast30DaysStartDate(),
        endDate: getTodayEndDate(),
      }),
      getTables(companyData.id),
      getOpenCashRegister(companyData.id),
      getLowStockItems(companyData.id),
      getPendingOrdersCount(companyData.id),
      getBestSellingProducts(companyData.id),
    ]);

    setOrdersToday(todayOrdersData);
    setOrdersMonth(monthOrdersData);
    setOrdersLast30Days(last30DaysOrdersData);
    setTables(tablesData);
    setCashRegister(cashRegisterData);
    setLowStockItems(lowStockData);
    setPendingOrdersCount(pendingOrdersData);
    setBestSellingProducts(bestSellingData);

    setLoading(false);
  }, [
    getBestSellingProducts,
    getClosedOrdersByRange,
    getCompanyContext,
    getLowStockItems,
    getOpenCashRegister,
    getPendingOrdersCount,
    getTables,
  ]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadDashboard();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadDashboard]);

  const totalReceivedToday = ordersToday.reduce((acc, order) => {
    return acc + getOrderPaymentTotal(order);
  }, 0);

  const totalReceivedMonth = ordersMonth.reduce((acc, order) => {
    return acc + getOrderPaymentTotal(order);
  }, 0);

  const occupiedTables = tables.filter((table) => {
    return table.status === "occupied";
  }).length;

  const averageTicket =
    ordersToday.length > 0 ? totalReceivedToday / ordersToday.length : 0;

  const cashOperationStatus = getCashOperationStatus({
    company,
    cashRegister,
  });

  const cashStatusContent = getCashStatusContent(cashOperationStatus);
  const dailySales = buildLast30DaysSales(ordersLast30Days);
  const recentOrders = ordersToday.slice(0, 5);

  const stats = [
    {
      title: "Receita Hoje",
      value: formatMoney(totalReceivedToday),
      description:
        ordersToday.length > 0
          ? `${ordersToday.length} venda(s) hoje`
          : "Sem vendas hoje",
      icon: DollarSign,
      tone: "green" as const,
    },
    {
      title: "Receita do Mês",
      value: formatMoney(totalReceivedMonth),
      description:
        ordersMonth.length > 0
          ? `${ordersMonth.length} pedido(s) no mês`
          : "Sem histórico",
      icon: TrendingUp,
      tone: "orange" as const,
    },
    {
      title: "Vendas Hoje",
      value: String(ordersToday.length),
      description: "pedidos finalizados",
      icon: ShoppingCart,
      tone: "blue" as const,
    },
    {
      title: "Estoque Baixo",
      value: String(lowStockItems.length),
      description:
        lowStockItems.length > 0
          ? "item(ns) precisam atenção"
          : "tudo em ordem",
      icon: Package,
      tone: lowStockItems.length > 0 ? ("red" as const) : ("green" as const),
    },
  ];

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[2rem] border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div className="relative overflow-hidden bg-neutral-950 p-6 text-white dark:bg-neutral-900 sm:p-7">
          <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-orange-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-10 h-48 w-48 rounded-full bg-green-500/20 blur-3xl" />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/80 ring-1 ring-white/10">
                  <BarChart3 className="h-3.5 w-3.5" />
                  Visão geral
                </span>

                {cashOperationStatus === "open" && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-green-400/15 px-3 py-1.5 text-xs font-semibold text-green-200 ring-1 ring-green-400/20">
                    <span className="h-2 w-2 rounded-full bg-green-400" />
                    Caixa aberto
                  </span>
                )}

                {cashOperationStatus !== "open" && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-orange-400/15 px-3 py-1.5 text-xs font-semibold text-orange-200 ring-1 ring-orange-400/20">
                    <span className="h-2 w-2 rounded-full bg-orange-400" />
                    {cashStatusContent.title}
                  </span>
                )}
              </div>

              <p className="mt-6 text-sm font-medium text-white/55">
                Bem-vindo ao {company?.name || "Menuzi"}
              </p>

              <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
                {loading ? "..." : formatMoney(totalReceivedToday)}
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/60">
                Receita de hoje • {ordersToday.length} venda(s) finalizada(s) •
                ticket médio de {formatMoney(averageTicket)}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-3xl bg-white/10 p-2 ring-1 ring-white/10 backdrop-blur">
              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-white/55">
                  Mês
                </p>

                <p className="mt-1 text-sm font-semibold text-white">
                  {loading ? "..." : formatCompactMoney(totalReceivedMonth)}
                </p>
              </div>

              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-white/55">
                  Mesas
                </p>

                <p className="mt-1 text-sm font-semibold text-white">
                  {occupiedTables}/{tables.length}
                </p>
              </div>

              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-white/55">
                  Pendentes
                </p>

                <p className="mt-1 text-sm font-semibold text-white">
                  {pendingOrdersCount}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="h-10 rounded-2xl bg-neutral-950 px-4 text-sm font-semibold text-white dark:bg-neutral-50 dark:text-neutral-950"
            >
              Visão Geral
            </button>

            <Link
              href="/relatorios"
              className="inline-flex h-10 items-center justify-center rounded-2xl px-4 text-sm font-semibold text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-50"
            >
              Relatórios
            </Link>

            <Link
              href="/financeiro"
              className="inline-flex h-10 items-center justify-center rounded-2xl px-4 text-sm font-semibold text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-50"
            >
              Caixa
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {pendingOrdersCount > 0 && (
              <Link
                href="/pedidos"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-orange-50 px-4 text-sm font-semibold text-orange-700 ring-1 ring-orange-200 transition hover:bg-orange-100 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20 dark:hover:bg-orange-500/20"
              >
                <ShoppingCart className="h-4 w-4" />
                {pendingOrdersCount} pendente(s)
              </Link>
            )}

            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="inline-flex h-10 w-fit shrink-0 items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Atualizar
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <StatCard
              key={stat.title}
              title={stat.title}
              value={loading ? "..." : stat.value}
              description={stat.description}
              icon={Icon}
              tone={stat.tone}
            />
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
        <SalesChartCard data={dailySales} loading={loading} />

        <TopProductsCard products={bestSellingProducts} loading={loading} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_390px]">
        <section className="rounded-[1.75rem] border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex flex-col gap-3 border-b border-neutral-200 pb-5 dark:border-neutral-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">
                <ReceiptText className="h-5 w-5" />
              </div>

              <div>
                <h2 className="font-semibold text-neutral-950 dark:text-neutral-50">
                  Pedidos recentes
                </h2>

                <p className="mt-1 text-sm leading-5 text-neutral-500 dark:text-neutral-400">
                  Últimas vendas finalizadas hoje.
                </p>
              </div>
            </div>

            <Link
              href="/pedidos"
              className="inline-flex h-9 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Ver pedidos
            </Link>
          </div>

          <div className="mt-5">
            {recentOrders.length === 0 ? (
              <EmptyState
                icon={ReceiptText}
                title="Nenhuma venda hoje"
                description="As vendas e comandas fechadas hoje aparecerão aqui."
              />
            ) : (
              <div className="space-y-3">
                {recentOrders.map((order) => {
                  const paymentTotal = getOrderPaymentTotal(order);
                  const payments = getPayments(order);

                  return (
                    <div
                      key={order.id}
                      className="grid gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-800/70 md:grid-cols-[1fr_auto] md:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700 dark:bg-green-500/10 dark:text-green-400">
                            Fechado
                          </span>

                          <p className="truncate text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                            {getOrderTitle(order)}
                          </p>
                        </div>

                        <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                          {formatDateTime(order.created_at)} • {getPaymentSummaryLabel(order)}
                        </p>

                        {payments.length > 1 && (
                          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                            {payments
                              .map((payment) =>
                                getPaymentMethodLabel(payment.payment_method),
                              )
                              .join(" + ")}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3 md:min-w-[210px]">
                        <div className="rounded-xl bg-white px-3 py-2 text-right dark:bg-neutral-900">
                          <p className="text-[11px] text-neutral-400">
                            Total
                          </p>

                          <p className="text-sm font-semibold text-orange-600 dark:text-orange-400">
                            {formatMoney(order.total)}
                          </p>
                        </div>

                        <div className="rounded-xl bg-white px-3 py-2 text-right dark:bg-neutral-900">
                          <p className="text-[11px] text-neutral-400">
                            Recebido
                          </p>

                          <p className="text-sm font-semibold text-green-600 dark:text-green-400">
                            {formatMoney(paymentTotal)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className="rounded-[1.75rem] border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">
              <Wallet className="h-5 w-5" />
            </div>

            <div>
              <h2 className="font-semibold text-neutral-950 dark:text-neutral-50">
                Operação do dia
              </h2>

              <p className="mt-1 text-sm leading-5 text-neutral-500 dark:text-neutral-400">
                Status rápido de caixa, mesas e fechamento.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <CashMiniInfo
              icon={cashStatusContent.icon}
              label="Status do caixa"
              value={cashStatusContent.title}
            />

            <CashMiniInfo
              icon={CalendarClock}
              label="Abertura"
              value={
                cashRegister ? formatDateTime(cashRegister.opened_at) : "Não aberto"
              }
            />

            <CashMiniInfo
              icon={Clock}
              label="Fechamento previsto"
              value={formatTime(company?.closing_time)}
            />

            <CashMiniInfo
              icon={Table2}
              label="Mesas ocupadas"
              value={`${occupiedTables}/${tables.length}`}
            />

            <CashMiniInfo
              icon={TrendingUp}
              label="Ticket médio hoje"
              value={formatMoney(averageTicket)}
            />
          </div>

          <Link
            href="/financeiro"
            className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-neutral-950 px-4 text-sm font-semibold text-white transition hover:bg-neutral-800 dark:bg-neutral-50 dark:text-neutral-950 dark:hover:bg-neutral-200"
          >
            <Wallet className="h-4 w-4" />
            {cashStatusContent.buttonLabel}
          </Link>
        </section>
      </div>
    </div>
  );
}


function StatCard({
  title,
  value,
  description,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
  tone: "green" | "orange" | "blue" | "red";
}) {
  const toneClass = {
    green:
      "bg-green-50 text-green-600 dark:bg-green-500/10 dark:text-green-400",
    orange:
      "bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400",
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
    red: "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400",
  }[tone];

  const descriptionClass =
    tone === "green"
      ? "text-green-600 dark:text-green-400"
      : tone === "red"
        ? "text-red-600 dark:text-red-400"
        : "text-neutral-500 dark:text-neutral-400";

  return (
    <div className="rounded-[1.75rem] border border-neutral-200 bg-white p-5 shadow-sm transition hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800/60">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-neutral-500 dark:text-neutral-400">
            {title}
          </p>

          <h2 className="mt-3 truncate text-2xl font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
            {value}
          </h2>

          <p className={`mt-2 text-xs leading-5 ${descriptionClass}`}>
            {description}
          </p>
        </div>

        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${toneClass}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function SalesChartCard({
  data,
  loading,
}: {
  data: DailySalesPoint[];
  loading: boolean;
}) {
  const maxValue = Math.max(...data.map((item) => item.total), 0);
  const hasData = maxValue > 0;
  const chartWidth = 600;
  const chartHeight = 210;
  const paddingX = 10;
  const paddingY = 18;
  const usableWidth = chartWidth - paddingX * 2;
  const usableHeight = chartHeight - paddingY * 2;

  const points = data.map((item, index) => {
    const x = paddingX + (index / Math.max(data.length - 1, 1)) * usableWidth;
    const normalizedValue = hasData ? item.total / maxValue : 0;
    const y = paddingY + usableHeight - normalizedValue * usableHeight;

    return {
      ...item,
      x,
      y,
    };
  });

  const linePoints = points.map((point) => `${point.x},${point.y}`).join(" ");
  const areaPoints = hasData
    ? `${paddingX},${chartHeight - paddingY} ${linePoints} ${
        chartWidth - paddingX
      },${chartHeight - paddingY}`
    : "";

  const lastPoint = points[points.length - 1];
  const monthTotal = data.reduce((total, item) => total + item.total, 0);

  return (
    <section className="rounded-[1.75rem] border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
            Vendas dos últimos 30 dias
          </h2>

          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Evolução diária das vendas finalizadas.
          </p>
        </div>

        <div className="rounded-2xl bg-neutral-50 px-3 py-2 text-sm ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
          <span className="text-neutral-500 dark:text-neutral-400">Total:</span>{" "}
          <strong className="text-neutral-950 dark:text-neutral-50">
            {loading ? "..." : formatMoney(monthTotal)}
          </strong>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl bg-neutral-50 p-4 dark:bg-neutral-950">
        {hasData ? (
          <div className="text-orange-500 dark:text-orange-400">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="h-[260px] w-full"
              role="img"
              aria-label="Gráfico de vendas dos últimos 30 dias"
            >
              <defs>
                <linearGradient
                  id="dashboardSalesGradient"
                  x1="0"
                  x2="0"
                  y1="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="currentColor" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
              </defs>

              {[0, 1, 2, 3].map((line) => {
                const y = paddingY + (line / 3) * usableHeight;

                return (
                  <line
                    key={line}
                    x1={paddingX}
                    x2={chartWidth - paddingX}
                    y1={y}
                    y2={y}
                    className="stroke-neutral-200 dark:stroke-neutral-800"
                    strokeWidth="1"
                  />
                );
              })}

              <polygon points={areaPoints} fill="url(#dashboardSalesGradient)" />

              <polyline
                points={linePoints}
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="5"
              />

              {lastPoint && (
                <circle
                  cx={lastPoint.x}
                  cy={lastPoint.y}
                  r="5"
                  fill="currentColor"
                />
              )}
            </svg>
          </div>
        ) : (
          <div className="flex min-h-[260px] items-center justify-center">
            <EmptyState
              icon={BarChart3}
              title="Sem vendas no período"
              description="O gráfico será preenchido conforme as vendas forem finalizadas."
            />
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-xs text-neutral-500 dark:text-neutral-400">
        <span>{data[0]?.label || "-"}</span>
        <span className="text-center">
          Pico: {formatCompactMoney(maxValue)}
        </span>
        <span className="text-right">{data[data.length - 1]?.label || "-"}</span>
      </div>
    </section>
  );
}

function TopProductsCard({
  products,
  loading,
}: {
  products: BestSellingProduct[];
  loading: boolean;
}) {
  const dotClasses = [
    "bg-orange-500",
    "bg-red-500",
    "bg-green-500",
    "bg-yellow-400",
    "bg-blue-500",
  ];

  return (
    <section className="rounded-[1.75rem] border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
            Top 5 Produtos
          </h2>

          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Produtos com maior faturamento nos últimos 30 dias.
          </p>
        </div>

        <Package className="h-5 w-5 text-neutral-400" />
      </div>

      <div className="mt-5">
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="h-12 animate-pulse rounded-2xl bg-neutral-100 dark:bg-neutral-900"
              />
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Nenhum produto vendido"
            description="O ranking aparece conforme os pedidos forem finalizados."
          />
        ) : (
          <div className="space-y-4">
            {products.map((product, index) => (
              <div
                key={product.id}
                className="flex items-center justify-between gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`h-3 w-3 shrink-0 rounded-full ${
                      dotClasses[index] || "bg-neutral-400"
                    }`}
                  />

                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                      {product.name}
                    </p>

                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {product.quantity} vendido(s)
                    </p>
                  </div>
                </div>

                <p className="shrink-0 text-sm font-bold text-neutral-950 dark:text-neutral-50">
                  {formatCompactMoney(product.total)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function DashboardDropdown({
  title,
  description,
  children,
  defaultOpen = false,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details
      open={defaultOpen}
      className="group overflow-hidden rounded-3xl border border-neutral-200/80 bg-white shadow-sm shadow-neutral-950/[0.03] dark:border-neutral-800/80 dark:bg-neutral-950/60 dark:shadow-black/20"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4">
        <div className="min-w-0">
          <p className="text-base font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
            {title}
          </p>

          <p className="mt-1 text-sm leading-5 text-neutral-500 dark:text-neutral-400">
            {description}
          </p>
        </div>

        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500 transition group-hover:bg-neutral-200 group-hover:text-neutral-950 dark:bg-neutral-900 dark:text-neutral-400 dark:group-hover:bg-neutral-800 dark:group-hover:text-neutral-50">
          <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
        </div>
      </summary>

      <div className="border-t border-neutral-200/70 p-5 dark:border-neutral-800/80">
        {children}
      </div>
    </details>
  );
}

function CashMiniInfo({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-neutral-400" />

        <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {label}
        </p>
      </div>

      <p className="mt-2 truncate text-sm font-bold text-neutral-950 dark:text-neutral-50">
        {value}
      </p>
    </div>
  );
}