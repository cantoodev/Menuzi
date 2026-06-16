"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  ArrowDownCircle,
  ArrowUpCircle,
  Boxes,
  ChefHat,
  Filter,
  History,
  PackagePlus,
  Pencil,
  Search,
  Trash2,
  type LucideIcon,
} from "lucide-react";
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

type StockItem = {
  id: string;
  company_id: string;
  name: string;
  unit: string;
  current_quantity: number;
  minimum_quantity: number;
  cost_price: number | null;
  active: boolean;
  created_at: string;
};

type StockMovement = {
  id: string;
  type: "entry" | "exit" | "adjustment";
  quantity: number;
  description: string | null;
  created_at: string;
  stock_items:
    | {
        name: string;
        unit: string;
      }
    | {
        name: string;
        unit: string;
      }[]
    | null;
};

type MovementType = "entry" | "exit" | "adjustment";

type StockFilter = "all" | "ok" | "low";

const MOVEMENT_ICONS: Record<MovementType, LucideIcon> = {
  entry: ArrowUpCircle,
  exit: ArrowDownCircle,
  adjustment: History,
};

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatNumber(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR");
}

function getStockItemTotalValue(item: StockItem) {
  return Number(item.current_quantity || 0) * Number(item.cost_price || 0);
}

function isLowStock(item: StockItem) {
  return (
    Number(item.current_quantity) <= Number(item.minimum_quantity) &&
    Number(item.minimum_quantity) > 0
  );
}

function getMovementTypeLabel(type: MovementType) {
  if (type === "entry") return "Entrada";
  if (type === "exit") return "Saída";

  return "Ajuste";
}

function getMovementClass(type: MovementType) {
  if (type === "entry") {
    return "text-green-600 dark:text-green-400";
  }

  if (type === "exit") {
    return "text-red-600 dark:text-red-400";
  }

  return "text-blue-600 dark:text-blue-400";
}

function getMovementItem(movement: StockMovement) {
  if (!movement.stock_items) return null;

  if (Array.isArray(movement.stock_items)) {
    return movement.stock_items[0] || null;
  }

  return movement.stock_items;
}

export default function EstoquePage() {
  const supabase = useMemo(() => createClient(), []);

  const [companyId, setCompanyId] = useState<string | null>(null);
  const [items, setItems] = useState<StockItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);

  const [itemName, setItemName] = useState("");
  const [itemUnit, setItemUnit] = useState("un");
  const [itemInitialQuantity, setItemInitialQuantity] = useState("");
  const [itemMinimumQuantity, setItemMinimumQuantity] = useState("");
  const [itemCostPrice, setItemCostPrice] = useState("");

  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<StockItem | null>(null);
  const [movementType, setMovementType] = useState<MovementType>("entry");
  const [movementQuantity, setMovementQuantity] = useState("");
  const [movementDescription, setMovementDescription] = useState("");

  const [itemToDelete, setItemToDelete] = useState<StockItem | null>(null);

  const [itemToEdit, setItemToEdit] = useState<StockItem | null>(null);
  const [editItemName, setEditItemName] = useState("");
  const [editItemUnit, setEditItemUnit] = useState("un");
  const [editItemMinimumQuantity, setEditItemMinimumQuantity] = useState("");
  const [editItemCostPrice, setEditItemCostPrice] = useState("");

  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");

  const getStockItems = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("stock_items")
        .select("*")
        .eq("company_id", currentCompanyId)
        .eq("active", true)
        .order("created_at", { ascending: false });

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as StockItem[];
    },
    [supabase]
  );

  const getStockMovements = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("stock_movements")
        .select(
          `
          id,
          type,
          quantity,
          description,
          created_at,
          stock_items:stock_item_id (
            name,
            unit
          )
        `
        )
        .eq("company_id", currentCompanyId)
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as unknown as StockMovement[];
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

    if (!currentCompanyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    const [stockItemsData, stockMovementsData] = await Promise.all([
      getStockItems(currentCompanyId),
      getStockMovements(currentCompanyId),
    ]);

    setCompanyId(currentCompanyId);
    setItems(stockItemsData);
    setMovements(stockMovementsData);
  }, [getStockItems, getStockMovements, supabase]);

  async function refreshStockData(currentCompanyId: string) {
    const [stockItemsData, stockMovementsData] = await Promise.all([
      getStockItems(currentCompanyId),
      getStockMovements(currentCompanyId),
    ]);

    setItems(stockItemsData);
    setMovements(stockMovementsData);
  }

  async function handleCreateItem(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    const initialQuantity = Number(itemInitialQuantity.replace(",", ".") || 0);
    const minimumQuantity = Number(itemMinimumQuantity.replace(",", ".") || 0);
    const costPrice = Number(itemCostPrice.replace(",", ".") || 0);

    if (!itemName.trim()) {
      toast.warning("Informe o nome do insumo.");
      return;
    }

    if (Number.isNaN(initialQuantity) || initialQuantity < 0) {
      toast.warning("Informe uma quantidade inicial válida.");
      return;
    }

    if (Number.isNaN(minimumQuantity) || minimumQuantity < 0) {
      toast.warning("Informe um estoque mínimo válido.");
      return;
    }

    if (Number.isNaN(costPrice) || costPrice < 0) {
      toast.warning("Informe um custo unitário válido.");
      return;
    }

    const { data: newItem, error } = await supabase
      .from("stock_items")
      .insert({
        company_id: companyId,
        name: itemName.trim(),
        unit: itemUnit,
        current_quantity: initialQuantity,
        minimum_quantity: minimumQuantity,
        cost_price: costPrice,
        active: true,
      })
      .select("id")
      .single();

    if (error) {
      toast.error(error.message);
      return;
    }

    if (initialQuantity > 0 && newItem?.id) {
      const { error: movementError } = await supabase
        .from("stock_movements")
        .insert({
          company_id: companyId,
          stock_item_id: newItem.id,
          type: "entry",
          quantity: initialQuantity,
          description: "Estoque inicial",
        });

      if (movementError) {
        toast.error(movementError.message);
        return;
      }
    }

    setItemName("");
    setItemUnit("un");
    setItemInitialQuantity("");
    setItemMinimumQuantity("");
    setItemCostPrice("");

    await refreshStockData(companyId);

    toast.success("Insumo cadastrado com sucesso!");
  }

  function openMovementModal(item: StockItem, type: MovementType) {
    setSelectedItem(item);
    setMovementType(type);
    setMovementQuantity("");
    setMovementDescription("");
    setMovementModalOpen(true);
  }

  async function handleSaveMovement() {
    if (!companyId || !selectedItem) return;

    const quantity = Number(movementQuantity.replace(",", "."));

    if (Number.isNaN(quantity) || quantity <= 0) {
      toast.warning("Informe uma quantidade válida.");
      return;
    }

    let newQuantity = Number(selectedItem.current_quantity);

    if (movementType === "entry") {
      newQuantity += quantity;
    }

    if (movementType === "exit") {
      if (quantity > Number(selectedItem.current_quantity)) {
        toast.warning("A saída não pode ser maior que o estoque atual.");
        return;
      }

      newQuantity -= quantity;
    }

    if (movementType === "adjustment") {
      newQuantity = quantity;
    }

    const { error: updateError } = await supabase
      .from("stock_items")
      .update({
        current_quantity: newQuantity,
      })
      .eq("id", selectedItem.id);

    if (updateError) {
      toast.error(updateError.message);
      return;
    }

    const movementQuantityValue =
      movementType === "adjustment" ? newQuantity : quantity;

    const { error: movementError } = await supabase
      .from("stock_movements")
      .insert({
        company_id: companyId,
        stock_item_id: selectedItem.id,
        type: movementType,
        quantity: movementQuantityValue,
        description: movementDescription || null,
      });

    if (movementError) {
      toast.error(movementError.message);
      return;
    }

    setMovementModalOpen(false);
    setSelectedItem(null);
    setMovementQuantity("");
    setMovementDescription("");

    await refreshStockData(companyId);

    toast.success("Movimentação registrada com sucesso!");
  }

  function openEditItemModal(item: StockItem) {
    setItemToEdit(item);
    setEditItemName(item.name);
    setEditItemUnit(item.unit);
    setEditItemMinimumQuantity(
      String(item.minimum_quantity || "").replace(".", ",")
    );
    setEditItemCostPrice(String(item.cost_price || "").replace(".", ","));
  }

  async function handleUpdateItem() {
    if (!companyId || !itemToEdit) return;

    const minimumQuantity = Number(
      editItemMinimumQuantity.replace(",", ".") || 0
    );
    const costPrice = Number(editItemCostPrice.replace(",", ".") || 0);

    if (!editItemName.trim()) {
      toast.warning("Informe o nome do insumo.");
      return;
    }

    if (Number.isNaN(minimumQuantity) || minimumQuantity < 0) {
      toast.warning("Informe um estoque mínimo válido.");
      return;
    }

    if (Number.isNaN(costPrice) || costPrice < 0) {
      toast.warning("Informe um custo unitário válido.");
      return;
    }

    const { error } = await supabase
      .from("stock_items")
      .update({
        name: editItemName.trim(),
        unit: editItemUnit,
        minimum_quantity: minimumQuantity,
        cost_price: costPrice,
      })
      .eq("id", itemToEdit.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    setItemToEdit(null);
    setEditItemName("");
    setEditItemUnit("un");
    setEditItemMinimumQuantity("");
    setEditItemCostPrice("");

    await refreshStockData(companyId);

    toast.success("Insumo atualizado com sucesso!");
  }

  async function handleDeleteItem() {
    if (!companyId || !itemToDelete) return;

    const { error } = await supabase
      .from("stock_items")
      .update({ active: false })
      .eq("id", itemToDelete.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    const stockItemsData = await getStockItems(companyId);

    setItemToDelete(null);
    setItems(stockItemsData);

    toast.success("Insumo removido do estoque!");
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadPageData();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadPageData]);

  const lowStockItems = useMemo(() => {
    return items.filter((item) => isLowStock(item));
  }, [items]);

  const filteredItems = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return items.filter((item) => {
      const matchesSearch =
        !normalizedSearch ||
        item.name.toLowerCase().includes(normalizedSearch) ||
        item.unit.toLowerCase().includes(normalizedSearch);

      const itemIsLowStock = isLowStock(item);

      const matchesFilter =
        stockFilter === "all" ||
        (stockFilter === "ok" && !itemIsLowStock) ||
        (stockFilter === "low" && itemIsLowStock);

      return matchesSearch && matchesFilter;
    });
  }, [items, search, stockFilter]);

  const totalItems = items.length;

  const totalStockValue = useMemo(() => {
    return items.reduce((acc, item) => {
      return acc + getStockItemTotalValue(item);
    }, 0);
  }, [items]);

  const stats = [
    {
      title: "Insumos ativos",
      value: String(totalItems),
      icon: Boxes,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      title: "Estoque baixo",
      value: String(lowStockItems.length),
      icon: AlertTriangle,
      color: "text-red-600 dark:text-red-400",
      bg: "bg-red-50 dark:bg-red-500/10",
    },
    {
      title: "Movimentações recentes",
      value: String(movements.length),
      icon: History,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-500/10",
    },
    {
      title: "Valor em estoque",
      value: formatMoney(totalStockValue),
      icon: Archive,
      color: "text-green-600 dark:text-green-400",
      bg: "bg-green-50 dark:bg-green-500/10",
    },
  ];

  const filterOptions: {
    label: string;
    value: StockFilter;
  }[] = [
    { label: "Todos", value: "all" },
    { label: "Estoque OK", value: "ok" },
    { label: "Estoque baixo", value: "low" },
  ];

  return (
    <div>
      <PageHeader
        title="Estoque"
        description="Cadastre insumos, controle entradas, saídas, custos e acompanhe alertas de estoque baixo."
      />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
            Controle de insumos
          </p>

          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Gerencie estoque manual, custos e fichas técnicas dos produtos.
          </p>
        </div>

        <Link
          href="/estoque/ficha-tecnica"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
        >
          <ChefHat className="h-4 w-4" />
          Ficha técnica
        </Link>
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
                    {stat.value}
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

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <ContentCard
            title="Novo insumo"
            description="Cadastre ingredientes, embalagens, bebidas ou qualquer item controlado no estoque."
          >
            <form onSubmit={handleCreateItem} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-[1fr_140px]">
                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Nome do insumo
                  </label>

                  <input
                    type="text"
                    placeholder="Ex: Queijo mussarela"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    required
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Unidade
                  </label>

                  <select
                    value={itemUnit}
                    onChange={(e) => setItemUnit(e.target.value)}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                  >
                    <option value="un">Unidade</option>
                    <option value="kg">Kg</option>
                    <option value="g">Gramas</option>
                    <option value="l">Litros</option>
                    <option value="ml">Ml</option>
                    <option value="cx">Caixa</option>
                    <option value="pct">Pacote</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Quantidade inicial
                  </label>

                  <input
                    type="text"
                    placeholder="Ex: 10"
                    value={itemInitialQuantity}
                    onChange={(e) => setItemInitialQuantity(e.target.value)}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Estoque mínimo
                  </label>

                  <input
                    type="text"
                    placeholder="Ex: 2"
                    value={itemMinimumQuantity}
                    onChange={(e) => setItemMinimumQuantity(e.target.value)}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Custo unitário
                  </label>

                  <input
                    type="text"
                    placeholder="Ex: 12,50"
                    value={itemCostPrice}
                    onChange={(e) => setItemCostPrice(e.target.value)}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  />

                  <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    Custo por unidade de medida.
                  </p>
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                <PackagePlus className="h-4 w-4" />
                Cadastrar insumo
              </button>
            </form>
          </ContentCard>

          <ContentCard
            title="Insumos cadastrados"
            description="Controle o saldo atual, estoque mínimo, custo e movimentações de cada item."
          >
            {items.length > 0 && (
              <div className="mb-5 space-y-4">
                <div className="flex items-center gap-3 rounded-xl border border-neutral-300 bg-white px-3 py-2 dark:border-neutral-700 dark:bg-neutral-950">
                  <Search className="h-4 w-4 text-neutral-400" />

                  <input
                    type="text"
                    placeholder="Buscar por nome ou unidade..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {filterOptions.map((filter) => (
                      <button
                        key={filter.value}
                        type="button"
                        onClick={() => setStockFilter(filter.value)}
                        className={`inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium transition ${
                          stockFilter === filter.value
                            ? "bg-orange-500 text-white"
                            : "border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-50"
                        }`}
                      >
                        <Filter className="h-3.5 w-3.5" />
                        {filter.label}
                      </button>
                    ))}
                  </div>

                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    {filteredItems.length} de {items.length} insumo(s)
                  </p>
                </div>
              </div>
            )}

            {items.length === 0 ? (
              <EmptyState
                icon={Boxes}
                title="Nenhum insumo cadastrado"
                description="Cadastre seu primeiro item de estoque para começar o controle."
              />
            ) : filteredItems.length === 0 ? (
              <EmptyState
                icon={Search}
                title="Nenhum insumo encontrado"
                description="Tente mudar a busca ou o filtro selecionado."
              />
            ) : (
              <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <div className="hidden grid-cols-[1.3fr_100px_100px_120px_120px_190px] gap-4 border-b border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 md:grid">
                  <span>Insumo</span>
                  <span>Atual</span>
                  <span>Mínimo</span>
                  <span>Custo</span>
                  <span className="text-right">Valor</span>
                  <span className="text-right">Ações</span>
                </div>

                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {filteredItems.map((item) => {
                    const itemIsLowStock = isLowStock(item);

                    return (
                      <div
                        key={item.id}
                        className="grid gap-4 p-4 md:grid-cols-[1.3fr_100px_100px_120px_120px_190px] md:items-center"
                      >
                        <div>
                          <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">
                            {item.name}
                          </h3>

                          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                            Unidade: {item.unit}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                            Atual
                          </p>

                          <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                            {formatNumber(item.current_quantity)} {item.unit}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                            Mínimo
                          </p>

                          <p className="text-sm text-neutral-600 dark:text-neutral-300">
                            {formatNumber(item.minimum_quantity)} {item.unit}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                            Custo
                          </p>

                          <p className="text-sm font-semibold text-neutral-600 dark:text-neutral-300">
                            {formatMoney(item.cost_price)}
                          </p>
                        </div>

                        <div className="md:text-right">
                          <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                            Valor em estoque
                          </p>

                          <p className="text-sm font-semibold text-green-600 dark:text-green-400">
                            {formatMoney(getStockItemTotalValue(item))}
                          </p>
                        </div>

                        <div className="flex gap-2 md:justify-end">
                          <button
                            type="button"
                            onClick={() => openMovementModal(item, "entry")}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-green-600 transition hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-500/10"
                            title="Entrada"
                          >
                            <ArrowUpCircle className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openMovementModal(item, "exit")}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                            title="Saída"
                          >
                            <ArrowDownCircle className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openMovementModal(item, "adjustment")}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-blue-600 transition hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/10"
                            title="Ajuste"
                          >
                            <History className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditItemModal(item)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-orange-600 transition hover:bg-orange-50 dark:text-orange-400 dark:hover:bg-orange-500/10"
                            title="Editar"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setItemToDelete(item)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                            title="Remover"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="md:col-span-6">
                          {itemIsLowStock ? (
                            <span className="inline-flex rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700 dark:bg-red-500/10 dark:text-red-400">
                              Estoque baixo
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700 dark:bg-green-500/10 dark:text-green-400">
                              Estoque OK
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </ContentCard>
        </div>

        <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <ContentCard
            title="Estoque baixo"
            description="Itens que atingiram ou estão abaixo do estoque mínimo."
          >
            {lowStockItems.length === 0 ? (
              <EmptyState
                icon={AlertTriangle}
                title="Nenhum alerta"
                description="Todos os itens estão acima do estoque mínimo."
              />
            ) : (
              <div className="space-y-3">
                {lowStockItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-500/20 dark:bg-red-500/10"
                  >
                    <p className="font-semibold text-red-700 dark:text-red-400">
                      {item.name}
                    </p>

                    <p className="mt-1 text-sm text-red-600 dark:text-red-300">
                      Atual: {formatNumber(item.current_quantity)} {item.unit} •
                      Mínimo: {formatNumber(item.minimum_quantity)} {item.unit}
                    </p>

                    <p className="mt-1 text-sm text-red-600 dark:text-red-300">
                      Valor em estoque:{" "}
                      <strong>
                        {formatMoney(getStockItemTotalValue(item))}
                      </strong>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </ContentCard>

          <ContentCard
            title="Histórico recente"
            description="Últimas movimentações feitas no estoque."
          >
            {movements.length === 0 ? (
              <EmptyState
                icon={History}
                title="Nenhuma movimentação"
                description="As entradas, saídas e ajustes aparecerão aqui."
              />
            ) : (
              <div className="space-y-3">
                {movements.map((movement) => {
                  const MovementIcon = MOVEMENT_ICONS[movement.type];
                  const movementItem = getMovementItem(movement);

                  return (
                    <div
                      key={movement.id}
                      className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                          <MovementIcon
                            className={`h-4 w-4 ${getMovementClass(
                              movement.type
                            )}`}
                          />
                        </div>

                        <div>
                          <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                            {getMovementTypeLabel(movement.type)}
                          </p>

                          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                            {movementItem?.name || "Insumo não encontrado"} •{" "}
                            {formatNumber(movement.quantity)}{" "}
                            {movementItem?.unit || ""}
                          </p>

                          {movement.description && (
                            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-500">
                              {movement.description}
                            </p>
                          )}

                          <p className="mt-2 text-xs text-neutral-400">
                            {new Date(movement.created_at).toLocaleDateString(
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
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ContentCard>
        </div>
      </div>

      <Dialog open={movementModalOpen} onOpenChange={setMovementModalOpen}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>
              {getMovementTypeLabel(movementType)} de estoque
            </DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Registre uma movimentação para o item selecionado.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              Insumo
            </p>

            <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
              {selectedItem?.name}
            </p>

            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              Estoque atual: {formatNumber(selectedItem?.current_quantity)}{" "}
              {selectedItem?.unit}
            </p>

            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              Custo unitário: {formatMoney(selectedItem?.cost_price)}
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
              {movementType === "adjustment"
                ? "Nova quantidade"
                : "Quantidade"}
            </label>

            <input
              type="text"
              placeholder="Ex: 5"
              value={movementQuantity}
              onChange={(e) => setMovementQuantity(e.target.value)}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Observação
            </label>

            <input
              type="text"
              placeholder="Ex: Compra semanal, perda, correção de saldo..."
              value={movementDescription}
              onChange={(e) => setMovementDescription(e.target.value)}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
            />
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setMovementModalOpen(false)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleSaveMovement}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              Salvar movimentação
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!itemToEdit}
        onOpenChange={(open) => {
          if (!open) setItemToEdit(null);
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Editar insumo</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Altere os dados principais do insumo. A quantidade atual continua
              sendo controlada por entradas, saídas e ajustes.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Estoque atual
              </p>

              <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
                {formatNumber(itemToEdit?.current_quantity)} {itemToEdit?.unit}
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Nome do insumo
              </label>

              <input
                type="text"
                placeholder="Ex: Queijo mussarela"
                value={editItemName}
                onChange={(e) => setEditItemName(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Unidade
              </label>

              <select
                value={editItemUnit}
                onChange={(e) => setEditItemUnit(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
              >
                <option value="un">Unidade</option>
                <option value="kg">Kg</option>
                <option value="g">Gramas</option>
                <option value="l">Litros</option>
                <option value="ml">Ml</option>
                <option value="cx">Caixa</option>
                <option value="pct">Pacote</option>
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Estoque mínimo
                </label>

                <input
                  type="text"
                  placeholder="Ex: 2"
                  value={editItemMinimumQuantity}
                  onChange={(e) => setEditItemMinimumQuantity(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Custo unitário
                </label>

                <input
                  type="text"
                  placeholder="Ex: 12,50"
                  value={editItemCostPrice}
                  onChange={(e) => setEditItemCostPrice(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setItemToEdit(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleUpdateItem}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              Salvar alterações
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!itemToDelete}
        onOpenChange={(open) => {
          if (!open) setItemToDelete(null);
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Remover insumo</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Tem certeza que deseja remover este item do estoque? O histórico
              de movimentações continuará preservado.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="font-semibold text-neutral-950 dark:text-neutral-50">
              {itemToDelete?.name}
            </p>

            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              Estoque atual: {formatNumber(itemToDelete?.current_quantity)}{" "}
              {itemToDelete?.unit}
            </p>

            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              Valor em estoque:{" "}
              {formatMoney(
                itemToDelete
                  ? Number(itemToDelete.current_quantity || 0) *
                      Number(itemToDelete.cost_price || 0)
                  : 0
              )}
            </p>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setItemToDelete(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            <button
              type="button"
              onClick={handleDeleteItem}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Remover insumo
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}