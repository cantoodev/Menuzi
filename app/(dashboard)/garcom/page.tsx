"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ClipboardList,
  CreditCard,
  Search,
  Smartphone,
  Table2,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { ContentCard } from "@/components/layout/content-card";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";

type TableStatus = "available" | "occupied" | "payment";

type RestaurantTable = {
  id: string;
  company_id: string;
  number: string;
  status: TableStatus;
  active: boolean;
};

const TABLE_STATUS_ICONS: Record<TableStatus, LucideIcon> = {
  available: Table2,
  occupied: ClipboardList,
  payment: CreditCard,
};

function getStatusLabel(status: TableStatus) {
  if (status === "available") return "Livre";
  if (status === "occupied") return "Ocupada";

  return "Aguardando pagamento";
}

function getStatusDescription(status: TableStatus) {
  if (status === "available") {
    return "Abrir comanda";
  }

  if (status === "occupied") {
    return "Adicionar itens";
  }

  return "Fechar conta";
}

function getStatusClass(status: TableStatus) {
  if (status === "available") {
    return "border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "occupied") {
    return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400";
  }

  return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400";
}

function getCardClass(status: TableStatus) {
  if (status === "available") {
    return "border-green-200 bg-green-50/70 dark:border-green-500/20 dark:bg-green-500/10";
  }

  if (status === "occupied") {
    return "border-rose-200 bg-rose-50/70 dark:border-rose-500/20 dark:bg-rose-500/10";
  }

  return "border-blue-200 bg-blue-50/70 dark:border-blue-500/20 dark:bg-blue-500/10";
}

export default function GarcomPage() {
  const supabase = useMemo(() => createClient(), []);

  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [search, setSearch] = useState("");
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

  const getTables = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("tables")
        .select("id, company_id, number, status, active")
        .eq("company_id", currentCompanyId)
        .eq("active", true)
        .order("number", { ascending: true });

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as RestaurantTable[];
    },
    [supabase]
  );

  const loadPageData = useCallback(async () => {
    setLoading(true);

    const currentCompanyId = await getCompanyId();

    if (!currentCompanyId) {
      toast.error("Empresa não encontrada.");
      setLoading(false);
      return;
    }

    const tablesData = await getTables(currentCompanyId);

    setTables(tablesData);
    setLoading(false);
  }, [getCompanyId, getTables]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadPageData();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadPageData]);

  const filteredTables = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    if (!normalizedSearch) return tables;

    return tables.filter((table) => {
      return (
        table.number.toLowerCase().includes(normalizedSearch) ||
        getStatusLabel(table.status).toLowerCase().includes(normalizedSearch)
      );
    });
  }, [tables, search]);

  const stats = useMemo(() => {
    const available = tables.filter(
      (table) => table.status === "available"
    ).length;

    const occupied = tables.filter(
      (table) => table.status === "occupied"
    ).length;

    const payment = tables.filter((table) => table.status === "payment").length;

    return {
      available,
      occupied,
      payment,
      total: tables.length,
    };
  }, [tables]);

  return (
    <div>
      <PageHeader
        title="Garçom"
        description="Tela rápida para atendimento no salão pelo celular ou tablet."
      />

      <div className="mb-6 rounded-3xl border border-rose-200 bg-rose-50 p-5 dark:border-rose-500/20 dark:bg-rose-500/10">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white ring-1 ring-rose-200 dark:bg-neutral-950 dark:ring-rose-500/20">
            <Smartphone className="h-5 w-5 text-rose-600 dark:text-rose-400" />
          </div>

          <div>
            <p className="font-semibold text-rose-700 dark:text-rose-400">
              Atendimento mobile
            </p>

            <p className="mt-1 text-sm leading-6 text-rose-700/80 dark:text-rose-300">
              Escolha uma mesa para abrir comanda, adicionar itens, acompanhar
              o preparo e fechar a conta.
            </p>
          </div>
        </div>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Total de mesas
          </p>

          <p className="mt-2 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
            {loading ? "..." : stats.total}
          </p>
        </div>

        <div className="rounded-2xl border border-green-200 bg-green-50 p-4 dark:border-green-500/20 dark:bg-green-500/10">
          <p className="text-sm text-green-700 dark:text-green-400">Livres</p>

          <p className="mt-2 text-2xl font-bold text-green-700 dark:text-green-400">
            {loading ? "..." : stats.available}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/20 dark:bg-rose-500/10">
          <p className="text-sm text-rose-700 dark:text-rose-400">Ocupadas</p>

          <p className="mt-2 text-2xl font-bold text-rose-700 dark:text-rose-400">
            {loading ? "..." : stats.occupied}
          </p>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-500/20 dark:bg-blue-500/10">
          <p className="text-sm text-blue-700 dark:text-blue-400">
            Pagamento
          </p>

          <p className="mt-2 text-2xl font-bold text-blue-700 dark:text-blue-400">
            {loading ? "..." : stats.payment}
          </p>
        </div>
      </div>

      <ContentCard
        title="Mesas do salão"
        description="Toque na mesa para abrir ou gerenciar a comanda."
      >
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-neutral-300 bg-white px-3 py-2 dark:border-neutral-700 dark:bg-neutral-950">
          <Search className="h-4 w-4 text-neutral-400" />

          <input
            type="text"
            placeholder="Buscar mesa ou status..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50 dark:placeholder:text-neutral-500"
          />
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
            Carregando mesas...
          </div>
        ) : tables.length === 0 ? (
          <EmptyState
            icon={Table2}
            title="Nenhuma mesa cadastrada"
            description="Cadastre mesas no módulo Mesas e Comandas para usar a tela do garçom."
          />
        ) : filteredTables.length === 0 ? (
          <EmptyState
            icon={Search}
            title="Nenhuma mesa encontrada"
            description="Tente buscar por outro número ou status."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredTables.map((table) => {
              const Icon = TABLE_STATUS_ICONS[table.status];

              return (
                <Link
                  key={table.id}
                  href={`/garcom/${table.id}`}
                  className={`group rounded-3xl border p-5 transition hover:-translate-y-0.5 ${getCardClass(
                    table.status
                  )}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                        Mesa
                      </p>

                      <h3 className="mt-2 text-4xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                        {table.number}
                      </h3>
                    </div>

                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white ring-1 ring-black/5 dark:bg-neutral-950 dark:ring-white/10">
                      <Icon className="h-5 w-5 text-neutral-700 dark:text-neutral-300" />
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${getStatusClass(
                        table.status
                      )}`}
                    >
                      {getStatusLabel(table.status)}
                    </span>

                    <span className="text-sm font-semibold text-neutral-700 transition group-hover:text-rose-700 dark:text-neutral-300 dark:group-hover:text-rose-400">
                      {getStatusDescription(table.status)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </ContentCard>
    </div>
  );
}