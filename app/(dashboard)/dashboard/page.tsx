"use client";

import Link from "next/link";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  DollarSign,
  Plus,
  ReceiptText,
  ShoppingCart,
  Table2,
  TrendingUp,
  Wallet,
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

export default function DashboardPage() {
  const supabase = useMemo(() => createClient(), []);

  const [ordersToday, setOrdersToday] = useState<Order[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [cashRegister, setCashRegister] = useState<CashRegister | null>(null);
  const [bestSellingProducts, setBestSellingProducts] = useState<
    BestSellingProduct[]
  >([]);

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
        `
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

      return (data || []) as Order[];
    },
    [supabase]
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
    [supabase]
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
    [supabase]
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
    [supabase]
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
        .gte("created_at", getTodayStartDate())
        .lte("created_at", getTodayEndDate());

      if (error) {
        toast.error(error.message);
        return [];
      }

      const groupedProducts: Record<string, BestSellingProduct> = {};

      ((data || []) as OrderItem[]).forEach((item) => {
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
    [supabase]
  );

  const loadDashboard = useCallback(async () => {
    setLoading(true);

    const companyId = await getCompanyId();

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      setLoading(false);
      return;
    }

    const [
      ordersData,
      tablesData,
      productsData,
      cashRegisterData,
      bestSellingData,
    ] = await Promise.all([
      getOrdersToday(companyId),
      getTables(companyId),
      getProducts(companyId),
      getOpenCashRegister(companyId),
      getBestSellingProducts(companyId),
    ]);

    setOrdersToday(ordersData);
    setTables(tablesData);
    setProducts(productsData);
    setCashRegister(cashRegisterData);
    setBestSellingProducts(bestSellingData);

    setLoading(false);
  }, [
    getBestSellingProducts,
    getCompanyId,
    getOpenCashRegister,
    getOrdersToday,
    getProducts,
    getTables,
  ]);

  const totalReceivedToday = ordersToday.reduce((acc, order) => {
    return acc + getOrderPaymentTotal(order);
  }, 0);

  const occupiedTables = tables.filter(
    (table) => table.status === "occupied"
  ).length;

  const averageTicket =
    ordersToday.length > 0 ? totalReceivedToday / ordersToday.length : 0;

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadDashboard();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadDashboard]);

  const stats = [
    {
      title: "Vendas hoje",
      value: totalReceivedToday.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      }),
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
      value: averageTicket.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      }),
      icon: TrendingUp,
      color: "text-purple-600 dark:text-purple-400",
      bg: "bg-purple-50 dark:bg-purple-500/10",
    },
  ];

  const quickActions = [
    {
      title: "Mesas",
      description: "Gerenciar salão e comandas",
      href: "/mesas",
      icon: Table2,
    },
    {
      title: "Cardápio",
      description: "Cadastrar produtos",
      href: "/cardapio",
      icon: Plus,
    },
    {
      title: "Financeiro",
      description: "Abrir ou fechar caixa",
      href: "/financeiro",
      icon: Wallet,
    },
    {
      title: "Relatórios",
      description: "Ver vendas e desempenho",
      href: "/relatorios",
      icon: BarChart3,
    },
  ];

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <PageHeader
          title="Dashboard"
          description="Acompanhe em tempo real o desempenho do seu estabelecimento."
        />

        <button
          type="button"
          onClick={loadDashboard}
          className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-200 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
        >
          Atualizar dados
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                    {stat.title}
                  </p>

                  <h2 className="mt-3 text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50 sm:text-3xl">
                    {loading ? "..." : stat.value}
                  </h2>
                </div>

                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.bg}`}
                >
                  <Icon className={`h-5 w-5 ${stat.color}`} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <ContentCard
            title="Visão geral"
            description="Resumo operacional do estabelecimento."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  </div>

                  <div>
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">
                      Status do sistema
                    </p>

                    <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
                      Operacional
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                    <Wallet className="h-5 w-5 text-orange-500" />
                  </div>

                  <div>
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">
                      Caixa
                    </p>

                    <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
                      {cashRegister ? "Aberto" : "Fechado"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  Produtos cadastrados
                </p>

                <h3 className="mt-3 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
                  {products.length}
                </h3>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  Mesas cadastradas
                </p>

                <h3 className="mt-3 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
                  {tables.length}
                </h3>
              </div>
            </div>
          </ContentCard>

          <ContentCard
            title="Atalhos rápidos"
            description="Acesse as principais áreas do sistema com um clique."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {quickActions.map((action) => {
                const Icon = action.icon;

                return (
                  <Link
                    key={action.href}
                    href={action.href}
                    className="group rounded-2xl border border-neutral-200 bg-neutral-50 p-4 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-900"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-neutral-200 transition group-hover:text-orange-500 dark:bg-neutral-900 dark:ring-neutral-800">
                        <Icon className="h-5 w-5" />
                      </div>

                      <div>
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
                      <div>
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
                            }
                          )}{" "}
                          • {getPaymentSummaryLabel(order)}
                        </p>

                        {payments.length > 1 && (
                          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                            {payments
                              .map((payment) =>
                                getPaymentMethodLabel(payment.payment_method)
                              )
                              .join(" + ")}
                          </p>
                        )}
                      </div>

                      <div className="sm:text-right">
                        <p className="font-semibold text-orange-600 dark:text-orange-400">
                          {Number(order.total).toLocaleString("pt-BR", {
                            style: "currency",
                            currency: "BRL",
                          })}
                        </p>

                        <p className="mt-1 text-xs text-green-600 dark:text-green-400">
                          Recebido:{" "}
                          {paymentTotal.toLocaleString("pt-BR", {
                            style: "currency",
                            currency: "BRL",
                          })}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ContentCard>
        </div>

        <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <ContentCard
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
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-sm font-bold text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
                        {index + 1}
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                          {product.name}
                        </p>

                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          {product.quantity} unidade(s)
                        </p>
                      </div>
                    </div>

                    <p className="text-sm font-semibold text-orange-600 dark:text-orange-400">
                      {product.total.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </ContentCard>

          <ContentCard
            title="Atividade recente"
            description="Status geral do dia."
          >
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="mt-1.5 h-2 w-2 rounded-full bg-green-500" />

                <div>
                  <p className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
                    Sistema operacional
                  </p>

                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Sem erros detectados
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div
                  className={`mt-1.5 h-2 w-2 rounded-full ${
                    cashRegister ? "bg-green-500" : "bg-orange-500"
                  }`}
                />

                <div>
                  <p className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
                    Caixa {cashRegister ? "aberto" : "fechado"}
                  </p>

                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {cashRegister
                      ? "Pronto para registrar vendas."
                      : "Abra o caixa para registrar pagamentos."}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="mt-1.5 h-2 w-2 rounded-full bg-blue-500" />

                <div>
                  <p className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
                    Dashboard atualizado
                  </p>

                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Dados carregados com base no dia atual.
                  </p>
                </div>
              </div>
            </div>
          </ContentCard>
        </div>
      </div>
    </div>
  );
}