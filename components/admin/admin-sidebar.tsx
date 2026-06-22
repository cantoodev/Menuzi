"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  ChevronRight,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Settings,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

import { MenuziLogo } from "@/components/brand/menuzi-logo";

type AdminNavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
};

const primaryItems: AdminNavItem[] = [
  { label: "Visão geral", href: "/admin", icon: LayoutDashboard },
  { label: "Empresas", href: "/admin/empresas", icon: Building2 },
  { label: "WhatsApp", href: "/admin/whatsapp", icon: MessageCircle },
  { label: "Assinaturas", href: "/admin/assinaturas", icon: CreditCard },
  { label: "Pagamentos", href: "/admin/pagamentos", icon: BarChart3 },
  { label: "Logs", href: "/admin/logs", icon: FileText },
  { label: "Configurações", href: "/admin/configuracoes", icon: Settings },
];

function isActivePath(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function AdminNavLink({ item, onNavigate }: { item: AdminNavItem; onNavigate?: () => void }) {
  const pathname = usePathname();
  const Icon = item.icon;
  const active = isActivePath(pathname, item.href);

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={`group flex h-11 items-center justify-between gap-3 rounded-2xl px-3 text-sm font-semibold transition ${
        active
          ? "bg-orange-500 text-white shadow-sm shadow-orange-500/20"
          : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-50"
      }`}
    >
      <span className="flex min-w-0 items-center gap-3">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
            active
              ? "bg-white/15 text-white"
              : "bg-neutral-100 text-neutral-500 group-hover:text-neutral-900 dark:bg-neutral-900 dark:text-neutral-400 dark:group-hover:text-neutral-100"
          }`}
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className="truncate">{item.label}</span>
      </span>

      {item.badge ? (
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${active ? "bg-white/15 text-white" : "bg-neutral-100 text-neutral-500 dark:bg-neutral-900 dark:text-neutral-500"}`}>
          {item.badge}
        </span>
      ) : active ? (
        <ChevronRight className="h-4 w-4 shrink-0" />
      ) : null}
    </Link>
  );
}

function AdminSidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-neutral-200 px-5 py-5 dark:border-neutral-800">
        <div className="flex items-center justify-between gap-3">
          <MenuziLogo size="md" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin
          </span>
        </div>
        <p className="mt-3 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
          Operação, suporte, planos e integrações do Menuzi.
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {primaryItems.map((item) => (
          <AdminNavLink key={item.label} item={item} onNavigate={onNavigate} />
        ))}
      </nav>

      <div className="space-y-2 border-t border-neutral-200 p-3 dark:border-neutral-800">
        <Link href="/dashboard" className="flex h-11 items-center gap-3 rounded-2xl px-3 text-sm font-semibold text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-50">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 dark:bg-neutral-900 dark:text-neutral-400">
            <ArrowLeftRight className="h-4 w-4" />
          </span>
          Voltar ao painel
        </Link>

        <form action="/auth/signout" method="post">
          <button className="flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm font-semibold text-neutral-500 transition hover:bg-red-50 hover:text-red-600 dark:text-neutral-500 dark:hover:bg-red-500/10 dark:hover:text-red-400">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 dark:bg-neutral-900 dark:text-neutral-400">
              <LogOut className="h-4 w-4" />
            </span>
            Sair
          </button>
        </form>
      </div>
    </div>
  );
}

export function AdminSidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-neutral-200 bg-white/90 px-4 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/90 lg:hidden">
        <MenuziLogo size="sm" />
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-900"
          aria-label="Abrir menu administrativo"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950 lg:block">
        <AdminSidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Fechar menu" onClick={() => setMobileOpen(false)} className="absolute inset-0 bg-neutral-950/50" />
          <aside className="absolute inset-y-0 left-0 w-[min(88vw,320px)] border-r border-neutral-200 bg-white shadow-2xl dark:border-neutral-800 dark:bg-neutral-950">
            <div className="absolute right-3 top-3 z-10">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-600 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300"
                aria-label="Fechar menu administrativo"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <AdminSidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}
    </>
  );
}
