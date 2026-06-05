"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChefHat,
  Clock,
  GripVertical,
  Loader2,
  PackageCheck,
  Plus,
  Search,
  Send,
  Timer,
  Trash2,
  Utensils,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";

import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import { CSS } from "@dnd-kit/utilities";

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

type KitchenStatus =
  | "pending"
  | "preparing"
  | "ready"
  | "delivered"
  | "canceled";

type OrderOrigin = "counter" | "table" | "delivery" | "whatsapp" | "qr_code";

type Product = {
  id: string;
  company_id: string;
  name: string;
  price: number | null;
  active: boolean;
};

type OrderItemOption = {
  id: string;
  group_name: string | null;
  option_name: string;
  price_delta: number | null;
  quantity: number | null;
};

type OrderItem = {
  id: string;
  order_id: string;
  company_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  total: number;
  notes: string | null;
  send_to_kitchen: boolean;
  kitchen_status: KitchenStatus;
  created_at: string;
  order_item_options?: OrderItemOption[] | null;
};

type Order = {
  id: string;
  company_id: string;
  customer_id: string | null;
  order_number: number;
  origin: OrderOrigin;
  status:
    | "open"
    | "confirmed"
    | "in_progress"
    | "ready"
    | "delivered"
    | "finished"
    | "canceled";
  kitchen_status: KitchenStatus;
  payment_status: "pending" | "paid" | "partial" | "canceled" | "refunded";
  table_name: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  total: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  order_items: OrderItem[];
};

type NewOrderItem = {
  product_id: string;
  product_name: string;
  quantity: string;
  unit_price: number;
  notes: string;
};

const statusConfig = {
  pending: {
    label: "Recebidos",
    description: "Pedidos aguardando preparo.",
    icon: Clock,
    badge: "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400",
    button: "Iniciar preparo",
    nextStatus: "preparing" as KitchenStatus,
  },
  preparing: {
    label: "Em preparo",
    description: "Pedidos sendo preparados pela cozinha.",
    icon: ChefHat,
    badge:
      "bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400",
    button: "Marcar pronto",
    nextStatus: "ready" as KitchenStatus,
  },
  ready: {
    label: "Prontos",
    description: "Pedidos prontos para retirada ou entrega.",
    icon: PackageCheck,
    badge:
      "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400",
    button: "Finalizar",
    nextStatus: "delivered" as KitchenStatus,
  },
};

const originOptions: {
  label: string;
  value: OrderOrigin;
}[] = [
  { label: "Balcão", value: "counter" },
  { label: "Mesa", value: "table" },
  { label: "Delivery", value: "delivery" },
  { label: "WhatsApp", value: "whatsapp" },
  { label: "Cardápio QR Code", value: "qr_code" },
];

const originLabels: Record<OrderOrigin, string> = {
  counter: "Balcão",
  table: "Mesa",
  delivery: "Delivery",
  whatsapp: "WhatsApp",
  qr_code: "Cardápio QR Code",
};

export default function CozinhaPage() {
  const supabase = createClient();

  const [companyId, setCompanyId] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [search, setSearch] = useState("");
  const [createOrderModalOpen, setCreateOrderModalOpen] = useState(false);

  const [origin, setOrigin] = useState<OrderOrigin>("counter");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [tableName, setTableName] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<NewOrderItem[]>([
    {
      product_id: "",
      product_name: "",
      quantity: "1",
      unit_price: 0,
      notes: "",
    },
  ]);

  const [loading, setLoading] = useState(true);
  const [savingOrder, setSavingOrder] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  async function getCompanyId() {
    setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    const currentCompanyId = data?.[0]?.company_id;

    if (!currentCompanyId) {
      toast.error("Empresa não encontrada.");
      setLoading(false);
      return;
    }

    setCompanyId(currentCompanyId);

    await Promise.all([
      getOrders(currentCompanyId),
      getProducts(currentCompanyId),
    ]);

    setLoading(false);
  }

  async function getOrders(currentCompanyId: string) {
    const { data, error } = await supabase
      .from("orders")
      .select(
        `
        id,
        company_id,
        customer_id,
        order_number,
        origin,
        status,
        kitchen_status,
        payment_status,
        table_name,
        customer_name,
        customer_phone,
        subtotal,
        delivery_fee,
        discount,
        total,
        notes,
        created_at,
        updated_at,
        order_items (
          id,
          order_id,
          company_id,
          product_id,
          product_name,
          quantity,
          unit_price,
          total,
          notes,
          send_to_kitchen,
          kitchen_status,
          created_at,
          order_item_options (
            id,
            group_name,
            option_name,
            price_delta,
            quantity
          )
        )
      `
      )
      .eq("company_id", currentCompanyId)
      .in("kitchen_status", ["pending", "preparing", "ready"])
      .neq("status", "canceled")
      .order("created_at", { ascending: true });

    if (error) {
      toast.error(error.message);
      return;
    }

    setOrders((data || []) as unknown as Order[]);
  }

  async function getProducts(currentCompanyId: string) {
    const { data, error } = await supabase
      .from("products")
      .select("id, company_id, name, price, active")
      .eq("company_id", currentCompanyId)
      .eq("active", true)
      .order("name", { ascending: true });

    if (error) {
      toast.error(error.message);
      return;
    }

    setProducts(data || []);
  }

  async function getNextOrderNumber(currentCompanyId: string) {
    const { data, error } = await supabase
      .from("orders")
      .select("order_number")
      .eq("company_id", currentCompanyId)
      .order("order_number", { ascending: false })
      .limit(1);

    if (error) {
      toast.error(error.message);
      return 1;
    }

    const lastOrderNumber = data?.[0]?.order_number || 0;

    return lastOrderNumber + 1;
  }

  function clearForm() {
    setOrigin("counter");
    setCustomerName("");
    setCustomerPhone("");
    setTableName("");
    setNotes("");
    setItems([
      {
        product_id: "",
        product_name: "",
        quantity: "1",
        unit_price: 0,
        notes: "",
      },
    ]);
  }

  function addItem() {
    setItems((currentItems) => [
      ...currentItems,
      {
        product_id: "",
        product_name: "",
        quantity: "1",
        unit_price: 0,
        notes: "",
      },
    ]);
  }

  function removeItem(index: number) {
    setItems((currentItems) => {
      if (currentItems.length === 1) return currentItems;

      return currentItems.filter((_, itemIndex) => itemIndex !== index);
    });
  }

  function updateItem(index: number, field: keyof NewOrderItem, value: string) {
    setItems((currentItems) =>
      currentItems.map((item, itemIndex) => {
        if (itemIndex !== index) return item;

        return {
          ...item,
          [field]: value,
        };
      })
    );
  }

  function updateItemProduct(index: number, productId: string) {
    const selectedProduct = products.find((product) => product.id === productId);

    setItems((currentItems) =>
      currentItems.map((item, itemIndex) => {
        if (itemIndex !== index) return item;

        return {
          ...item,
          product_id: productId,
          product_name: selectedProduct?.name || "",
          unit_price: Number(selectedProduct?.price || 0),
        };
      })
    );
  }

  function formatMoney(value: number) {
    return Number(value || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    if (products.length === 0) {
      toast.warning("Cadastre produtos ativos antes de enviar pedidos.");
      return;
    }

    const validItems = items
      .map((item) => {
        const quantity = Number(item.quantity);
        const unitPrice = Number(item.unit_price || 0);

        return {
          product_id: item.product_id,
          product_name: item.product_name.trim(),
          quantity,
          unit_price: unitPrice,
          total: quantity * unitPrice,
          notes: item.notes.trim(),
        };
      })
      .filter((item) => item.product_id && item.product_name);

    if (validItems.length === 0) {
      toast.warning("Selecione pelo menos um produto para o pedido.");
      return;
    }

    const hasInvalidQuantity = validItems.some(
      (item) => Number.isNaN(item.quantity) || item.quantity <= 0
    );

    if (hasInvalidQuantity) {
      toast.warning("Informe uma quantidade válida para todos os itens.");
      return;
    }

    setSavingOrder(true);

    const orderNumber = await getNextOrderNumber(companyId);
    const subtotal = validItems.reduce((acc, item) => acc + item.total, 0);

    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .insert({
        company_id: companyId,
        order_number: orderNumber,
        origin,
        status: "confirmed",
        kitchen_status: "pending",
        payment_status: "pending",
        table_name: tableName.trim() || null,
        customer_name: customerName.trim() || null,
        customer_phone: customerPhone.trim() || null,
        subtotal,
        delivery_fee: 0,
        discount: 0,
        total: subtotal,
        notes: notes.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (orderError) {
      toast.error(orderError.message);
      setSavingOrder(false);
      return;
    }

    const itemsPayload = validItems.map((item) => ({
      order_id: orderData.id,
      company_id: companyId,
      product_id: item.product_id,
      product_name: item.product_name,
      quantity: item.quantity,
      unit_price: item.unit_price,
      total: item.total,
      notes: item.notes || null,
      send_to_kitchen: true,
      kitchen_status: "pending",
    }));

    const { error: itemsError } = await supabase
      .from("order_items")
      .insert(itemsPayload);

    if (itemsError) {
      toast.error(itemsError.message);
      setSavingOrder(false);
      return;
    }

    toast.success("Pedido enviado para a cozinha!");

    clearForm();
    setCreateOrderModalOpen(false);

    await getOrders(companyId);

    setSavingOrder(false);
  }

  async function updateOrderStatus(orderId: string, status: KitchenStatus) {
    if (!companyId) return;

    setUpdatingOrderId(orderId);

    const orderStatus =
      status === "preparing"
        ? "in_progress"
        : status === "ready"
          ? "ready"
          : status === "delivered"
            ? "finished"
            : status === "canceled"
              ? "canceled"
              : "confirmed";

    const { error: orderError } = await supabase
      .from("orders")
      .update({
        kitchen_status: status,
        status: orderStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);

    if (orderError) {
      toast.error(orderError.message);
      setUpdatingOrderId(null);
      return;
    }

    const { error: itemsError } = await supabase
      .from("order_items")
      .update({
        kitchen_status: status,
      })
      .eq("order_id", orderId)
      .eq("send_to_kitchen", true);

    if (itemsError) {
      toast.error(itemsError.message);
      setUpdatingOrderId(null);
      return;
    }

    if (status === "pending") toast.success("Pedido movido para recebidos.");
    if (status === "preparing") toast.success("Pedido movido para preparo.");
    if (status === "ready") toast.success("Pedido marcado como pronto.");
    if (status === "delivered") toast.success("Pedido finalizado.");
    if (status === "canceled") toast.success("Pedido cancelado.");

    await getOrders(companyId);

    setUpdatingOrderId(null);
  }

  function getOrderTitle(order: Order) {
    if (order.table_name) return order.table_name;
    if (order.customer_name) return order.customer_name;

    return originLabels[order.origin] || "Pedido";
  }

  function handleDragStart(event: DragStartEvent) {
    const orderId = String(event.active.id);
    const order = orders.find((currentOrder) => currentOrder.id === orderId);

    if (order) {
      setActiveOrder(order);
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    setActiveOrder(null);

    if (!over || !companyId) return;

    const orderId = String(active.id);
    const newStatus = String(over.id) as KitchenStatus;

    if (!["pending", "preparing", "ready"].includes(newStatus)) {
      return;
    }

    const currentOrder = orders.find((order) => order.id === orderId);

    if (!currentOrder || currentOrder.kitchen_status === newStatus) {
      return;
    }

    await updateOrderStatus(orderId, newStatus);
  }

  useEffect(() => {
    getCompanyId();
  }, []);

  const filteredOrders = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    if (!normalizedSearch) return orders;

    return orders.filter((order) => {
      const orderNumber = String(order.order_number);
      const title = getOrderTitle(order).toLowerCase();
      const originText = originLabels[order.origin].toLowerCase();
      const customer = order.customer_name?.toLowerCase() || "";
      const table = order.table_name?.toLowerCase() || "";

      const itemMatch = order.order_items.some((item) => {
        const productMatch = item.product_name
          .toLowerCase()
          .includes(normalizedSearch);

        const optionsMatch = (item.order_item_options || []).some((option) => {
          return (
            option.option_name.toLowerCase().includes(normalizedSearch) ||
            option.group_name?.toLowerCase().includes(normalizedSearch)
          );
        });

        return productMatch || optionsMatch;
      });

      return (
        orderNumber.includes(normalizedSearch) ||
        title.includes(normalizedSearch) ||
        originText.includes(normalizedSearch) ||
        customer.includes(normalizedSearch) ||
        table.includes(normalizedSearch) ||
        itemMatch
      );
    });
  }, [orders, search]);

  const pendingOrders = useMemo(() => {
    return filteredOrders.filter((order) => order.kitchen_status === "pending");
  }, [filteredOrders]);

  const preparingOrders = useMemo(() => {
    return filteredOrders.filter(
      (order) => order.kitchen_status === "preparing"
    );
  }, [filteredOrders]);

  const readyOrders = useMemo(() => {
    return filteredOrders.filter((order) => order.kitchen_status === "ready");
  }, [filteredOrders]);

  const stats = [
    {
      title: "Recebidos",
      value: String(pendingOrders.length),
      icon: Clock,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-500/10",
    },
    {
      title: "Em preparo",
      value: String(preparingOrders.length),
      icon: ChefHat,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      title: "Prontos",
      value: String(readyOrders.length),
      icon: PackageCheck,
      color: "text-green-600 dark:text-green-400",
      bg: "bg-green-50 dark:bg-green-500/10",
    },
    {
      title: "Na tela",
      value: String(filteredOrders.length),
      icon: Utensils,
      color: "text-purple-600 dark:text-purple-400",
      bg: "bg-purple-50 dark:bg-purple-500/10",
    },
  ];

  const columns = [
    {
      status: "pending" as KitchenStatus,
      orders: pendingOrders,
      config: statusConfig.pending,
    },
    {
      status: "preparing" as KitchenStatus,
      orders: preparingOrders,
      config: statusConfig.preparing,
    },
    {
      status: "ready" as KitchenStatus,
      orders: readyOrders,
      config: statusConfig.ready,
    },
  ];

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <PageHeader
          title="Cozinha / KDS"
          description="Acompanhe preparo, adicionais, observações e status dos pedidos em tempo real."
        />

        <button
          type="button"
          onClick={() => {
            clearForm();
            setCreateOrderModalOpen(true);
          }}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:-translate-y-0.5 hover:bg-orange-600"
        >
          <Plus className="h-4 w-4" />
          Novo pedido
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:border-neutral-800 dark:bg-neutral-900"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                    {stat.title}
                  </p>

                  <h2 className="mt-3 text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                    {loading ? "..." : stat.value}
                  </h2>
                </div>

                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${stat.bg}`}
                >
                  <Icon className={`h-5 w-5 ${stat.color}`} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6">
        <ContentCard
          title="Painel da cozinha"
          description="Arraste os pedidos entre as colunas para alterar o status."
        >
          <div className="mb-5 flex min-h-12 items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
            <Search className="h-4 w-4 text-neutral-400" />

            <input
              type="text"
              placeholder="Buscar por número, mesa, cliente ou item..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50 dark:placeholder:text-neutral-500"
            />
          </div>

          {filteredOrders.length === 0 ? (
            <EmptyState
              icon={ChefHat}
              title="Nenhum pedido na cozinha"
              description="Crie um pedido de teste ou aguarde novos pedidos chegarem pelo sistema."
            />
          ) : (
            <DndContext
              sensors={sensors}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
              onDragCancel={() => setActiveOrder(null)}
            >
              <div className="grid gap-4 xl:grid-cols-3">
                {columns.map((column) => (
                  <KitchenColumn
                    key={column.status}
                    column={column}
                    updatingOrderId={updatingOrderId}
                    onNextStatus={(orderId) =>
                      updateOrderStatus(orderId, column.config.nextStatus)
                    }
                    onCancel={(orderId) =>
                      updateOrderStatus(orderId, "canceled")
                    }
                  />
                ))}
              </div>

              <DragOverlay>
                {activeOrder ? (
                  <div className="rotate-2 opacity-95">
                    <KitchenOrderCard
                      order={activeOrder}
                      updatingOrderId={updatingOrderId}
                      isOverlay
                      onNextStatus={() => {}}
                      onCancel={() => {}}
                    />
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          )}
        </ContentCard>
      </div>

      <Dialog
        open={createOrderModalOpen}
        onOpenChange={(open) => {
          setCreateOrderModalOpen(open);

          if (!open) {
            clearForm();
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50 sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Novo pedido</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Este pedido será salvo na base central e enviado para a cozinha.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateOrder} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Origem
                </label>

                <select
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value as OrderOrigin)}
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                >
                  {originOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Mesa/Comanda
                </label>

                <input
                  type="text"
                  placeholder="Ex: Mesa 04"
                  value={tableName}
                  onChange={(e) => setTableName(e.target.value)}
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Cliente
                </label>

                <input
                  type="text"
                  placeholder="Ex: João Silva"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Telefone do cliente
              </label>

              <input
                type="text"
                placeholder="Ex: (31) 99999-9999"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
            </div>

            {products.length === 0 && (
              <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
                <p className="text-sm font-semibold text-orange-700 dark:text-orange-400">
                  Nenhum produto ativo encontrado
                </p>

                <p className="mt-1 text-xs leading-5 text-orange-700/80 dark:text-orange-300">
                  Cadastre produtos ativos antes de enviar pedidos para a
                  cozinha.
                </p>
              </div>
            )}

            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Itens do pedido
                </label>

                <button
                  type="button"
                  onClick={addItem}
                  disabled={products.length === 0}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-neutral-950 px-3 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-orange-500 dark:hover:bg-orange-600"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Item
                </button>
              </div>

              <div className="space-y-3">
                {items.map((item, index) => (
                  <div
                    key={index}
                    className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900"
                  >
                    <div className="grid gap-3 sm:grid-cols-[1fr_90px_40px]">
                      <select
                        value={item.product_id}
                        onChange={(e) =>
                          updateItemProduct(index, e.target.value)
                        }
                        className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                      >
                        <option value="">Selecione um produto</option>

                        {products.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name} — {formatMoney(Number(product.price || 0))}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        min={1}
                        placeholder="Qtd"
                        value={item.quantity}
                        onChange={(e) =>
                          updateItem(index, "quantity", e.target.value)
                        }
                        className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />

                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        disabled={items.length === 1}
                        className="inline-flex h-10 items-center justify-center rounded-xl text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-red-400 dark:hover:bg-red-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {item.product_name && (
                      <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                        Produto selecionado: {item.product_name} · Valor unitário:{" "}
                        {formatMoney(item.unit_price)}
                      </p>
                    )}

                    <textarea
                      placeholder="Observação do item. Ex: Sem cebola, ponto da carne..."
                      value={item.notes}
                      onChange={(e) =>
                        updateItem(index, "notes", e.target.value)
                      }
                      rows={2}
                      className="mt-3 w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                Total do pedido
              </p>

              <p className="mt-1 text-2xl font-bold text-orange-600 dark:text-orange-400">
                {formatMoney(
                  items.reduce((acc, item) => {
                    return acc + Number(item.quantity || 0) * Number(item.unit_price || 0);
                  }, 0)
                )}
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Observações gerais
              </label>

              <textarea
                placeholder="Ex: Entregar tudo junto, pedido urgente..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
            </div>

            <DialogFooter>
              <button
                type="button"
                onClick={() => {
                  setCreateOrderModalOpen(false);
                  clearForm();
                }}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={savingOrder || products.length === 0}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingOrder ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enviando...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Enviar para cozinha
                  </>
                )}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function KitchenColumn({
  column,
  updatingOrderId,
  onNextStatus,
  onCancel,
}: {
  column: {
    status: KitchenStatus;
    orders: Order[];
    config: (typeof statusConfig)[keyof typeof statusConfig];
  };
  updatingOrderId: string | null;
  onNextStatus: (orderId: string) => void;
  onCancel: (orderId: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.status,
  });

  const Icon = column.config.icon;

  return (
    <div
      ref={setNodeRef}
      className={`min-h-[560px] rounded-3xl border p-4 transition ${
        isOver
          ? "border-orange-300 bg-orange-50 dark:border-orange-500/40 dark:bg-orange-500/10"
          : "border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950"
      }`}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Icon className="h-5 w-5 text-neutral-500 dark:text-neutral-400" />

            <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">
              {column.config.label}
            </h3>
          </div>

          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {column.config.description}
          </p>
        </div>

        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-neutral-600 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-300 dark:ring-neutral-800">
          {column.orders.length}
        </span>
      </div>

      <SortableContext
        items={column.orders.map((order) => order.id)}
        strategy={verticalListSortingStrategy}
      >
        {column.orders.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-neutral-300 bg-white p-8 text-center dark:border-neutral-700 dark:bg-neutral-900">
            <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
              Solte pedidos aqui.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {column.orders.map((order) => (
              <SortableKitchenOrderCard
                key={order.id}
                order={order}
                updatingOrderId={updatingOrderId}
                onNextStatus={() => onNextStatus(order.id)}
                onCancel={() => onCancel(order.id)}
              />
            ))}
          </div>
        )}
      </SortableContext>
    </div>
  );
}

function SortableKitchenOrderCard({
  order,
  updatingOrderId,
  onNextStatus,
  onCancel,
}: {
  order: Order;
  updatingOrderId: string | null;
  onNextStatus: () => void;
  onCancel: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: order.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={isDragging ? "opacity-40" : ""}
      {...attributes}
      {...listeners}
    >
      <KitchenOrderCard
        order={order}
        updatingOrderId={updatingOrderId}
        onNextStatus={onNextStatus}
        onCancel={onCancel}
      />
    </div>
  );
}

function KitchenOrderCard({
  order,
  updatingOrderId,
  onNextStatus,
  onCancel,
  isOverlay = false,
}: {
  order: Order;
  updatingOrderId: string | null;
  onNextStatus: () => void;
  onCancel: () => void;
  isOverlay?: boolean;
}) {
  const isUpdating = updatingOrderId === order.id;
  const config = statusConfig[order.kitchen_status as keyof typeof statusConfig];

  function getElapsedTime(createdAt: string) {
    const now = new Date();
    const createdDate = new Date(createdAt);

    const diffMs = now.getTime() - createdDate.getTime();
    const diffMinutes = Math.max(Math.floor(diffMs / (1000 * 60)), 0);

    if (diffMinutes < 1) return "Agora";
    if (diffMinutes < 60) return `${diffMinutes} min`;

    const hours = Math.floor(diffMinutes / 60);
    const minutes = diffMinutes % 60;

    return `${hours}h ${minutes}min`;
  }

  function formatMoney(value: number) {
    return Number(value || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }

  function getOrderTitle(currentOrder: Order) {
    if (currentOrder.table_name) return currentOrder.table_name;
    if (currentOrder.customer_name) return currentOrder.customer_name;

    return originLabels[currentOrder.origin] || "Pedido";
  }

  return (
    <div
      className={`rounded-3xl border border-neutral-200 bg-white p-4 shadow-sm transition hover:shadow-lg dark:border-neutral-800 dark:bg-neutral-900 ${
        isOverlay ? "w-80 shadow-2xl" : "cursor-grab active:cursor-grabbing"
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-neutral-50 px-3 py-2 dark:bg-neutral-950">
        <div className="flex items-center gap-2 text-xs font-medium text-neutral-500 dark:text-neutral-400">
          <GripVertical className="h-4 w-4" />
          Arraste para mover
        </div>

        <div className="flex items-center gap-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">
          <Timer className="h-3.5 w-3.5" />
          {getElapsedTime(order.created_at)}
        </div>
      </div>

      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
              #{order.order_number}
            </span>

            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${config.badge}`}
            >
              {config.label}
            </span>
          </div>

          <h4 className="mt-3 font-semibold text-neutral-950 dark:text-neutral-50">
            {getOrderTitle(order)}
          </h4>

          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Origem: {originLabels[order.origin]}
          </p>

          <p className="mt-1 text-xs font-semibold text-orange-600 dark:text-orange-400">
            Total: {formatMoney(order.total)}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {order.order_items
          .filter((item) => item.send_to_kitchen && item.kitchen_status !== "canceled")
          .map((item) => {
            const itemOptions = item.order_item_options || [];

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    {item.quantity}x {item.product_name}
                  </p>
                </div>

                {itemOptions.length > 0 && (
                  <div className="mt-3 rounded-xl border border-orange-200 bg-orange-50 p-3 dark:border-orange-500/20 dark:bg-orange-500/10">
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-orange-700 dark:text-orange-400">
                      Acréscimos
                    </p>

                    <div className="space-y-1">
                      {itemOptions.map((option) => (
                        <div
                          key={option.id}
                          className="flex items-center justify-between gap-3 text-xs text-orange-700 dark:text-orange-300"
                        >
                          <span>
                            + {option.option_name}
                            {option.group_name ? ` · ${option.group_name}` : ""}
                          </span>

                          {Number(option.price_delta || 0) > 0 && (
                            <span className="font-semibold">
                              {formatMoney(Number(option.price_delta || 0))}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {item.notes && (
                  <p className="mt-2 rounded-xl bg-white px-3 py-2 text-xs leading-5 text-neutral-600 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-300 dark:ring-neutral-800">
                    <span className="font-semibold text-orange-600 dark:text-orange-400">
                      Obs:
                    </span>{" "}
                    {item.notes}
                  </p>
                )}
              </div>
            );
          })}
      </div>

      {order.notes && (
        <div className="mt-3 rounded-xl border border-orange-200 bg-orange-50 p-3 dark:border-orange-500/20 dark:bg-orange-500/10">
          <p className="text-xs font-medium text-orange-700 dark:text-orange-400">
            Observação geral
          </p>

          <p className="mt-1 text-xs leading-5 text-orange-700/80 dark:text-orange-300">
            {order.notes}
          </p>
        </div>
      )}

      {!isOverlay && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onNextStatus}
            disabled={isUpdating}
            className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-xl bg-orange-500 px-3 text-xs font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isUpdating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : order.kitchen_status === "ready" ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <ArrowRight className="h-3.5 w-3.5" />
            )}

            {config.button}
          </button>

          <button
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onCancel}
            disabled={isUpdating}
            className="inline-flex h-9 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20"
          >
            <XCircle className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}