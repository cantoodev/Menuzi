"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ArrowRight,
  VolumeX,
  Volume2,
  RefreshCw,
  Printer,
  Minimize2,
  Maximize2,
  Filter,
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
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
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

type WhatsAppOrderEventType =
  | "order_preparing"
  | "order_ready"
  | "order_finished";

type WhatsAppNotificationResponse = {
  success?: boolean;
  sent?: boolean;
  skipped?: boolean;
  reason?: string;
  error?: string;
};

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
    | "pending"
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

type KitchenTypeFilter = "all" | "delivery" | "pickup" | "table";

const ORDER_ALERT_SOUND_STORAGE_KEY = "menuzi-order-alert-sound-enabled";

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

const kitchenTypeFilters: {
  label: string;
  value: KitchenTypeFilter;
}[] = [
  { label: "Todos", value: "all" },
  { label: "Delivery", value: "delivery" },
  { label: "Retirada", value: "pickup" },
  { label: "Mesas", value: "table" },
];

function getOriginLabel(origin: string | null | undefined) {
  return originLabels[origin as OrderOrigin] || "Cardápio digital";
}

function getElapsedMinutes(createdAt: string) {
  const now = new Date();
  const createdDate = new Date(createdAt);

  return Math.max(
    Math.floor((now.getTime() - createdDate.getTime()) / (1000 * 60)),
    0,
  );
}

function getElapsedTimeLabel(createdAt: string) {
  const diffMinutes = getElapsedMinutes(createdAt);

  if (diffMinutes < 1) return "Agora";
  if (diffMinutes < 60) return `${diffMinutes} min`;

  const hours = Math.floor(diffMinutes / 60);
  const minutes = diffMinutes % 60;

  return `${hours}h ${minutes}min`;
}

function getKitchenType(order: Order): KitchenTypeFilter {
  if (order.origin === "delivery") return "delivery";
  if (order.origin === "table" || !!order.table_name) return "table";

  return "pickup";
}

function getKitchenTypeLabel(order: Order) {
  const type = getKitchenType(order);

  if (type === "delivery") return "Delivery";
  if (type === "table") return "Mesa";

  return "Retirada";
}

function getOrderTitle(order: Order) {
  if (order.table_name) return order.table_name;
  if (order.customer_name) return order.customer_name;

  return getOriginLabel(order.origin) || "Pedido";
}

function isOrderLate(order: Order) {
  const minutes = getElapsedMinutes(order.created_at);

  if (order.kitchen_status === "pending") return minutes >= 15;
  if (order.kitchen_status === "preparing") return minutes >= 25;
  if (order.kitchen_status === "ready") return minutes >= 20;

  return false;
}

function isOrderVeryLate(order: Order) {
  const minutes = getElapsedMinutes(order.created_at);

  if (order.kitchen_status === "pending") return minutes >= 30;
  if (order.kitchen_status === "preparing") return minutes >= 40;
  if (order.kitchen_status === "ready") return minutes >= 35;

  return false;
}

function formatMoney(value: number) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function getWhatsAppEventFromKitchenStatus(
  status: KitchenStatus,
): WhatsAppOrderEventType | null {
  if (status === "preparing") return "order_preparing";
  if (status === "ready") return "order_ready";
  if (status === "delivered") return "order_finished";

  return null;
}

async function sendOrderWhatsAppNotification(params: {
  orderId: string;
  eventType: WhatsAppOrderEventType;
}) {
  try {
    const response = await fetch("/api/whatsapp/send-order-notification", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        orderId: params.orderId,
        eventType: params.eventType,
      }),
    });

    const result = (await response.json()) as WhatsAppNotificationResponse;

    if (!response.ok) {
      toast.warning(
        result.error ||
          "Status atualizado, mas o WhatsApp automático não foi enviado.",
      );
      return;
    }

    if (result.sent) {
      toast.success("WhatsApp automático enviado.");
      return;
    }

    if (result.skipped && result.reason) {
      const normalizedReason = result.reason.toLowerCase();

      if (
        !normalizedReason.includes("automação desativada") &&
        !normalizedReason.includes("automacao desativada")
      ) {
        toast.info(`WhatsApp não enviado: ${result.reason}`);
      }
    }
  } catch {
    toast.warning(
      "Status atualizado, mas ocorreu um erro ao enviar WhatsApp automático.",
    );
  }
}

function playAlertPattern(audioContext: AudioContext) {
  const startAt = audioContext.currentTime + 0.03;

  const beeps = [
    { offset: 0, frequency: 880, duration: 0.22 },
    { offset: 0.32, frequency: 880, duration: 0.22 },
    { offset: 0.64, frequency: 1108, duration: 0.28 },
  ];

  beeps.forEach((beep) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const beepStart = startAt + beep.offset;
    const beepEnd = beepStart + beep.duration;

    oscillator.type = "square";
    oscillator.frequency.setValueAtTime(beep.frequency, beepStart);

    gain.gain.setValueAtTime(0.0001, beepStart);
    gain.gain.exponentialRampToValueAtTime(0.28, beepStart + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, beepEnd);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(beepStart);
    oscillator.stop(beepEnd + 0.03);
  });
}

export default function CozinhaPage() {
  const supabase = useMemo(() => createClient(), []);
  const realtimeId = useId().replaceAll(":", "");

  const lastOrderIdsRef = useRef<Set<string>>(new Set());
  const audioContextRef = useRef<AudioContext | null>(null);
  const soundEnabledRef = useRef(true);
  const audioUnlockedRef = useRef(false);

  const [companyId, setCompanyId] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<KitchenTypeFilter>("all");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [fullscreenMode, setFullscreenMode] = useState(false);
  const [, setMinuteTicker] = useState(0);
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
    }),
  );

  const fetchOrders = useCallback(
    async (currentCompanyId: string) => {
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
        `,
        )
        .eq("company_id", currentCompanyId)
        .in("kitchen_status", ["pending", "preparing", "ready"])
        .neq("status", "canceled")
        .order("created_at", { ascending: true });

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as unknown as Order[];
    },
    [supabase],
  );

  const fetchProducts = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("products")
        .select("id, company_id, name, price, active")
        .eq("company_id", currentCompanyId)
        .eq("active", true)
        .order("name", { ascending: true });

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as Product[];
    },
    [supabase],
  );

  const refreshOrders = useCallback(
    async (currentCompanyId: string) => {
      const nextOrders = await fetchOrders(currentCompanyId);

      setOrders(nextOrders);
      lastOrderIdsRef.current = new Set(nextOrders.map((order) => order.id));
    },
    [fetchOrders],
  );

  const loadPageData = useCallback(async () => {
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

    const [ordersData, productsData] = await Promise.all([
      fetchOrders(currentCompanyId),
      fetchProducts(currentCompanyId),
    ]);

    setCompanyId(currentCompanyId);
    setOrders(ordersData);
    setProducts(productsData);
    lastOrderIdsRef.current = new Set(ordersData.map((order) => order.id));
    setLoading(false);
  }, [fetchOrders, fetchProducts, supabase]);

  const getAudioContext = useCallback(() => {
    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;

      if (!AudioContextClass) return null;

      if (!audioContextRef.current) {
        audioContextRef.current = new AudioContextClass();
      }

      if (audioContextRef.current.state === "suspended") {
        void audioContextRef.current
          .resume()
          .then(() => {
            audioUnlockedRef.current = true;
          })
          .catch(() => {
            audioUnlockedRef.current = false;
          });
      } else {
        audioUnlockedRef.current = true;
      }

      return audioContextRef.current;
    } catch {
      return null;
    }
  }, []);

  const playNewOrderSound = useCallback(() => {
    if (!soundEnabledRef.current) return;

    try {
      const audioContext = getAudioContext();

      if (!audioContext) return;

      playAlertPattern(audioContext);
    } catch {
      // O som é apenas uma melhoria operacional. Se falhar, o KDS segue funcionando.
    }
  }, [getAudioContext]);

  const unlockOrderAlertSound = useCallback(() => {
    if (!soundEnabledRef.current || audioUnlockedRef.current) return;

    getAudioContext();
  }, [getAudioContext]);

  const toggleSound = useCallback(() => {
    const nextValue = !soundEnabledRef.current;

    soundEnabledRef.current = nextValue;
    setSoundEnabled(nextValue);

    window.localStorage.setItem(
      ORDER_ALERT_SOUND_STORAGE_KEY,
      nextValue ? "true" : "false",
    );

    if (!nextValue) {
      toast.info("Alerta sonoro da cozinha desligado.");
      return;
    }

    const audioContext = getAudioContext();

    if (!audioContext) {
      toast.error("Não foi possível ativar o som neste navegador.");
      return;
    }

    playAlertPattern(audioContext);
    toast.success("Alerta sonoro da cozinha ativado.");
  }, [getAudioContext]);

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setFullscreenMode(true);
        return;
      }

      await document.exitFullscreen();
      setFullscreenMode(false);
    } catch {
      toast.error("Não foi possível alternar a tela cheia.");
    }
  }

  function handlePrintKitchenTicket(order: Order) {
    const ticketWindow = window.open("", "_blank", "width=420,height=720");

    if (!ticketWindow) {
      toast.error("Não foi possível abrir a impressão.");
      return;
    }

    const itemsHtml = order.order_items
      .filter(
        (item) => item.send_to_kitchen && item.kitchen_status !== "canceled",
      )
      .map((item) => {
        const optionsHtml = (item.order_item_options || [])
          .map((option) => {
            return `<li>+ ${option.option_name}${
              option.group_name ? ` · ${option.group_name}` : ""
            }</li>`;
          })
          .join("");

        return `
          <div class="item">
            <strong>${item.quantity}x ${item.product_name}</strong>
            ${optionsHtml ? `<ul class="options">${optionsHtml}</ul>` : ""}
            ${
              item.notes
                ? `<p class="notes"><strong>Obs:</strong> ${item.notes}</p>`
                : ""
            }
          </div>
        `;
      })
      .join("");

    const ticketHtml = `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Via da cozinha - Pedido #${order.order_number}</title>
          <style>
            * { box-sizing: border-box; }
            body {
              margin: 0;
              padding: 16px;
              font-family: Arial, sans-serif;
              color: #111;
              background: #fff;
            }
            .ticket {
              max-width: 320px;
              margin: 0 auto;
            }
            .center { text-align: center; }
            h1 {
              margin: 0;
              font-size: 22px;
              line-height: 1.2;
            }
            .muted {
              color: #555;
              font-size: 12px;
            }
            .divider {
              border-top: 1px dashed #222;
              margin: 12px 0;
            }
            .meta {
              display: grid;
              gap: 4px;
              font-size: 13px;
            }
            .item {
              padding: 10px 0;
              border-bottom: 1px dashed #ddd;
              font-size: 14px;
            }
            .item strong {
              font-size: 16px;
            }
            .options {
              margin: 8px 0 0;
              padding-left: 16px;
              font-size: 13px;
            }
            .notes {
              margin: 8px 0 0;
              padding: 8px;
              border: 1px solid #111;
              border-radius: 8px;
              font-size: 13px;
            }
            .general-notes {
              margin-top: 12px;
              padding: 10px;
              border: 2px solid #111;
              border-radius: 10px;
              font-size: 13px;
            }
            @media print {
              body { padding: 0; }
              .ticket { max-width: none; width: 100%; }
            }
          </style>
        </head>
        <body>
          <main class="ticket">
            <div class="center">
              <h1>Pedido #${order.order_number}</h1>
              <p class="muted">Via da cozinha</p>
            </div>

            <div class="divider"></div>

            <div class="meta">
              <div><strong>Tipo:</strong> ${getKitchenTypeLabel(order)}</div>
              <div><strong>Origem:</strong> ${getOriginLabel(order.origin)}</div>
              <div><strong>Cliente/Mesa:</strong> ${getOrderTitle(order)}</div>
              <div><strong>Entrada:</strong> ${new Date(
                order.created_at,
              ).toLocaleString("pt-BR")}</div>
            </div>

            <div class="divider"></div>

            ${itemsHtml}

            ${
              order.notes
                ? `<div class="general-notes"><strong>Observação geral:</strong><br/>${order.notes}</div>`
                : ""
            }
          </main>

          <script>
            window.onload = function () {
              window.print();
              window.onafterprint = function () {
                window.close();
              };
            };
          </script>
        </body>
      </html>
    `;

    ticketWindow.document.open();
    ticketWindow.document.write(ticketHtml);
    ticketWindow.document.close();
  }

  const getNextOrderNumber = useCallback(
    async (currentCompanyId: string) => {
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
    },
    [supabase],
  );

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
      }),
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
      }),
    );
  }

  async function handleCreateOrder(e: FormEvent<HTMLFormElement>) {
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
      (item) => Number.isNaN(item.quantity) || item.quantity <= 0,
    );

    if (hasInvalidQuantity) {
      toast.warning("Informe uma quantidade válida para todos os itens.");
      return;
    }

    setSavingOrder(true);

    try {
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
        return;
      }

      clearForm();
      setCreateOrderModalOpen(false);

      await refreshOrders(companyId);

      toast.success("Pedido enviado para a cozinha!");
    } finally {
      setSavingOrder(false);
    }
  }

  const updateOrderStatus = useCallback(
    async (orderId: string, status: KitchenStatus) => {
      if (!companyId) return;

      setUpdatingOrderId(orderId);

      const orderStatus =
        status === "preparing"
          ? "in_progress"
          : status === "ready"
            ? "ready"
            : status === "delivered"
              ? "delivered"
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

      await refreshOrders(companyId);

      const whatsAppEvent = getWhatsAppEventFromKitchenStatus(status);

      if (whatsAppEvent) {
        void sendOrderWhatsAppNotification({
          orderId,
          eventType: whatsAppEvent,
        });
      }

      setUpdatingOrderId(null);
    },
    [companyId, refreshOrders, supabase],
  );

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
    const timeoutId = window.setTimeout(() => {
      const storedPreference = window.localStorage.getItem(
        ORDER_ALERT_SOUND_STORAGE_KEY,
      );
      const shouldEnable = storedPreference !== "false";

      soundEnabledRef.current = shouldEnable;
      setSoundEnabled(shouldEnable);

      if (storedPreference === null) {
        window.localStorage.setItem(ORDER_ALERT_SOUND_STORAGE_KEY, "true");
      }
    }, 0);

    const events: (keyof WindowEventMap)[] = [
      "pointerdown",
      "keydown",
      "touchstart",
    ];

    events.forEach((eventName) => {
      window.addEventListener(eventName, unlockOrderAlertSound, {
        once: true,
        passive: true,
      });
    });

    return () => {
      window.clearTimeout(timeoutId);

      events.forEach((eventName) => {
        window.removeEventListener(eventName, unlockOrderAlertSound);
      });
    };
  }, [unlockOrderAlertSound]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadPageData();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadPageData]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setMinuteTicker((currentValue) => currentValue + 1);
    }, 60000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    function handleFullscreenChange() {
      setFullscreenMode(!!document.fullscreenElement);
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  useEffect(() => {
    if (!companyId) return;

    let active = true;

    const channel = supabase
      .channel(`kitchen-orders-${companyId}-${realtimeId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `company_id=eq.${companyId}`,
        },
        async (payload) => {
          if (!active) return;

          const newOrder = payload.new as {
            id?: string;
            kitchen_status?: string;
          } | null;

          if (
            payload.eventType === "INSERT" &&
            newOrder?.id &&
            !lastOrderIdsRef.current.has(newOrder.id)
          ) {
            playNewOrderSound();
            toast.success("Novo pedido recebido na cozinha!");
          }

          await refreshOrders(companyId);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "order_items",
          filter: `company_id=eq.${companyId}`,
        },
        async () => {
          if (!active) return;

          await refreshOrders(companyId);
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [companyId, playNewOrderSound, realtimeId, refreshOrders, supabase]);

  const filteredOrders = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return orders.filter((order) => {
      if (typeFilter !== "all" && getKitchenType(order) !== typeFilter) {
        return false;
      }

      if (!normalizedSearch) return true;

      const orderNumber = String(order.order_number);
      const title = getOrderTitle(order).toLowerCase();
      const originText = getOriginLabel(order.origin).toLowerCase();
      const typeText = getKitchenTypeLabel(order).toLowerCase();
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
        typeText.includes(normalizedSearch) ||
        customer.includes(normalizedSearch) ||
        table.includes(normalizedSearch) ||
        itemMatch
      );
    });
  }, [orders, search, typeFilter]);

  const pendingOrders = useMemo(() => {
    return filteredOrders.filter((order) => order.kitchen_status === "pending");
  }, [filteredOrders]);

  const preparingOrders = useMemo(() => {
    return filteredOrders.filter(
      (order) => order.kitchen_status === "preparing",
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleSound}
            className={`inline-flex h-11 items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-semibold transition ${
              soundEnabled
                ? "border-green-200 bg-green-50 text-green-700 hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
                : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
            {soundEnabled ? "Alerta ativo" : "Ativar alerta"}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            {fullscreenMode ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
            {fullscreenMode ? "Sair da TV" : "Tela TV"}
          </button>

          <button
            type="button"
            onClick={() => companyId && refreshOrders(companyId)}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <RefreshCw className="h-4 w-4" />
            Atualizar
          </button>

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
          <div className="mb-5 grid gap-3 lg:grid-cols-[1fr_auto]">
            <div className="flex min-h-12 items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
              <Search className="h-4 w-4 text-neutral-400" />

              <input
                type="text"
                placeholder="Buscar por número, mesa, cliente ou item..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto rounded-2xl border border-neutral-200 bg-white p-1 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
              <div className="hidden items-center gap-2 px-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400 sm:flex">
                <Filter className="h-3.5 w-3.5" />
                Tipo
              </div>

              {kitchenTypeFilters.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => setTypeFilter(filter.value)}
                  className={`h-10 shrink-0 rounded-xl px-3 text-xs font-semibold transition ${
                    typeFilter === filter.value
                      ? "bg-orange-500 text-white shadow-sm"
                      : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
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
                    onPrint={handlePrintKitchenTicket}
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
                      onPrint={() => {}}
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
                    key={`${index}-${item.product_id || "new-item"}`}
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
                            {product.name} —{" "}
                            {formatMoney(Number(product.price || 0))}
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
                        Produto selecionado: {item.product_name} · Valor
                        unitário: {formatMoney(item.unit_price)}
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
                    return (
                      acc +
                      Number(item.quantity || 0) *
                        Number(item.unit_price || 0)
                    );
                  }, 0),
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
  onPrint,
}: {
  column: {
    status: KitchenStatus;
    orders: Order[];
    config: (typeof statusConfig)[keyof typeof statusConfig];
  };
  updatingOrderId: string | null;
  onNextStatus: (orderId: string) => void;
  onCancel: (orderId: string) => void;
  onPrint: (order: Order) => void;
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
                onPrint={() => onPrint(order)}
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
  onPrint,
}: {
  order: Order;
  updatingOrderId: string | null;
  onNextStatus: () => void;
  onCancel: () => void;
  onPrint: () => void;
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
        onPrint={onPrint}
      />
    </div>
  );
}

function KitchenOrderCard({
  order,
  updatingOrderId,
  onNextStatus,
  onCancel,
  onPrint,
  isOverlay = false,
}: {
  order: Order;
  updatingOrderId: string | null;
  onNextStatus: () => void;
  onCancel: () => void;
  onPrint: () => void;
  isOverlay?: boolean;
}) {
  const isUpdating = updatingOrderId === order.id;
  const config = statusConfig[order.kitchen_status as keyof typeof statusConfig];
  const late = isOrderLate(order);
  const veryLate = isOrderVeryLate(order);

  return (
    <div
      className={`rounded-3xl border bg-white p-4 shadow-sm transition hover:shadow-lg dark:bg-neutral-900 ${
        veryLate
          ? "border-red-300 ring-2 ring-red-500/20 dark:border-red-500/40"
          : late
            ? "border-orange-300 ring-2 ring-orange-500/10 dark:border-orange-500/40"
            : "border-neutral-200 dark:border-neutral-800"
      } ${isOverlay ? "w-80 shadow-2xl" : "cursor-grab active:cursor-grabbing"}`}
    >
      <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-neutral-50 px-3 py-2 dark:bg-neutral-950">
        <div className="flex items-center gap-2 text-xs font-medium text-neutral-500 dark:text-neutral-400">
          <GripVertical className="h-4 w-4" />
          Arraste para mover
        </div>

        <div
          className={`flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${
            veryLate
              ? "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400"
              : late
                ? "bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400"
                : "text-neutral-500 dark:text-neutral-400"
          }`}
        >
          <Timer className="h-3.5 w-3.5" />
          {getElapsedTimeLabel(order.created_at)}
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
            Tipo: {getKitchenTypeLabel(order)} · Origem:{" "}
            {getOriginLabel(order.origin)}
          </p>

          <p className="mt-1 text-xs font-semibold text-orange-600 dark:text-orange-400">
            Total: {formatMoney(order.total)}
          </p>
        </div>
      </div>

      {(late || veryLate) && (
        <div
          className={`mt-3 rounded-2xl border p-3 text-xs font-semibold ${
            veryLate
              ? "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
              : "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400"
          }`}
        >
          {veryLate
            ? "Pedido muito atrasado. Priorize este preparo."
            : "Pedido em atenção. Tempo de espera elevado."}
        </div>
      )}

      <div className="mt-4 space-y-2">
        {order.order_items
          .filter(
            (item) => item.send_to_kitchen && item.kitchen_status !== "canceled",
          )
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
            onClick={onPrint}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <Printer className="h-3.5 w-3.5" />
            Via
          </button>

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