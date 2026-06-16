"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Plus, Table2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/layout/page-header";
import { ContentCard } from "@/components/layout/content-card";
import { EmptyState } from "@/components/layout/empty-state";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Table = {
  id: string;
  number: string;
  status: "available" | "occupied" | "payment";
  active: boolean;
};

export default function MesasPage() {
  const supabase = useMemo(() => createClient(), []);

  const [companyId, setCompanyId] = useState<string | null>(null);
  const [tables, setTables] = useState<Table[]>([]);
  const [tableNumber, setTableNumber] = useState("");
  const [tableToDelete, setTableToDelete] = useState<Table | null>(null);

  const getTables = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("tables")
        .select("id, number, status, active")
        .eq("company_id", currentCompanyId)
        .eq("active", true)
        .order("number", { ascending: true });

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as Table[];
    },
    [supabase]
  );

  const loadPageData = useCallback(async () => {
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

    if (!currentCompanyId) return;

    const tablesData = await getTables(currentCompanyId);

    setCompanyId(currentCompanyId);
    setTables(tablesData);
  }, [getTables, supabase]);

  async function handleCreateTable(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    const normalizedTableNumber = tableNumber.trim();

    if (!normalizedTableNumber) {
      toast.error("Informe o número ou nome da mesa.");
      return;
    }

    const { error } = await supabase.from("tables").insert({
      company_id: companyId,
      number: normalizedTableNumber,
      status: "available",
      active: true,
    });

    if (error) {
      toast.error(error.message);
      return;
    }

    const tablesData = await getTables(companyId);

    setTableNumber("");
    setTables(tablesData);

    toast.success("Mesa cadastrada com sucesso!");
  }

  function openDeleteTableModal(table: Table) {
    if (table.status === "occupied") {
      toast.warning("Não é possível remover uma mesa ocupada.");
      return;
    }

    if (table.status === "payment") {
      toast.warning("Não é possível remover uma mesa aguardando pagamento.");
      return;
    }

    setTableToDelete(table);
  }

  async function handleDeleteTable() {
    if (!companyId || !tableToDelete) return;

    if (tableToDelete.status !== "available") {
      toast.warning("Só é possível remover mesas livres.");
      setTableToDelete(null);
      return;
    }

    const { error } = await supabase
      .from("tables")
      .update({ active: false })
      .eq("id", tableToDelete.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    const tablesData = await getTables(companyId);

    setTableToDelete(null);
    setTables(tablesData);

    toast.success("Mesa removida com sucesso!");
  }

  function getStatusLabel(status: Table["status"]) {
    if (status === "available") return "Livre";
    if (status === "occupied") return "Ocupada";

    return "Aguardando pagamento";
  }

  function getStatusClass(status: Table["status"]) {
    if (status === "available") {
      return "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400";
    }

    if (status === "occupied") {
      return "bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400";
    }

    return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400";
  }

  function getActionLabel(status: Table["status"]) {
    if (status === "available") return "Gerenciar mesa";
    if (status === "occupied") return "Ver comanda";

    return "Ver pagamento";
  }

  useEffect(() => {
    let active = true;

    const timeoutId = window.setTimeout(() => {
      async function run() {
        if (!active) return;

        await loadPageData();
      }

      void run();
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [loadPageData]);

  return (
    <div>
      <PageHeader
        title="Mesas e Comandas"
        description="Cadastre mesas, acompanhe comandas abertas e gerencie o atendimento do salão."
      />

      <ContentCard
        title="Nova mesa"
        description="Cadastre mesas, balcões ou pontos de atendimento."
      >
        <form
          onSubmit={handleCreateTable}
          className="flex flex-col gap-4 md:flex-row"
        >
          <input
            type="text"
            placeholder="Número ou nome da mesa. Ex: 01, 02, Balcão"
            value={tableNumber}
            onChange={(e) => setTableNumber(e.target.value)}
            className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
            required
          />

          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 md:w-auto"
          >
            <Plus className="h-4 w-4" />
            Cadastrar mesa
          </button>
        </form>
      </ContentCard>

      <div className="mt-6">
        {tables.length === 0 ? (
          <EmptyState
            icon={Table2}
            title="Nenhuma mesa cadastrada"
            description="Cadastre suas primeiras mesas para começar a abrir comandas."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {tables.map((table) => (
              <div
                key={table.id}
                className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                      Mesa
                    </p>

                    <h3 className="mt-2 text-3xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                      {table.number}
                    </h3>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${getStatusClass(
                      table.status
                    )}`}
                  >
                    {getStatusLabel(table.status)}
                  </span>
                </div>

                <div className="mt-6 grid grid-cols-[1fr_auto] gap-2">
                  <Link
                    href={`/mesas/${table.id}`}
                    className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  >
                    {getActionLabel(table.status)}
                  </Link>

                  <button
                    type="button"
                    onClick={() => openDeleteTableModal(table)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                    title="Remover mesa"
                    aria-label={`Remover mesa ${table.number}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog
        open={!!tableToDelete}
        onOpenChange={(open) => {
          if (!open) setTableToDelete(null);
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Remover mesa</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Tem certeza que deseja remover esta mesa? Ela não aparecerá mais
              no painel, mas os históricos de comandas continuam preservados.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              Mesa
            </p>

            <p className="mt-1 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
              {tableToDelete?.number}
            </p>

            <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
              Status atual:{" "}
              <span className="font-medium text-neutral-950 dark:text-neutral-50">
                {tableToDelete ? getStatusLabel(tableToDelete.status) : "-"}
              </span>
            </p>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setTableToDelete(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            <button
              type="button"
              onClick={handleDeleteTable}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Remover mesa
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}