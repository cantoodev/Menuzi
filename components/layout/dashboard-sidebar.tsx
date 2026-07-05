"use client";

import { SubscriptionAlert } from "@/components/layout/subscription-alert";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type ElementType,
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
  Headset,
  Home,
  Lock,
  MessageCircle,
  Package,
  Settings,
  ShoppingCart,
  Smartphone,
  Table2,
  Truck,
  Users,
  Star,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { isProOnlyRoute, type PlanType } from "@/lib/plans";

const SIDEBAR_COLLAPSED_STORAGE_KEY = "menuzi-sidebar-collapsed";

const WHATSAPP_SETTINGS_ROUTE = "/configuracoes/whatsapp";
const SUPPORT_WHATSAPP_NUMBER = "5531971554059";

function getSupportWhatsAppHref(companyName: string) {
  const message = `Olá, suporte Menuzi! Preciso de ajuda com o restaurante ${companyName}.`;

  return `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    message,
  )}`;
}

type SidebarMenuItem = {
  title: string;
  href: string;
  icon: ElementType;
  children?: SidebarMenuItem[];
};

type SidebarMenuGroup = {
  label: string;
  items: SidebarMenuItem[];
};

const menuGroups: SidebarMenuGroup[] = [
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
    ],
  },
  {
    label: "Gestão",
    items: [
      {
        title: "Cardápio",
        href: "/cardapio",
        icon: ChefHat,
        children: [
          { title: "Produtos", href: "/cardapio", icon: ChefHat },
          { title: "Avaliações", href: "/cardapio/avaliacoes", icon: Star },
        ],
      },
      { title: "Clientes", href: "/clientes", icon: Users },
      { title: "Estoque", href: "/estoque", icon: Package },
      { title: "Financeiro", href: "/financeiro", icon: CreditCard },
      { title: "Relatórios", href: "/relatorios", icon: BarChart3 },
      { title: "Fidelidade", href: "/fidelidade", icon: Gift },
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
  header?: ReactNode;
  companyId: string;
  subscriptionMessage: SubscriptionMessage | null;
  planType: PlanType;
  planLabel: string;
};

export function DashboardSidebarShell({
  children,
  header,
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
        SIDEBAR_COLLAPSED_STORAGE_KEY,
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
        String(newValue),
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
        {header && (
          <div className="sticky top-0 z-50 px-4 pt-3 sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-7xl">{header}</div>
          </div>
        )}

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
  const [whatsappStatus, setWhatsappStatus] = useState<string | null>(null);
  const [openDropdowns, setOpenDropdowns] = useState<Record<string, boolean>>(
    {},
  );

  const hasProAccess = planType === "pro";

  const settingsActive =
    pathname === "/configuracoes" || pathname.startsWith("/configuracoes/");

  const whatsappActive =
    pathname === WHATSAPP_SETTINGS_ROUTE ||
    pathname.startsWith(`${WHATSAPP_SETTINGS_ROUTE}/`);

  const whatsappHref = hasProAccess
    ? WHATSAPP_SETTINGS_ROUTE
    : `/upgrade?from=${encodeURIComponent(WHATSAPP_SETTINGS_ROUTE)}`;

  const whatsappConnected = whatsappStatus === "connected";

  const supportWhatsappHref = useMemo(() => {
    return getSupportWhatsAppHref(companyName);
  }, [companyName]);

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
    [supabase],
  );

  const loadWhatsAppStatus = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("whatsapp_instances")
        .select("status")
        .eq("company_id", currentCompanyId)
        .limit(1);

      if (!error) {
        setWhatsappStatus(data?.[0]?.status || null);
      }
    },
    [supabase],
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

        await Promise.all([
          loadPendingOrdersCount(currentCompanyId),
          loadWhatsAppStatus(currentCompanyId),
        ]);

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
  }, [loadPendingOrdersCount, loadWhatsAppStatus, supabase]);

  useEffect(() => {
    if (!companyId) return;

    let active = true;

    const channel = supabase
      .channel(`menuzi-pending-orders-sidebar-${companyId}-${sidebarRealtimeId}`)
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
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [companyId, loadPendingOrdersCount, sidebarRealtimeId, supabase]);

  useEffect(() => {
    if (!companyId) return;

    let active = true;

    const channel = supabase
      .channel(`menuzi-whatsapp-sidebar-${companyId}-${sidebarRealtimeId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "whatsapp_instances",
          filter: `company_id=eq.${companyId}`,
        },
        async () => {
          if (!active) return;

          await loadWhatsAppStatus(companyId);
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [companyId, loadWhatsAppStatus, sidebarRealtimeId, supabase]);

  function isRouteActive(href: string) {
    if (href === "/cardapio") {
      return pathname === "/cardapio";
    }

    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function isMenuItemActive(item: SidebarMenuItem) {
    if (isRouteActive(item.href)) return true;

    return Boolean(item.children?.some((child) => isRouteActive(child.href)));
  }

  function toggleDropdown(item: SidebarMenuItem, activeByRoute: boolean) {
    setOpenDropdowns((currentDropdowns) => ({
      ...currentDropdowns,
      [item.href]: !(currentDropdowns[item.href] ?? activeByRoute),
    }));
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={collapsed ? "shrink-0 p-3" : "shrink-0 p-4"}>
        <div
          className={`flex items-center ${
            collapsed ? "flex-col gap-2" : "gap-2"
          }`}
        >
          <Link
            href="/configuracoes"
            onClick={onNavigate}
            title="Configurações"
            aria-label="Configurações"
            className={`flex h-10 shrink-0 items-center justify-center rounded-xl border transition ${
              collapsed ? "w-full" : "w-10"
            } ${
              settingsActive && !whatsappActive
                ? "border-orange-200 bg-orange-50 text-orange-600 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400"
                : "border-neutral-200 bg-white text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-50"
            }`}
          >
            <Settings className="h-4 w-4" />
          </Link>

          {onToggle && (
            <button
              type="button"
              onClick={onToggle}
              className={`hidden h-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-950 lg:inline-flex dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-50 ${
                collapsed ? "w-full" : "w-10"
              }`}
              title={collapsed ? "Expandir menu" : "Recolher menu"}
              aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          )}
        </div>
      </div>

      <nav
        className={`min-h-0 flex-1 space-y-4 overflow-y-auto pb-3 transition-all duration-300 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-neutral-300 hover:scrollbar-thumb-neutral-400 dark:scrollbar-thumb-neutral-700 dark:hover:scrollbar-thumb-neutral-600 ${
          collapsed ? "px-3" : "px-4"
        }`}
      >
        {menuGroups.map((group) => (
          <div key={group.label}>
            {!collapsed ? (
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-400 dark:text-neutral-600">
                {group.label}
              </p>
            ) : (
              <div className="mx-auto mb-2 h-px w-8 bg-neutral-200 dark:bg-neutral-800" />
            )}

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const children = item.children || [];
                const hasChildren = children.length > 0;
                const isActive = isMenuItemActive(item);
                const locked = !hasProAccess && isProOnlyRoute(item.href);
                const href = locked
                  ? `/upgrade?from=${encodeURIComponent(item.href)}`
                  : item.href;
                const dropdownOpen =
                  openDropdowns[item.href] ?? isActive;
                const showPendingOrdersBadge =
                  item.href === "/pedidos" && pendingOrdersCount > 0;

                if (hasChildren) {
                  return (
                    <div key={item.href} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => toggleDropdown(item, isActive)}
                        title={collapsed ? item.title : undefined}
                        aria-expanded={dropdownOpen}
                        className={`group relative flex w-full items-center rounded-xl text-sm font-medium transition ${
                          collapsed
                            ? "h-11 justify-center px-0"
                            : "gap-3 px-3 py-2"
                        } ${
                          isActive
                            ? "bg-neutral-950 text-white dark:bg-neutral-50 dark:text-neutral-950"
                            : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-50"
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive
                              ? "text-orange-500"
                              : "text-neutral-400 group-hover:text-orange-500 dark:text-neutral-500"
                          }`}
                        />

                        {!collapsed && (
                          <>
                            <span className="min-w-0 flex-1 truncate text-left">
                              {item.title}
                            </span>

                            <ChevronRight
                              className={`h-4 w-4 shrink-0 text-neutral-400 transition ${
                                dropdownOpen ? "rotate-90 text-orange-500" : ""
                              }`}
                            />
                          </>
                        )}

                        {collapsed && (
                          <>
                            <ChevronRight
                              className={`absolute right-1 top-1 h-3 w-3 text-neutral-400 transition ${
                                dropdownOpen ? "rotate-90 text-orange-500" : ""
                              }`}
                            />

                            <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 shadow-lg group-hover:block dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
                              {item.title}
                            </span>
                          </>
                        )}
                      </button>

                      {dropdownOpen && (
                        <div
                          className={`space-y-1 ${
                            collapsed
                              ? "pt-1"
                              : "ml-5 border-l border-neutral-200 pl-2 dark:border-neutral-800"
                          }`}
                        >
                          {children.map((child) => {
                            const ChildIcon = child.icon;
                            const childActive = isRouteActive(child.href);
                            const childLocked =
                              !hasProAccess && isProOnlyRoute(child.href);
                            const childHref = childLocked
                              ? `/upgrade?from=${encodeURIComponent(
                                  child.href,
                                )}`
                              : child.href;

                            return (
                              <Link
                                key={child.href}
                                href={childHref}
                                onClick={onNavigate}
                                title={
                                  collapsed
                                    ? childLocked
                                      ? `${child.title} · Pro`
                                      : child.title
                                    : undefined
                                }
                                className={`group relative flex items-center rounded-xl text-sm font-medium transition ${
                                  collapsed
                                    ? "h-9 justify-center px-0"
                                    : "gap-3 px-3 py-2"
                                } ${
                                  childActive
                                    ? "bg-orange-50 text-orange-700 ring-1 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20"
                                    : childLocked
                                      ? "text-neutral-400 hover:bg-orange-50 hover:text-orange-700 dark:text-neutral-600 dark:hover:bg-orange-500/10 dark:hover:text-orange-400"
                                      : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-50"
                                }`}
                              >
                                <ChildIcon
                                  className={`h-4 w-4 shrink-0 ${
                                    childActive
                                      ? "text-orange-500"
                                      : childLocked
                                        ? "text-neutral-400 group-hover:text-orange-500 dark:text-neutral-600"
                                        : "text-neutral-400 group-hover:text-orange-500 dark:text-neutral-500"
                                  }`}
                                />

                                {!collapsed && (
                                  <>
                                    <span className="min-w-0 flex-1 truncate">
                                      {child.title}
                                    </span>

                                    {childLocked && (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-orange-700 ring-1 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20">
                                        <Lock className="h-3 w-3" />
                                        Pro
                                      </span>
                                    )}
                                  </>
                                )}

                                {collapsed && childLocked && (
                                  <span className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-orange-500 text-white">
                                    <Lock className="h-2.5 w-2.5" />
                                  </span>
                                )}

                                {collapsed && (
                                  <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 shadow-lg group-hover:block dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
                                    {child.title}

                                    {childLocked && (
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
                      )}
                    </div>
                  );
                }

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
                      collapsed ? "h-11 justify-center px-0" : "gap-3 px-3 py-2"
                    } ${
                      isActive
                        ? "bg-neutral-950 text-white dark:bg-neutral-50 dark:text-neutral-950"
                        : locked
                          ? "text-neutral-400 hover:bg-orange-50 hover:text-orange-700 dark:text-neutral-600 dark:hover:bg-orange-500/10 dark:hover:text-orange-400"
                          : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-50"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive
                          ? "text-orange-500"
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

      <div className="shrink-0 px-3 pb-2 pt-2 transition-all duration-300">
        {collapsed ? (
          <a
            href={supportWhatsappHref}
            target="_blank"
            rel="noreferrer"
            onClick={onNavigate}
            title="Suporte Menuzi"
            aria-label="Suporte Menuzi"
            className="group relative flex h-11 items-center justify-center overflow-hidden rounded-2xl border border-neutral-200 bg-white text-neutral-600 transition hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:border-orange-500/20 dark:hover:bg-orange-500/10 dark:hover:text-orange-400"
          >
            <Headset className="h-4 w-4" />

            <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 shadow-lg group-hover:block dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
              Suporte Menuzi
            </span>
          </a>
        ) : (
          <a
            href={supportWhatsappHref}
            target="_blank"
            rel="noreferrer"
            onClick={onNavigate}
            className="group flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-3 text-sm font-semibold text-neutral-700 transition hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-orange-500/20 dark:hover:bg-orange-500/10 dark:hover:text-orange-400"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
              <Headset className="h-4 w-4" />
            </span>

            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">Suporte</span>
              <span className="block truncate text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                Chamar atendimento
              </span>
            </span>

            <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400 transition group-hover:text-orange-500" />
          </a>
        )}
      </div>

      <div className="shrink-0 px-3 pb-2 pt-2 transition-all duration-300">
        {collapsed ? (
          <Link
            href={whatsappHref}
            onClick={onNavigate}
            title={
              hasProAccess
                ? "WhatsApp · Automação de pedidos"
                : "WhatsApp Pro · Atualizar plano"
            }
            className={`group relative flex h-11 items-center justify-center overflow-hidden rounded-2xl border transition ${
              whatsappActive
                ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400"
                : hasProAccess
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:hover:bg-emerald-500/15"
                  : "border-neutral-200 bg-white text-neutral-500 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:border-emerald-500/20 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-400"
            }`}
          >
            <span className="pointer-events-none absolute -right-4 -top-4 h-10 w-10 rounded-full bg-emerald-500/20 blur-xl dark:bg-emerald-500/30" />

            <MessageCircle className="relative h-4 w-4" />

            {!hasProAccess && (
              <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-orange-500 text-white">
                <Lock className="h-2.5 w-2.5" />
              </span>
            )}

            {hasProAccess && whatsappConnected && (
              <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-neutral-950" />
            )}

            <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 shadow-lg group-hover:block dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
              WhatsApp

              {!hasProAccess && (
                <span className="ml-2 rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                  Pro
                </span>
              )}
            </span>
          </Link>
        ) : (
          <Link
            href={whatsappHref}
            onClick={onNavigate}
            className={`group relative block overflow-hidden rounded-2xl border p-3 transition hover:-translate-y-0.5 ${
              whatsappActive
                ? "border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-emerald-50 shadow-sm shadow-emerald-500/10 dark:border-emerald-500/30 dark:from-emerald-500/10 dark:via-neutral-950 dark:to-neutral-950"
                : hasProAccess
                  ? "border-emerald-200 bg-gradient-to-br from-white via-emerald-50/70 to-white shadow-sm shadow-emerald-500/5 hover:border-emerald-300 hover:shadow-md hover:shadow-emerald-500/10 dark:border-emerald-500/20 dark:from-neutral-950 dark:via-emerald-500/10 dark:to-neutral-950"
                  : "border-neutral-200 bg-gradient-to-br from-white via-neutral-50 to-white shadow-sm hover:border-emerald-200 hover:bg-emerald-50 dark:border-neutral-800 dark:from-neutral-950 dark:via-neutral-900 dark:to-neutral-950 dark:hover:border-emerald-500/20"
            }`}
          >
            <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-emerald-500/20 blur-2xl dark:bg-emerald-500/30" />
            <div className="pointer-events-none absolute -bottom-12 left-6 h-24 w-24 rounded-full bg-emerald-300/20 blur-2xl dark:bg-emerald-400/15" />

            <div className="relative flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2.5">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ring-4 ${
                    hasProAccess
                      ? "bg-emerald-500 ring-emerald-500/15 dark:ring-emerald-500/20"
                      : "bg-neutral-900 ring-neutral-900/10 dark:bg-neutral-700 dark:ring-white/10"
                  }`}
                >
                  {hasProAccess ? (
                    <MessageCircle className="h-4 w-4" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-bold text-neutral-950 dark:text-white">
                      WhatsApp Pro
                    </p>

                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        hasProAccess
                          ? whatsappConnected
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
                          : "bg-orange-100 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400"
                      }`}
                    >
                      {hasProAccess
                        ? whatsappConnected
                          ? "Online"
                          : "Novo"
                        : "Pro"}
                    </span>
                  </div>

                  <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-neutral-500 dark:text-neutral-400">
                    {hasProAccess
                      ? "Automatize avisos de pedidos pelo WhatsApp."
                      : "Atualize para liberar automações por WhatsApp."}
                  </p>

                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm shadow-emerald-500/20 transition group-hover:bg-emerald-700">
                    {hasProAccess ? "Configurar" : "Atualizar plano"}
                    <ChevronRight className="h-3 w-3" />
                  </div>
                </div>
              </div>
            </div>
          </Link>
        )}
      </div>

      <div className="shrink-0 px-3 pb-3 pt-2 transition-all duration-300">
        {collapsed ? (
          <Link
            href="/upgrade"
            title={hasProAccess ? planLabel : "Atualizar para Pro"}
            className={`relative flex h-11 items-center justify-center overflow-hidden rounded-2xl border transition ${
              hasProAccess
                ? "border-orange-200 bg-orange-50 text-orange-600 hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/15"
                : "border-neutral-200 bg-white text-neutral-700 shadow-sm hover:border-orange-200 hover:bg-orange-50 hover:text-orange-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-orange-500/20 dark:hover:bg-orange-500/10 dark:hover:text-orange-400"
            }`}
          >
            <span className="pointer-events-none absolute -right-4 -top-4 h-10 w-10 rounded-full bg-orange-500/20 blur-xl dark:bg-orange-500/30" />

            {hasProAccess ? (
              <Crown className="relative h-4 w-4" />
            ) : (
              <Lock className="relative h-4 w-4" />
            )}
          </Link>
        ) : (
          <div className="relative overflow-hidden rounded-2xl border border-orange-200/80 bg-gradient-to-br from-white via-orange-50/70 to-white p-3 text-neutral-950 shadow-sm shadow-orange-500/5 dark:border-orange-500/20 dark:from-neutral-950 dark:via-neutral-900 dark:to-neutral-950 dark:text-white dark:shadow-black/20">
            <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-orange-500/20 blur-2xl dark:bg-orange-500/35" />
            <div className="pointer-events-none absolute -bottom-12 left-6 h-24 w-24 rounded-full bg-orange-300/20 blur-2xl dark:bg-orange-400/15" />

            <div className="relative flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white ring-4 ring-orange-500/15 dark:ring-orange-500/20">
                  {hasProAccess ? (
                    <Crown className="h-4 w-4" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-neutral-950 dark:text-white">
                    {hasProAccess ? "Plano Pro ativo" : "Upgrade Pro!"}
                  </p>

                  <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-neutral-500 dark:text-neutral-400">
                    {hasProAccess
                      ? "Recursos avançados liberados para esta empresa."
                      : "Libere PDV, KDS, Delivery, Estoque e Fidelidade."}
                  </p>
                </div>
              </div>

              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-orange-200 bg-white/70 text-orange-600 dark:border-white/10 dark:bg-white/5 dark:text-neutral-300">
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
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
      className={`fixed left-0 top-0 z-40 hidden h-screen overflow-hidden border-r border-neutral-200 bg-white transition-all duration-300 lg:block dark:border-neutral-800 dark:bg-neutral-950 ${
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