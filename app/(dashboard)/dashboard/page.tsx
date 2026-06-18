"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Clock,
  DollarSign,
  LockKeyhole,
  Plus,
  ReceiptText,
  RefreshCw,
  ShoppingCart,
  Table2,
  TrendingUp,
  Wallet,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { ContentCard } from "@/components/layout/content-card";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";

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

type Product = {
  id: string;
};

type CashRegister = {
  id: string;
  status: string;
  opening_balance: number;
  opened_at: string;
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

type CashOperationStatus =
  | "closed"
  | "open"
  | "previous_day"
  | "closing_time_passed";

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

function getLocalDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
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
      title: "Abra o caixa para iniciar a operação",
      description:
        "Para registrar vendas, comandas e pagamentos hoje, faça a abertura do caixa informando o valor inicial.",
      badge: "Caixa fechado",
      buttonLabel: "Abrir caixa",
      icon: LockKeyhole,
      cardClass:
        "border-orange-200 bg-orange-50 text-orange-900 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-200",
      iconClass:
        "bg-white text-orange-600 dark:bg-neutral-950 dark:text-orange-400",
      buttonClass: "bg-orange-500 text-white hover:bg-orange-600",
    };
  }

  if (status === "previous_day") {
    return {
      title: "Existe um caixa anterior aberto",
      description:
        "O caixa aberto é de outro dia. Feche esse caixa pendente antes de iniciar uma nova operação.",
      badge: "Pendente",
      buttonLabel: "Fechar caixa",
      icon: AlertTriangle,
      cardClass:
        "border-red-200 bg-red-50 text-red-900 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-200",
      iconClass: "bg-white text-red-600 dark:bg-neutral-950 dark:text-red-400",
      buttonClass: "bg-red-600 text-white hover:bg-red-700",
    };
  }

  if (status === "closing_time_passed") {
    return {
      title: "Horário de fechamento atingido",
      description:
        "O horário de fechamento configurado já passou. Feche o caixa para conferir vendas, pagamentos e movimentações do dia.",
      badge: "Fechamento recomendado",
      buttonLabel: "Fechar caixa",
      icon: Clock,
      cardClass:
        "border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-200",
      iconClass:
        "bg-white text-blue-600 dark:bg-neutral-950 dark:text-blue-400",
      buttonClass: "bg-blue-600 text-white hover:bg-blue-700",
    };
  }

  return {
    title: "Caixa aberto para a operação",
    description:
      "Sua operação financeira está pronta para registrar vendas, comandas e pagamentos durante o dia.",
    badge: "Caixa aberto",
    buttonLabel: "Ver caixa",
    icon: CheckCircle2,
    cardClass:
      "border-green-200 bg-green-50 text-green-900 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-200",
    iconClass:
      "bg-white text-green-600 dark:bg-neutral-950 dark:text-green-400",
    buttonClass:
      "border border-green-200 bg-white text-green-700 hover:bg-green-100 dark:border-green-500/20 dark:bg-neutral-950 dark:text-green-300 dark:hover:bg-green-500/10",
  };
}

export default function DashboardPage() {
  const supabase = useMemo(() => createClient(), []);

  const [company, setCompany] = useState<CompanyConfig | null>(null);
  const [ordersToday, setOrdersToday] = useState<Order[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [cashRegister, setCashRegister] = useState<CashRegister | null>(null);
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

  const getOrdersToday = useCallback(
    async (companyId: string) => {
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
        .gte("created_at", getTodayStartDate())
        .lte("created_at", getTodayEndDate())
        .order("created_at", { ascending: false })
        .limit(5);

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

  const getProducts = useCallback(
    async (companyId: string) => {
      const { data, error } = await supabase
        .from("products")
        .select("id")
        .eq("company_id", companyId)
        .eq("active", true);

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as Product[];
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
        .gte("created_at", getTodayStartDate())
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
        .sort((a, b) => b.quantity - a.quantity)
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
      ordersData,
      tablesData,
      productsData,
      cashRegisterData,
      bestSellingData,
    ] = await Promise.all([
      getOrdersToday(companyData.id),
      getTables(companyData.id),
      getProducts(companyData.id),
      getOpenCashRegister(companyData.id),
      getBestSellingProducts(companyData.id),
    ]);

    setOrdersToday(ordersData);
    setTables(tablesData);
    setProducts(productsData);
    setCashRegister(cashRegisterData);
    setBestSellingProducts(bestSellingData);

    setLoading(false);
  }, [
    getBestSellingProducts,
    getCompanyContext,
    getOpenCashRegister,
    getOrdersToday,
    getProducts,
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
  const CashStatusIcon = cashStatusContent.icon;

  const stats = [
    {
      title: "Vendas hoje",
      value: formatMoney(totalReceivedToday),
      icon: DollarSign,
      color: "text-green-600 dark:text-green-400",
      bg: "bg-green-50 dark:bg-green-500/10",
    },
    {
      title: "Pedidos fechados",
      value: String(ordersToday.length),
      icon: ReceiptText,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      title: "Mesas ocupadas",
      value: `${occupiedTables}/${tables.length}`,
      icon: Table2,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-500/10",
    },
    {
      title: "Ticket médio",
      value: formatMoney(averageTicket),
      icon: TrendingUp,
      color: "text-purple-600 dark:text-purple-400",
      bg: "bg-purple-50 dark:bg-purple-500/10",
    },
  ];

  const quickActions = [
    {
      title: cashRegister ? "Fechar caixa" : "Abrir caixa",
      description: cashRegister
        ? "Conferir movimentações do dia"
        : "Iniciar operação financeira",
      href: "/financeiro",
      icon: Wallet,
      highlight: true,
    },
    {
      title: "Mesas",
      description: "Gerenciar salão e comandas",
      href: "/mesas",
      icon: Table2,
      highlight: false,
    },
    {
      title: "Cardápio",
      description: "Cadastrar produtos",
      href: "/cardapio",
      icon: Plus,
      highlight: false,
    },
    {
      title: "Relatórios",
      description: "Ver vendas e desempenho",
      href: "/relatorios",
      icon: BarChart3,
      highlight: false,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <PageHeader
          title="Dashboard"
          description="Resumo limpo da operação de hoje, com caixa, vendas, pedidos e desempenho."
        />

        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading}
          className="inline-flex h-10 w-fit shrink-0 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Atualizar
        </button>
      </div>

      <section
        className={`overflow-hidden rounded-3xl border p-5 ${cashStatusContent.cardClass}`}
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${cashStatusContent.iconClass}`}
            >
              <CashStatusIcon className="h-6 w-6" />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/70 px-3 py-1 text-xs font-bold uppercase tracking-wide dark:bg-neutral-950/40">
                  {cashStatusContent.badge}
                </span>

                {company?.closing_time && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-3 py-1 text-xs font-semibold dark:bg-neutral-950/40">
                    <Clock className="h-3.5 w-3.5" />
                    Fecha às {formatTime(company.closing_time)}
                  </span>
                )}
              </div>

              <h2 className="mt-3 font-space-grotesk text-2xl font-bold tracking-tight">
                {cashStatusContent.title}
              </h2>

              <p className="mt-2 max-w-3xl text-sm leading-6 opacity-85">
                {cashStatusContent.description}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
            <Link
              href="/financeiro"
              className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition ${cashStatusContent.buttonClass}`}
            >
              {cashStatusContent.buttonLabel}
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/configuracoes"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-current/20 bg-white/50 px-5 text-sm font-semibold transition hover:bg-white/70 dark:bg-neutral-950/30 dark:hover:bg-neutral-950/50"
            >
              Ajustar horário
            </Link>
          </div>
        </div>

        <details className="group mt-4">
          <summary className="flex cursor-pointer list-none items-center justify-between rounded-2xl bg-white/45 px-4 py-3 text-sm font-semibold transition hover:bg-white/60 dark:bg-neutral-950/20 dark:hover:bg-neutral-950/30">
            <span>Detalhes do caixa</span>
            <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
          </summary>

          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <CashMiniInfo
              icon={CalendarClock}
              label="Abertura"
              value={
                cashRegister ? formatDateTime(cashRegister.opened_at) : "Não aberto"
              }
            />

            <CashMiniInfo
              icon={Wallet}
              label="Valor inicial"
              value={
                cashRegister
                  ? formatMoney(cashRegister.opening_balance)
                  : "Pendente"
              }
            />

            <CashMiniInfo
              icon={Clock}
              label="Fechamento previsto"
              value={formatTime(company?.closing_time)}
            />
          </div>
        </details>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-3xl border border-neutral-200/80 bg-white/80 p-4 shadow-sm shadow-neutral-950/[0.03] dark:border-neutral-800/80 dark:bg-neutral-950/60"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold uppercase tracking-wide text-neutral-400 dark:text-neutral-500">
                    {stat.title}
                  </p>

                  <h2 className="mt-2 truncate text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                    {loading ? "..." : stat.value}
                  </h2>
                </div>

                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${stat.bg}`}
                >
                  <Icon className={`h-5 w-5 ${stat.color}`} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <ContentCard
            title="Ações rápidas"
            description="Atalhos principais para operar o restaurante."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {quickActions.map((action) => {
                const Icon = action.icon;

                return (
                  <Link
                    key={action.href}
                    href={action.href}
                    className={`group rounded-2xl border p-4 transition ${
                      action.highlight
                        ? "border-orange-200 bg-orange-50 hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:hover:bg-orange-500/20"
                        : "border-neutral-200 bg-neutral-50 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-900"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 transition ${
                          action.highlight
                            ? "bg-white text-orange-600 ring-orange-200 dark:bg-neutral-950 dark:text-orange-400 dark:ring-orange-500/20"
                            : "bg-white ring-neutral-200 group-hover:text-orange-500 dark:bg-neutral-900 dark:ring-neutral-800"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>

                      <div className="min-w-0">
                        <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                          {action.title}
                        </p>

                        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                          {action.description}
                        </p>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </ContentCard>

          <ContentCard
            title="Últimos pedidos fechados"
            description="Movimentações mais recentes registradas hoje."
          >
            {ordersToday.length === 0 ? (
              <EmptyState
                icon={ShoppingCart}
                title="Nenhuma venda hoje"
                description="As vendas e comandas fechadas hoje aparecerão aqui."
              />
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {ordersToday.map((order) => {
                  const paymentTotal = getOrderPaymentTotal(order);
                  const payments = getPayments(order);

                  return (
                    <div
                      key={order.id}
                      className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700 dark:bg-green-500/10 dark:text-green-400">
                            Fechado
                          </span>

                          <span className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
                            {getOrderTitle(order)}
                          </span>
                        </div>

                        <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                          {new Date(order.created_at).toLocaleDateString(
                            "pt-BR",
                            {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            },
                          )}{" "}
                          • {getPaymentSummaryLabel(order)}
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

                      <div className="shrink-0 sm:text-right">
                        <p className="font-semibold text-orange-600 dark:text-orange-400">
                          {formatMoney(order.total)}
                        </p>

                        <p className="mt-1 text-xs text-green-600 dark:text-green-400">
                          Recebido: {formatMoney(paymentTotal)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ContentCard>
        </div>

        <aside className="space-y-3 xl:sticky xl:top-28 xl:self-start">
          <DashboardDropdown
            title="Rotina operacional"
            description="Sequência recomendada do dia."
            defaultOpen={
              cashOperationStatus === "closed" ||
              cashOperationStatus === "previous_day" ||
              cashOperationStatus === "closing_time_passed"
            }
          >
            <div className="space-y-3">
              <OperationStep
                number="1"
                title="Abrir caixa"
                description="Informe o valor inicial antes de iniciar vendas e comandas."
                active={!cashRegister}
                done={!!cashRegister}
              />

              <OperationStep
                number="2"
                title="Registrar vendas"
                description="Use PDV, mesas, pedidos e delivery durante o expediente."
                active={!!cashRegister}
                done={ordersToday.length > 0}
              />

              <OperationStep
                number="3"
                title="Fechar caixa"
                description="Após o horário de fechamento, confira pagamentos e encerre o dia."
                active={
                  cashOperationStatus === "closing_time_passed" ||
                  cashOperationStatus === "previous_day"
                }
                done={false}
              />
            </div>
          </DashboardDropdown>

          <DashboardDropdown
            title="Visão geral"
            description="Resumo operacional do estabelecimento."
          >
            <div className="grid gap-3">
              <OverviewItem
                icon={cashRegister ? CheckCircle2 : XCircle}
                label="Caixa"
                value={cashRegister ? "Aberto" : "Fechado"}
                tone={cashRegister ? "green" : "orange"}
              />

              <OverviewItem
                icon={Table2}
                label="Mesas cadastradas"
                value={String(tables.length)}
                tone="blue"
              />

              <OverviewItem
                icon={Plus}
                label="Produtos ativos"
                value={String(products.length)}
                tone="orange"
              />

              <OverviewItem
                icon={ReceiptText}
                label="Pedidos fechados hoje"
                value={String(ordersToday.length)}
                tone="purple"
              />
            </div>
          </DashboardDropdown>

          <DashboardDropdown
            title="Produtos mais vendidos"
            description="Ranking dos produtos vendidos hoje."
          >
            {bestSellingProducts.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="Nenhum produto vendido"
                description="O ranking aparece conforme as vendas forem registradas."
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
          </DashboardDropdown>

          <DashboardDropdown title="Atividade recente" description="Status geral do dia.">
            <div className="space-y-4">
              <ActivityItem
                active
                title="Sistema operacional"
                description="Sem erros detectados no dashboard."
                tone="green"
              />

              <ActivityItem
                active={!!cashRegister}
                title={cashRegister ? "Caixa aberto" : "Caixa fechado"}
                description={
                  cashRegister
                    ? "Pronto para registrar vendas e pagamentos."
                    : "Abra o caixa para iniciar a operação financeira."
                }
                tone={cashRegister ? "green" : "orange"}
              />

              <ActivityItem
                active
                title="Dados do dia"
                description="Indicadores calculados com base no período atual."
                tone="blue"
              />
            </div>
          </DashboardDropdown>
        </aside>
      </div>
    </div>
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
      className="group overflow-hidden rounded-3xl border border-neutral-200/80 bg-white/80 shadow-sm shadow-neutral-950/[0.03] backdrop-blur-sm dark:border-neutral-800/80 dark:bg-neutral-950/60 dark:shadow-black/20"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4">
        <div className="min-w-0">
          <p className="font-space-grotesk text-base font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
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
    <div className="rounded-2xl bg-white/60 p-3 ring-1 ring-current/10 dark:bg-neutral-950/30">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 opacity-70" />

        <p className="text-xs font-medium opacity-70">{label}</p>
      </div>

      <p className="mt-2 text-sm font-bold">{value}</p>
    </div>
  );
}

function OperationStep({
  number,
  title,
  description,
  active,
  done,
}: {
  number: string;
  title: string;
  description: string;
  active: boolean;
  done: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 ${
        done
          ? "border-green-200 bg-green-50 dark:border-green-500/20 dark:bg-green-500/10"
          : active
            ? "border-orange-200 bg-orange-50 dark:border-orange-500/20 dark:bg-orange-500/10"
            : "border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950"
      }`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold ${
            done
              ? "bg-green-500 text-white"
              : active
                ? "bg-orange-500 text-white"
                : "bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
          }`}
        >
          {done ? <CheckCircle2 className="h-4 w-4" /> : number}
        </div>

        <p className="font-semibold text-neutral-950 dark:text-neutral-50">
          {title}
        </p>
      </div>

      <p className="mt-3 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
        {description}
      </p>
    </div>
  );
}

function OverviewItem({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone: "green" | "orange" | "blue" | "purple";
}) {
  const toneClass = {
    green:
      "bg-green-50 text-green-600 dark:bg-green-500/10 dark:text-green-400",
    orange:
      "bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400",
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
    purple:
      "bg-purple-50 text-purple-600 dark:bg-purple-500/10 dark:text-purple-400",
  }[tone];

  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="min-w-0">
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          {label}
        </p>

        <p className="mt-1 font-bold text-neutral-950 dark:text-neutral-50">
          {value}
        </p>
      </div>

      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneClass}`}
      >
        <Icon className="h-5 w-5" />
      </div>
    </div>
  );
}

function ActivityItem({
  active,
  title,
  description,
  tone,
}: {
  active: boolean;
  title: string;
  description: string;
  tone: "green" | "orange" | "blue";
}) {
  const toneClass = {
    green: "bg-green-500",
    orange: "bg-orange-500",
    blue: "bg-blue-500",
  }[tone];

  return (
    <div className="flex items-start gap-3">
      <div
        className={`mt-1.5 h-2 w-2 rounded-full ${
          active ? toneClass : "bg-neutral-300 dark:bg-neutral-700"
        }`}
      />

      <div className="min-w-0">
        <p className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
          {title}
        </p>

        <p className="text-xs leading-5 text-neutral-500 dark:text-neutral-400">
          {description}
        </p>
      </div>
    </div>
  );
}