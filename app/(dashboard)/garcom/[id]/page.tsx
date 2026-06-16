"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ChefHat,
  ClipboardList,
  ExternalLink,
  Minus,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { ContentCard } from "@/components/layout/content-card";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type TableStatus = "available" | "occupied" | "payment";

type TableData = {
  id: string;
  company_id: string;
  number: string;
  status: TableStatus;
};

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  active: boolean;
  categories:
    | {
        name: string;
      }
    | {
        name: string;
      }[]
    | null;
};

type OrderItem = {
  id: string;
  quantity: number;
  price: number;
  unit_price: number | null;
  total: number | null;
  notes: string | null;
  canceled: boolean;
  cancel_reason: string | null;
  canceled_at: string | null;
  product_name: string | null;
  kitchen_status: "pending" | "preparing" | "ready" | "delivered" | "canceled";
  send_to_kitchen: boolean;
  products:
    | {
        name: string;
        description: string | null;
      }
    | {
        name: string;
        description: string | null;
      }[]
    | null;
};

function getCategoryName(product: Product) {
  if (!product.categories) return "Sem categoria";

  if (Array.isArray(product.categories)) {
    return product.categories[0]?.name || "Sem categoria";
  }

  return product.categories.name || "Sem categoria";
}

function getProductName(item: OrderItem) {
  if (item.product_name) return item.product_name;

  if (!item.products) return "Produto não encontrado";

  if (Array.isArray(item.products)) {
    return item.products[0]?.name || "Produto não encontrado";
  }

  return item.products.name || "Produto não encontrado";
}

function getItemPrice(item: OrderItem) {
  return Number(item.unit_price ?? item.price ?? 0);
}

function getItemTotal(item: OrderItem) {
  return getItemPrice(item) * Number(item.quantity);
}

function getKitchenStatusLabel(status: OrderItem["kitchen_status"]) {
  if (status === "pending") return "Enviado";
  if (status === "preparing") return "Em preparo";
  if (status === "ready") return "Pronto";
  if (status === "delivered") return "Entregue";
  if (status === "canceled") return "Cancelado";

  return "Cozinha";
}

function getKitchenStatusClass(status: OrderItem["kitchen_status"]) {
  if (status === "pending") {
    return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400";
  }

  if (status === "preparing") {
    return "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400";
  }

  if (status === "ready") {
    return "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "delivered") {
    return "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300";
  }

  return "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400";
}

function getTableStatusLabel(status: TableStatus | undefined) {
  if (status === "available") return "Livre";
  if (status === "occupied") return "Ocupada";
  if (status === "payment") return "Pagamento";

  return "Mesa";
}

function getTableStatusClass(status: TableStatus | undefined) {
  if (status === "available") {
    return "border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "occupied") {
    return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400";
  }

  if (status === "payment") {
    return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400";
  }

  return "border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300";
}

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export default function GarcomMesaPage() {
  const supabase = useMemo(() => createClient(), []);
  const params = useParams<{ id: string }>();
  const tableId = params.id;

  const [tableData, setTableData] = useState<TableData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [items, setItems] = useState<OrderItem[]>([]);

  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderNumber, setOrderNumber] = useState<number | null>(null);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [itemNotes, setItemNotes] = useState("");

  const [showCanceledItems, setShowCanceledItems] = useState(false);
  const [cancelingItem, setCancelingItem] = useState<OrderItem | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [addingItem, setAddingItem] = useState(false);

  const getTableData = useCallback(async () => {
    const { data, error } = await supabase
      .from("tables")
      .select("id, company_id, number, status")
      .eq("id", tableId)
      .limit(1);

    if (error) {
      toast.error(error.message);
      return null;
    }

    const currentTable = data?.[0] as TableData | undefined;

    if (!currentTable) {
      toast.error("Mesa não encontrada.");
      return null;
    }

    setTableData(currentTable);

    return currentTable;
  }, [supabase, tableId]);

  const getNextOrderNumber = useCallback(
    async (companyId: string) => {
      const { data, error } = await supabase
        .from("orders")
        .select("order_number")
        .eq("company_id", companyId)
        .order("order_number", { ascending: false })
        .limit(1);

      if (error) {
        toast.error(error.message);
        return 1;
      }

      const lastOrderNumber = data?.[0]?.order_number || 0;

      return lastOrderNumber + 1;
    },
    [supabase]
  );

  const getItems = useCallback(
    async (currentOrderId: string) => {
      const { data, error } = await supabase
        .from("order_items")
        .select(
          `
          id,
          quantity,
          price,
          unit_price,
          total,
          notes,
          canceled,
          cancel_reason,
          canceled_at,
          product_name,
          kitchen_status,
          send_to_kitchen,
          products:product_id (
            name,
            description
          )
        `
        )
        .eq("order_id", currentOrderId)
        .order("created_at", { ascending: true });

      if (error) {
        toast.error(error.message);
        return;
      }

      setItems((data || []) as unknown as OrderItem[]);
    },
    [supabase]
  );

  const getActiveOrder = useCallback(
    async (currentTable: TableData) => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, order_number")
        .eq("company_id", currentTable.company_id)
        .eq("table_id", tableId)
        .eq("origin", "table")
        .in("status", ["confirmed", "in_progress", "ready"])
        .neq("payment_status", "paid")
        .order("created_at", { ascending: false })
        .limit(1);

      if (error) {
        toast.error(error.message);
        return null;
      }

      const currentOrder = data?.[0] || null;

      if (!currentOrder) {
        setOrderId(null);
        setOrderNumber(null);
        setItems([]);
        return null;
      }

      setOrderId(currentOrder.id);
      setOrderNumber(currentOrder.order_number);

      await getItems(currentOrder.id);

      return currentOrder;
    },
    [getItems, supabase, tableId]
  );

  const getProducts = useCallback(
    async (companyId: string) => {
      const { data, error } = await supabase
        .from("products")
        .select(
          `
          id,
          name,
          description,
          price,
          active,
          categories (
            name
          )
        `
        )
        .eq("company_id", companyId)
        .eq("active", true)
        .order("name", { ascending: true });

      if (error) {
        toast.error(error.message);
        return;
      }

      setProducts((data || []) as unknown as Product[]);
    },
    [supabase]
  );

  const loadPage = useCallback(async () => {
    setLoading(true);

    const currentTable = await getTableData();

    if (!currentTable) {
      setLoading(false);
      return;
    }

    await Promise.all([
      getProducts(currentTable.company_id),
      getActiveOrder(currentTable),
    ]);

    setLoading(false);
  }, [getActiveOrder, getProducts, getTableData]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);

    const currentTable = await getTableData();

    if (currentTable) {
      await Promise.all([
        getProducts(currentTable.company_id),
        getActiveOrder(currentTable),
      ]);
    }

    setRefreshing(false);
    toast.success("Atendimento atualizado.");
  }, [getActiveOrder, getProducts, getTableData]);

  async function handleCreateOrder() {
    const currentTable = tableData || (await getTableData());

    if (!currentTable?.company_id) {
      toast.warning("Empresa da mesa não encontrada.");
      return;
    }

    setCreatingOrder(true);

    const currentOrderNumber = await getNextOrderNumber(currentTable.company_id);

    const { data: newOrder, error: createOrderError } = await supabase
      .from("orders")
      .insert({
        company_id: currentTable.company_id,
        customer_id: null,
        order_number: currentOrderNumber,
        origin: "table",
        status: "confirmed",
        kitchen_status: "pending",
        payment_status: "pending",
        order_type: "pickup",
        table_id: tableId,
        table_name: `Mesa ${currentTable.number}`,
        customer_name: null,
        customer_phone: null,
        subtotal: 0,
        delivery_fee: 0,
        discount: 0,
        total: 0,
        notes: null,
        updated_at: new Date().toISOString(),
      })
      .select("id, order_number")
      .single();

    if (createOrderError) {
      toast.error(createOrderError.message);
      setCreatingOrder(false);
      return;
    }

    const { error: tableError } = await supabase
      .from("tables")
      .update({ status: "occupied" })
      .eq("id", tableId);

    if (tableError) {
      toast.error(tableError.message);
      setCreatingOrder(false);
      return;
    }

    setOrderId(newOrder.id);
    setOrderNumber(newOrder.order_number);

    await getTableData();
    await getItems(newOrder.id);

    setCreatingOrder(false);

    toast.success(`Comanda aberta! Pedido #${currentOrderNumber}`);
  }

  async function updateOrderTotal(currentOrderId: string) {
    const { data, error } = await supabase
      .from("order_items")
      .select("quantity, price, unit_price, canceled")
      .eq("order_id", currentOrderId);

    if (error) {
      toast.error(error.message);
      return;
    }

    const newTotal = (data || []).reduce((acc, item) => {
      if (item.canceled) return acc;

      const itemPrice = Number(item.unit_price ?? item.price ?? 0);

      return acc + itemPrice * Number(item.quantity);
    }, 0);

    const { error: updateError } = await supabase
      .from("orders")
      .update({
        subtotal: newTotal,
        total: newTotal,
        updated_at: new Date().toISOString(),
      })
      .eq("id", currentOrderId);

    if (updateError) {
      toast.error(updateError.message);
    }
  }

  async function handleAddSelectedProduct() {
    if (!orderId) {
      toast.warning("Abra uma comanda antes de adicionar itens.");
      return;
    }

    if (!selectedProduct) {
      toast.warning("Selecione um produto.");
      return;
    }

    if (selectedQuantity <= 0) {
      toast.warning("Informe uma quantidade válida.");
      return;
    }

    const currentTable = tableData || (await getTableData());

    if (!currentTable?.company_id) {
      toast.error("Empresa da mesa não encontrada.");
      return;
    }

    setAddingItem(true);

    const itemTotal = Number(selectedProduct.price) * Number(selectedQuantity);

    const { error } = await supabase.from("order_items").insert({
      order_id: orderId,
      company_id: currentTable.company_id,
      product_id: selectedProduct.id,
      price: selectedProduct.price,
      product_name: selectedProduct.name,
      quantity: selectedQuantity,
      unit_price: selectedProduct.price,
      total: itemTotal,
      notes: itemNotes || null,
      send_to_kitchen: true,
      kitchen_status: "pending",
      canceled: false,
    });

    if (error) {
      toast.error(error.message);
      setAddingItem(false);
      return;
    }

    const { error: orderUpdateError } = await supabase
      .from("orders")
      .update({
        kitchen_status: "pending",
        status: "confirmed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);

    if (orderUpdateError) {
      toast.error(orderUpdateError.message);
      setAddingItem(false);
      return;
    }

    const { error: tableUpdateError } = await supabase
      .from("tables")
      .update({ status: "occupied" })
      .eq("id", tableId);

    if (tableUpdateError) {
      toast.error(tableUpdateError.message);
      setAddingItem(false);
      return;
    }

    setSelectedProduct(null);
    setSelectedQuantity(1);
    setItemNotes("");
    setSearch("");

    await getItems(orderId);
    await updateOrderTotal(orderId);
    await getTableData();

    setAddingItem(false);

    toast.success("Item enviado para a cozinha!");
  }

  async function handleUpdateQuantity(
    itemId: string,
    currentQuantity: number,
    action: "increase" | "decrease"
  ) {
    if (!orderId) return;

    const newQuantity =
      action === "increase" ? currentQuantity + 1 : currentQuantity - 1;

    if (newQuantity <= 0) {
      setCancelingItem(items.find((item) => item.id === itemId) || null);
      return;
    }

    const currentItem = items.find((item) => item.id === itemId);
    const itemPrice = Number(currentItem?.unit_price ?? currentItem?.price ?? 0);

    const { error } = await supabase
      .from("order_items")
      .update({
        quantity: newQuantity,
        total: itemPrice * newQuantity,
      })
      .eq("id", itemId);

    if (error) {
      toast.error(error.message);
      return;
    }

    await getItems(orderId);
    await updateOrderTotal(orderId);
  }

  async function handleConfirmCancelItem() {
    if (!orderId || !cancelingItem) return;

    const { error } = await supabase
      .from("order_items")
      .update({
        canceled: true,
        cancel_reason: null,
        canceled_at: new Date().toISOString(),
        kitchen_status: "canceled",
      })
      .eq("id", cancelingItem.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    setCancelingItem(null);

    await getItems(orderId);
    await updateOrderTotal(orderId);

    toast.success("Item cancelado.");
  }

  function clearSelectedProduct() {
    setSelectedProduct(null);
    setSelectedQuantity(1);
    setItemNotes("");
  }

  useEffect(() => {
    if (!tableId) return;

    const timeoutId = window.setTimeout(() => {
      void loadPage();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadPage, tableId]);

  const categories = Array.from(
    new Set(products.map((product) => getCategoryName(product)))
  ).sort((a, b) => a.localeCompare(b));

  const filteredProducts = products
    .filter((product) => {
      const normalizedSearch = search.trim().toLowerCase();
      const categoryName = getCategoryName(product);

      const matchesCategory =
        selectedCategory === "all" || categoryName === selectedCategory;

      const matchesSearch =
        !normalizedSearch ||
        product.name.toLowerCase().includes(normalizedSearch) ||
        product.description?.toLowerCase().includes(normalizedSearch) ||
        categoryName.toLowerCase().includes(normalizedSearch);

      return matchesCategory && matchesSearch;
    })
    .slice(0, 18);

  const activeItems = items.filter((item) => !item.canceled);
  const canceledItems = items.filter((item) => item.canceled);

  const total = activeItems.reduce((acc, item) => {
    return acc + getItemTotal(item);
  }, 0);

  const totalQuantity = activeItems.reduce((acc, item) => {
    return acc + Number(item.quantity || 0);
  }, 0);

  const pendingItems = activeItems.filter((item) => {
    return item.kitchen_status === "pending";
  }).length;

  const preparingItems = activeItems.filter((item) => {
    return item.kitchen_status === "preparing";
  }).length;

  const readyItems = activeItems.filter((item) => {
    return item.kitchen_status === "ready";
  }).length;

  return (
    <div className="mx-auto max-w-3xl pb-24">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/garcom"
          className="inline-flex h-10 w-fit items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Link>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex h-10 w-fit items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            Atualizar
          </button>

          {tableData && (
            <Link
              href={`/mesas/${tableData.id}`}
              className="inline-flex h-10 w-fit items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <ExternalLink className="h-4 w-4" />
              Tela completa
            </Link>
          )}
        </div>
      </div>

      <PageHeader
        title={`Mesa${tableData?.number ? ` ${tableData.number}` : ""}`}
        description="Atendimento rápido para abrir comanda, lançar itens e acompanhar a cozinha."
      />

      {loading ? (
        <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400">
          Carregando atendimento...
        </div>
      ) : !tableData ? (
        <EmptyState
          icon={Table2}
          title="Mesa não encontrada"
          description="Não foi possível carregar esta mesa."
        />
      ) : (
        <div className="space-y-5">
          <div className="rounded-3xl border border-rose-200 bg-rose-50 p-5 dark:border-rose-500/20 dark:bg-rose-500/10">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-rose-700 dark:text-rose-400">
                  Atendimento da mesa
                </p>

                <h2 className="mt-2 text-4xl font-bold tracking-tight text-rose-700 dark:text-rose-400">
                  {tableData.number}
                </h2>

                <p className="mt-1 text-sm text-rose-700/80 dark:text-rose-300">
                  {orderNumber
                    ? `Pedido #${orderNumber}`
                    : "Sem comanda aberta"}
                </p>
              </div>

              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${getTableStatusClass(
                  tableData.status
                )}`}
              >
                {getTableStatusLabel(tableData.status)}
              </span>
            </div>

            {orderId && (
              <div className="mt-5 grid grid-cols-3 gap-2">
                <div className="rounded-2xl border border-white/60 bg-white/70 p-3 dark:border-rose-500/20 dark:bg-neutral-950/50">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Itens
                  </p>
                  <p className="mt-1 font-bold text-neutral-950 dark:text-neutral-50">
                    {totalQuantity}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/60 bg-white/70 p-3 dark:border-rose-500/20 dark:bg-neutral-950/50">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Prontos
                  </p>
                  <p className="mt-1 font-bold text-green-700 dark:text-green-400">
                    {readyItems}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/60 bg-white/70 p-3 dark:border-rose-500/20 dark:bg-neutral-950/50">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Total
                  </p>
                  <p className="mt-1 font-bold text-rose-700 dark:text-rose-400">
                    {formatMoney(total)}
                  </p>
                </div>
              </div>
            )}
          </div>

          {!orderId ? (
            <ContentCard
              title="Abrir comanda"
              description="Esta mesa ainda não possui uma comanda ativa."
            >
              <button
                type="button"
                onClick={handleCreateOrder}
                disabled={creatingOrder}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <ClipboardList className="h-4 w-4" />
                {creatingOrder ? "Abrindo..." : "Abrir comanda"}
              </button>
            </ContentCard>
          ) : (
            <>
              <ContentCard
                title="Adicionar item"
                description="Filtre por categoria, escolha o produto, ajuste quantidade e envie para a cozinha."
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-3 rounded-xl border border-neutral-300 bg-white px-3 py-2 dark:border-neutral-700 dark:bg-neutral-950">
                    <Search className="h-4 w-4 text-neutral-400" />

                    <input
                      type="text"
                      placeholder="Buscar produto..."
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />

                    {search && (
                      <button
                        type="button"
                        onClick={() => setSearch("")}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {categories.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      <button
                        type="button"
                        onClick={() => setSelectedCategory("all")}
                        className={`inline-flex h-9 shrink-0 items-center rounded-xl px-3 text-sm font-medium transition ${
                          selectedCategory === "all"
                            ? "bg-rose-600 text-white"
                            : "border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900"
                        }`}
                      >
                        Todas
                      </button>

                      {categories.map((category) => (
                        <button
                          key={category}
                          type="button"
                          onClick={() => setSelectedCategory(category)}
                          className={`inline-flex h-9 shrink-0 items-center rounded-xl px-3 text-sm font-medium transition ${
                            selectedCategory === category
                              ? "bg-rose-600 text-white"
                              : "border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900"
                          }`}
                        >
                          {category}
                        </button>
                      ))}
                    </div>
                  )}

                  {products.length === 0 ? (
                    <EmptyState
                      icon={ChefHat}
                      title="Nenhum produto cadastrado"
                      description="Cadastre produtos no cardápio para lançar pedidos."
                    />
                  ) : filteredProducts.length === 0 ? (
                    <EmptyState
                      icon={Search}
                      title="Nenhum produto encontrado"
                      description="Tente mudar a busca ou categoria selecionada."
                    />
                  ) : (
                    <div className="grid gap-2">
                      {filteredProducts.map((product) => {
                        const isSelected = selectedProduct?.id === product.id;

                        return (
                          <button
                            key={product.id}
                            type="button"
                            onClick={() => {
                              setSelectedProduct(product);
                              setSelectedQuantity(1);
                            }}
                            className={`rounded-2xl border p-4 text-left transition ${
                              isSelected
                                ? "border-rose-300 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10"
                                : "border-neutral-200 bg-neutral-50 hover:border-rose-200 hover:bg-rose-50 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-rose-500/20 dark:hover:bg-rose-500/10"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-4">
                              <div>
                                <p
                                  className={`font-semibold ${
                                    isSelected
                                      ? "text-rose-700 dark:text-rose-400"
                                      : "text-neutral-950 dark:text-neutral-50"
                                  }`}
                                >
                                  {product.name}
                                </p>

                                <p className="mt-1 line-clamp-2 text-sm text-neutral-500 dark:text-neutral-400">
                                  {product.description ||
                                    getCategoryName(product)}
                                </p>

                                <span className="mt-2 inline-flex rounded-full bg-white px-2.5 py-1 text-xs font-medium text-neutral-500 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-neutral-800">
                                  {getCategoryName(product)}
                                </span>
                              </div>

                              <p className="shrink-0 text-sm font-bold text-rose-600 dark:text-rose-400">
                                {formatMoney(product.price)}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {selectedProduct && (
                    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/20 dark:bg-rose-500/10">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-rose-700 dark:text-rose-400">
                            Produto selecionado
                          </p>

                          <p className="mt-1 font-bold text-neutral-950 dark:text-neutral-50">
                            {selectedProduct.name}
                          </p>

                          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                            {formatMoney(selectedProduct.price)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={clearSelectedProduct}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-white hover:text-neutral-950 dark:hover:bg-neutral-950 dark:hover:text-neutral-50"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-4 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedQuantity((currentValue) =>
                              Math.max(currentValue - 1, 1)
                            )
                          }
                          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-300 bg-white text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                        >
                          <Minus className="h-4 w-4" />
                        </button>

                        <div className="flex h-10 min-w-14 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-bold text-neutral-950 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50">
                          {selectedQuantity}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setSelectedQuantity(
                              (currentValue) => currentValue + 1
                            )
                          }
                          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-300 bg-white text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                        >
                          <Plus className="h-4 w-4" />
                        </button>

                        <p className="ml-auto text-sm font-bold text-rose-700 dark:text-rose-400">
                          {formatMoney(
                            selectedProduct.price * selectedQuantity
                          )}
                        </p>
                      </div>

                      <input
                        type="text"
                        placeholder="Observação. Ex: sem cebola"
                        value={itemNotes}
                        onChange={(event) => setItemNotes(event.target.value)}
                        className="mt-3 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-rose-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />

                      <button
                        type="button"
                        onClick={handleAddSelectedProduct}
                        disabled={addingItem}
                        className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Plus className="h-4 w-4" />
                        {addingItem ? "Enviando..." : "Enviar para cozinha"}
                      </button>
                    </div>
                  )}
                </div>
              </ContentCard>

              <ContentCard
                title="Itens da comanda"
                description="Acompanhe os itens enviados e o status da cozinha."
              >
                <div className="mb-4 grid grid-cols-3 gap-2">
                  <div className="rounded-2xl border border-blue-200 bg-blue-50 p-3 dark:border-blue-500/20 dark:bg-blue-500/10">
                    <p className="text-xs text-blue-700 dark:text-blue-400">
                      Enviados
                    </p>
                    <p className="mt-1 font-bold text-blue-700 dark:text-blue-400">
                      {pendingItems}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 dark:border-rose-500/20 dark:bg-rose-500/10">
                    <p className="text-xs text-rose-700 dark:text-rose-400">
                      Preparo
                    </p>
                    <p className="mt-1 font-bold text-rose-700 dark:text-rose-400">
                      {preparingItems}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-green-200 bg-green-50 p-3 dark:border-green-500/20 dark:bg-green-500/10">
                    <p className="text-xs text-green-700 dark:text-green-400">
                      Prontos
                    </p>
                    <p className="mt-1 font-bold text-green-700 dark:text-green-400">
                      {readyItems}
                    </p>
                  </div>
                </div>

                {activeItems.length === 0 ? (
                  <EmptyState
                    icon={ReceiptText}
                    title="Nenhum item ativo"
                    description="Adicione produtos para iniciar o atendimento."
                  />
                ) : (
                  <div className="space-y-3">
                    {activeItems.map((item) => {
                      const itemPrice = getItemPrice(item);

                      return (
                        <div
                          key={item.id}
                          className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                                {getProductName(item)}
                              </p>

                              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                                {item.quantity}x {formatMoney(itemPrice)}
                              </p>

                              {item.notes && (
                                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                                  Obs: {item.notes}
                                </p>
                              )}
                            </div>

                            <span
                              className={`rounded-full px-3 py-1 text-xs font-medium ${getKitchenStatusClass(
                                item.kitchen_status
                              )}`}
                            >
                              {getKitchenStatusLabel(item.kitchen_status)}
                            </span>
                          </div>

                          <div className="mt-4 flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateQuantity(
                                  item.id,
                                  item.quantity,
                                  "decrease"
                                )
                              }
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                            >
                              <Minus className="h-4 w-4" />
                            </button>

                            <span className="min-w-6 text-center text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                              {item.quantity}
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateQuantity(
                                  item.id,
                                  item.quantity,
                                  "increase"
                                )
                              }
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                            >
                              <Plus className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setCancelingItem(item)}
                              className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                              title="Cancelar item"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="mt-3 flex items-center justify-between border-t border-neutral-200 pt-3 text-sm dark:border-neutral-800">
                            <span className="text-neutral-500 dark:text-neutral-400">
                              Total do item
                            </span>

                            <span className="font-bold text-rose-600 dark:text-rose-400">
                              {formatMoney(getItemTotal(item))}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {canceledItems.length > 0 && (
                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() =>
                        setShowCanceledItems((currentValue) => !currentValue)
                      }
                      className="text-sm font-medium text-neutral-500 transition hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-50"
                    >
                      {showCanceledItems
                        ? "Ocultar itens cancelados"
                        : `Ver ${canceledItems.length} item(ns) cancelado(s)`}
                    </button>

                    {showCanceledItems && (
                      <div className="mt-3 space-y-2">
                        {canceledItems.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-2xl border border-red-200 bg-red-50 p-3 opacity-80 dark:border-red-500/20 dark:bg-red-500/10"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-medium text-red-700 line-through dark:text-red-400">
                                  {getProductName(item)}
                                </p>

                                <p className="mt-1 text-xs text-red-600 dark:text-red-300">
                                  {item.quantity}x{" "}
                                  {formatMoney(getItemPrice(item))}
                                </p>
                              </div>

                              <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700 dark:bg-red-500/20 dark:text-red-300">
                                Cancelado
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </ContentCard>

              <div className="fixed inset-x-0 bottom-0 z-30 border-t border-rose-200 bg-white/95 p-3 backdrop-blur dark:border-rose-500/20 dark:bg-neutral-950/95 lg:left-auto lg:right-6 lg:w-[420px] lg:rounded-t-3xl lg:border-x">
                <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Total da comanda
                    </p>

                    <p className="text-2xl font-bold text-rose-600 dark:text-rose-400">
                      {formatMoney(total)}
                    </p>
                  </div>

                  <Link
                    href={`/mesas/${tableData.id}?from=garcom`}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-700"
                  >
                    <ReceiptText className="h-4 w-4" />
                    Fechar conta
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      <Dialog
        open={!!cancelingItem}
        onOpenChange={(open) => {
          if (!open) {
            setCancelingItem(null);
          }
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Cancelar item</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Tem certeza que deseja cancelar este item? Ele será removido do
              total, mas continuará no histórico da comanda.
            </DialogDescription>
          </DialogHeader>

          {cancelingItem && (
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                {getProductName(cancelingItem)}
              </p>

              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                {cancelingItem.quantity}x{" "}
                {formatMoney(getItemPrice(cancelingItem))}
              </p>
            </div>
          )}

          <DialogFooter>
            <button
              type="button"
              onClick={() => setCancelingItem(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            <button
              type="button"
              onClick={handleConfirmCancelItem}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Cancelar item
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}