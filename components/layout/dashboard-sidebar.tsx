"use client";

import { SubscriptionAlert } from "@/components/layout/subscription-alert";
import { SubscriptionCountdown } from "@/components/layout/subscription-countdown";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Crown,
  Gift,
  Home,
  Lock,
  Package,
  Settings,
  ShoppingCart,
  Smartphone,
  Store,
  Table2,
  Truck,
  Users,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { isProOnlyRoute, type PlanType } from "@/lib/plans";

const SIDEBAR_COLLAPSED_STORAGE_KEY = "menuzi-sidebar-collapsed";

const menuGroups = [
  {
    label: "Principal",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: Home },
      { title: "Vendas / PDV", href: "/vendas", icon: ShoppingCart },
      { title: "Pedidos", href: "/pedidos", icon: ClipboardList },
    ],
  },
  {
    label: "Atendimento",
    items: [
      { title: "Garçom", href: "/garcom", icon: Smartphone },
      { title: "Mesas e Comandas", href: "/mesas", icon: Table2 },
      { title: "Cozinha / KDS", href: "/cozinha", icon: ChefHat },
      { title: "Delivery", href: "/delivery", icon: Truck },
      { title: "Clientes", href: "/clientes", icon: Users },
      { title: "Fidelidade", href: "/fidelidade", icon: Gift },
    ],
  },
  {
    label: "Gestão",
    items: [
      { title: "Cardápio", href: "/cardapio", icon: ChefHat },
      { title: "Estoque", href: "/estoque", icon: Package },
      { title: "Financeiro", href: "/financeiro", icon: CreditCard },
      { title: "Relatórios", href: "/relatorios", icon: BarChart3 },
    ],
  },
  {
    label: "Sistema",
    items: [
      { title: "Configurações", href: "/configuracoes", icon: Settings },
    ],
  },
];

type SubscriptionMessage = {
  type: string;
  iconName: "success" | "danger" | "warning" | "trial";
  title: string;
  description: string;
  className: string;
  iconClassName: string;
};

type DashboardSidebarShellProps = {
  children: ReactNode;
  companyId: string;
  subscriptionMessage: SubscriptionMessage | null;
  planType: PlanType;
  planLabel: string;
};

export function DashboardSidebarShell({
  children,
  companyId,
  subscriptionMessage,
  planType,
  planLabel,
}: DashboardSidebarShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const savedState = window.localStorage.getItem(
        SIDEBAR_COLLAPSED_STORAGE_KEY
      );

      setCollapsed(savedState === "true");
      setMounted(true);
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, []);

  function handleToggleSidebar() {
    setCollapsed((currentValue) => {
      const newValue = !currentValue;

      window.localStorage.setItem(
        SIDEBAR_COLLAPSED_STORAGE_KEY,
        String(newValue)
      );

      return newValue;
    });
  }

  return (
    <>
      <DashboardSidebar
        collapsed={collapsed}
        mounted={mounted}
        onToggle={handleToggleSidebar}
        planType={planType}
        planLabel={planLabel}
      />

      <div
        className={`min-h-screen transition-all duration-300 ${
          collapsed ? "lg:pl-20" : "lg:pl-72"
        }`}
      >
        <main className="mx-auto w-full max-w-7xl px-4 pb-6 pt-4 sm:px-6 lg:px-8">
          {subscriptionMessage && (
            <div data-alert>
              <SubscriptionAlert
                title={subscriptionMessage.title}
                description={subscriptionMessage.description}
                className={subscriptionMessage.className}
                iconClassName={subscriptionMessage.iconClassName}
                iconName={subscriptionMessage.iconName}
                storageKey={`menuzi-subscription-alert-${companyId}-${subscriptionMessage.type}`}
              />
            </div>
          )}

          {children}
        </main>
      </div>
    </>
  );
}

export function SidebarContent({
  onNavigate,
  collapsed = false,
  onToggle,
  planType,
  planLabel,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
  onToggle?: () => void;
  planType: PlanType;
  planLabel: string;
}) {
  const pathname = usePathname();
  const supabase = useMemo(() => createClient(), []);
  const sidebarRealtimeId = useId().replaceAll(":", "");

  const [companyName, setCompanyName] = useState("Meu Restaurante");
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);

  const loadPendingOrdersCount = useCallback(
    async (currentCompanyId: string) => {
      const { count, error } = await supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("company_id", currentCompanyId)
        .eq("status", "pending");

      if (!error) {
        setPendingOrdersCount(count || 0);
      }
    },
    [supabase]
  );

  useEffect(() => {
    let active = true;

    const timeoutId = window.setTimeout(() => {
      async function loadCompanyData() {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active || !user) return;

        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("company_id")
          .eq("id", user.id)
          .limit(1);

        if (!active || profileError) return;

        const currentCompanyId = profileData?.[0]?.company_id;

        if (!currentCompanyId) return;

        setCompanyId(currentCompanyId);
        await loadPendingOrdersCount(currentCompanyId);

        if (!active) return;

        const { data: companyData, error: companyError } = await supabase
          .from("companies")
          .select("name")
          .eq("id", currentCompanyId)
          .limit(1);

        if (!active || companyError) return;

        const currentCompanyName = companyData?.[0]?.name;

        if (currentCompanyName) {
          setCompanyName(currentCompanyName);
        }
      }

      void loadCompanyData();
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [loadPendingOrdersCount, supabase]);

  useEffect(() => {
    if (!companyId) return;

    let active = true;

    const channel = supabase
      .channel(
        `menuzi-pending-orders-sidebar-${companyId}-${sidebarRealtimeId}`
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `company_id=eq.${companyId}`,
        },
        async () => {
          if (!active) return;

          await loadPendingOrdersCount(companyId);
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [companyId, loadPendingOrdersCount, sidebarRealtimeId, supabase]);

  const hasProAccess = planType === "pro";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={collapsed ? "shrink-0 p-3" : "shrink-0 p-4"}>
        <div
          className={`rounded-2xl border border-neutral-200 bg-neutral-50 transition-all duration-300 dark:border-neutral-800 dark:bg-neutral-900 ${
            collapsed ? "p-2" : "p-4"
          }`}
        >
          <div
            className={`flex items-center ${
              collapsed ? "justify-center" : "gap-3"
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-neutral-200 dark:bg-neutral-950 dark:ring-neutral-800">
              <Store className="h-5 w-5 text-orange-500" />
            </div>

            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  {companyName}
                </p>

                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Conta empresarial
                </p>
              </div>
            )}
          </div>

          {!collapsed && (
            <>
              <div className="mt-4">
                <SubscriptionCountdown />
              </div>

              <div
                className={`mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                  hasProAccess
                    ? "bg-orange-50 text-orange-700 ring-1 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20"
                    : "bg-neutral-100 text-neutral-600 ring-1 ring-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:ring-neutral-700"
                }`}
              >
                {hasProAccess ? (
                  <Crown className="h-3.5 w-3.5" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}

                {planLabel}
              </div>
            </>
          )}
        </div>

        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            className={`mt-3 hidden h-10 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white text-sm font-medium text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950 lg:inline-flex dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-50 ${
              collapsed ? "w-full px-0" : "w-full px-3"
            }`}
            title={collapsed ? "Expandir menu" : "Recolher menu"}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                Recolher menu
              </>
            )}
          </button>
        )}
      </div>

      <nav
        className={`min-h-0 flex-1 space-y-4 overflow-y-auto pb-3 transition-all duration-300 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-neutral-300 hover:scrollbar-thumb-neutral-400 dark:scrollbar-thumb-neutral-700 dark:hover:scrollbar-thumb-neutral-600 ${
          collapsed ? "px-3" : "px-4"
        }`}
      >
        {menuGroups.map((group) => (
          <div key={group.label}>
            {!collapsed ? (
              <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-600">
                {group.label}
              </p>
            ) : (
              <div className="mx-auto mb-2 h-px w-8 bg-neutral-200 dark:bg-neutral-800" />
            )}

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;

                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

                const locked = !hasProAccess && isProOnlyRoute(item.href);

                const href = locked
                  ? `/upgrade?from=${encodeURIComponent(item.href)}`
                  : item.href;

                const showPendingOrdersBadge =
                  item.href === "/pedidos" && pendingOrdersCount > 0;

                return (
                  <Link
                    key={item.href}
                    href={href}
                    onClick={onNavigate}
                    title={
                      collapsed
                        ? locked
                          ? `${item.title} · Pro`
                          : item.title
                        : undefined
                    }
                    className={`group relative flex items-center rounded-xl text-sm font-medium transition ${
                      collapsed
                        ? "h-11 justify-center px-0"
                        : "gap-3 px-3 py-2"
                    } ${
                      isActive
                        ? "bg-orange-500 text-white"
                        : locked
                          ? "text-neutral-400 hover:bg-orange-50 hover:text-orange-700 dark:text-neutral-600 dark:hover:bg-orange-500/10 dark:hover:text-orange-400"
                          : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-50"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive
                          ? "text-white"
                          : locked
                            ? "text-neutral-400 group-hover:text-orange-500 dark:text-neutral-600"
                            : "text-neutral-400 group-hover:text-orange-500 dark:text-neutral-500"
                      }`}
                    />

                    {!collapsed && (
                      <>
                        <span className="min-w-0 flex-1 truncate">
                          {item.title}
                        </span>

                        {showPendingOrdersBadge && (
                          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">
                            {pendingOrdersCount > 99
                              ? "99+"
                              : pendingOrdersCount}
                          </span>
                        )}

                        {locked && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-orange-700 ring-1 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20">
                            <Lock className="h-3 w-3" />
                            Pro
                          </span>
                        )}
                      </>
                    )}

                    {collapsed && showPendingOrdersBadge && (
                      <span className="absolute right-1 top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-neutral-950">
                        {pendingOrdersCount > 9 ? "9+" : pendingOrdersCount}
                      </span>
                    )}

                    {collapsed && locked && !showPendingOrdersBadge && (
                      <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-orange-500 text-white">
                        <Lock className="h-2.5 w-2.5" />
                      </span>
                    )}

                    {collapsed && (
                      <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 shadow-lg group-hover:block dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
                        {item.title}

                        {locked && (
                          <span className="ml-2 rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                            Pro
                          </span>
                        )}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-neutral-200 p-3 transition-all duration-300 dark:border-neutral-800">
        {collapsed ? (
          <Link
            href={hasProAccess ? "/dashboard" : "/upgrade"}
            title={hasProAccess ? planLabel : "Atualizar para Pro"}
            className={`flex h-11 items-center justify-center rounded-xl border ${
              hasProAccess
                ? "border-orange-200 bg-orange-50 dark:border-orange-500/20 dark:bg-orange-500/10"
                : "border-neutral-200 bg-neutral-50 hover:border-orange-200 hover:bg-orange-50 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-orange-500/20 dark:hover:bg-orange-500/10"
            }`}
          >
            {hasProAccess ? (
              <Crown className="h-4 w-4 text-orange-500" />
            ) : (
              <Lock className="h-4 w-4 text-neutral-500" />
            )}
          </Link>
        ) : hasProAccess ? (
          <div className="rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 dark:border-orange-500/20 dark:bg-orange-500/10">
            <p className="flex items-center gap-2 text-xs font-semibold text-orange-700 dark:text-orange-400">
              <Crown className="h-3.5 w-3.5" />
              {planLabel}
            </p>

            <p className="mt-0.5 text-[11px] leading-4 text-neutral-500 dark:text-neutral-400">
              Recursos Pro liberados para esta empresa.
            </p>
          </div>
        ) : (
          <Link
            href="/upgrade"
            className="block rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 transition hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:hover:bg-orange-500/15"
          >
            <p className="flex items-center gap-2 text-xs font-semibold text-neutral-950 dark:text-neutral-50">
              <Crown className="h-3.5 w-3.5 text-orange-500" />
              Atualize para Pro
            </p>

            <p className="mt-0.5 text-[11px] leading-4 text-neutral-500 dark:text-neutral-400">
              Libere PDV, KDS, Delivery, Estoque e Fidelidade.
            </p>
          </Link>
        )}
      </div>
    </div>
  );
}

export function DashboardSidebar({
  collapsed = false,
  mounted = true,
  onToggle,
  planType,
  planLabel,
}: {
  collapsed?: boolean;
  mounted?: boolean;
  onToggle?: () => void;
  planType: PlanType;
  planLabel: string;
}) {
  return (
    <aside
      className={`fixed left-0 top-16 z-40 hidden h-[calc(100vh-4rem)] overflow-hidden border-r border-neutral-200 bg-white transition-all duration-300 lg:block dark:border-neutral-800 dark:bg-neutral-950 ${
        collapsed ? "w-20" : "w-72"
      } ${mounted ? "opacity-100" : "opacity-0"}`}
    >
      <SidebarContent
        collapsed={collapsed}
        onToggle={onToggle}
        planType={planType}
        planLabel={planLabel}
      />
    </aside>
  );
}