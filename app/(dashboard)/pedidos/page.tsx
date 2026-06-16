"use client";

import { toast } from "sonner";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChefHat,
  ClipboardList,
  Clock,
  MessageCircle,
  CreditCard,
  PackageCheck,
  ReceiptText,
  Search,
  Table2,
  Truck,
  XCircle,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { ContentCard } from "@/components/layout/content-card";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";

type OrderOrigin = "counter" | "table" | "delivery" | "whatsapp" | "qr_code";

type OrderStatus =
  | "pending"
  | "open"
  | "confirmed"
  | "in_progress"
  | "ready"
  | "delivered"
  | "finished"
  | "canceled"
  | "closed";

type KitchenStatus =
  | "pending"
  | "preparing"
  | "ready"
  | "delivered"
  | "canceled";

type PaymentStatus = "pending" | "paid" | "partial" | "canceled" | "refunded";

type OrderType = "pickup" | "delivery";

type Payment = {
  payment_method: string;
  amount: number;
};

type OrderItem = {
  id: string;
  product_id: string | null;
  product_name: string | null;
  quantity: number;
  unit_price: number | null;
  price: number | null;
  total: number | null;
  notes: string | null;
  send_to_kitchen: boolean;
  kitchen_status: KitchenStatus;
  canceled?: boolean | null;
};

type Order = {
  id: string;
  order_number: number | null;
  origin: OrderOrigin | null;
  status: OrderStatus;
  kitchen_status: KitchenStatus | null;
  payment_status: PaymentStatus | null;

  order_type: OrderType | null;
  delivery_zip_code: string | null;
  delivery_address: string | null;
  delivery_number: string | null;
  delivery_neighborhood: string | null;
  delivery_complement: string | null;
  delivery_reference: string | null;
  delivery_distance_km: number | null;
  delivery_estimated_time: string | null;
  delivery_rule_id: string | null;

  table_name: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  subtotal: number | null;
  delivery_fee: number | null;
  discount: number | null;
  total: number;
  notes: string | null;
  created_at: string;
  updated_at: string | null;
  order_items: OrderItem[] | null;
  payments: Payment | Payment[] | null;
};

type FilterType =
  | "all"
  | "pending"
  | "active"
  | "kitchen"
  | "ready"
  | "paid"
  | "pending_payment"
  | "canceled";

const originLabels: Record<OrderOrigin, string> = {
  counter: "PDV / Balcão",
  table: "Mesa / Comanda",
  delivery: "Delivery",
  whatsapp: "WhatsApp",
  qr_code: "Cardápio QR Code",
};

const ORDER_ALERT_SOUND_STORAGE_KEY = "menuzi-order-alert-sound-enabled";

function getPayments(order: Order): Payment[] {
  if (!order.payments) return [];

  if (Array.isArray(order.payments)) {
    return order.payments;
  }

  return [order.payments];
}

function getOrderItems(order: Order): OrderItem[] {
  return order.order_items || [];
}

function getActiveItems(order: Order) {
  return getOrderItems(order).filter((item) => !item.canceled);
}

function getKitchenItems(order: Order) {
  return getActiveItems(order).filter(
    (item) => item.send_to_kitchen && item.kitchen_status !== "canceled"
  );
}

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatDistance(value: number | null | undefined) {
  if (value === null || value === undefined) return null;

  return `${Number(value).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} km`;
}

function getPaymentMethodLabel(method: string | null | undefined) {
  if (!method) return "Pendente";

  const methods: Record<string, string> = {
    pix: "Pix",
    money: "Dinheiro",
    debit_card: "Cartão de débito",
    credit_card: "Cartão de crédito",
  };

  return methods[method] || method;
}

function getPaymentSummary(order: Order) {
  const payments = getPayments(order);

  if (order.payment_status === "paid") {
    if (payments.length === 0) return "Pago";

    if (payments.length === 1) {
      return getPaymentMethodLabel(payments[0].payment_method);
    }

    return "Múltiplos pagamentos";
  }

  if (order.payment_status === "partial") return "Parcial";
  if (order.payment_status === "canceled") return "Cancelado";
  if (order.payment_status === "refunded") return "Estornado";

  return "Pendente";
}

function getPaymentTotal(order: Order) {
  return getPayments(order).reduce((acc, payment) => {
    return acc + Number(payment.amount);
  }, 0);
}

function getOriginLabel(origin: OrderOrigin | null) {
  if (!origin) return "Origem não definida";

  return originLabels[origin] || origin;
}

function getOrderTitle(order: Order) {
  if (order.table_name) return order.table_name;
  if (order.customer_name) return order.customer_name;

  if (order.origin && originLabels[order.origin]) {
    return originLabels[order.origin];
  }

  return "Pedido";
}

function getOrderTypeLabel(orderType: OrderType | null) {
  if (orderType === "delivery") return "Delivery";

  return "Retirada";
}

function getOrderTypeClass(orderType: OrderType | null) {
  if (orderType === "delivery") {
    return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400";
  }

  return "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300";
}

function getDeliveryAddressSummary(order: Order) {
  if (order.order_type !== "delivery" || !order.delivery_address) {
    return null;
  }

  const address = `${order.delivery_address}${
    order.delivery_number ? `, ${order.delivery_number}` : ""
  }`;

  const neighborhood = order.delivery_neighborhood
    ? ` · ${order.delivery_neighborhood}`
    : "";

  return `${address}${neighborhood}`;
}

function getDeliveryInfoText(order: Order) {
  if (order.order_type !== "delivery") return null;

  const distance = formatDistance(order.delivery_distance_km);
  const estimatedTime = order.delivery_estimated_time;

  const details = [
    distance ? `Distância: ${distance}` : null,
    estimatedTime ? `Tempo estimado: ${estimatedTime}` : null,
    `Frete: ${formatMoney(order.delivery_fee)}`,
  ].filter(Boolean);

  return details.join(" · ");
}

function getStatusLabel(status: OrderStatus) {
  if (status === "pending") return "Aguardando confirmação";
  if (status === "open") return "Aberto";
  if (status === "confirmed") return "Confirmado";
  if (status === "in_progress") return "Em andamento";
  if (status === "ready") return "Pronto";
  if (status === "delivered") return "Entregue";
  if (status === "finished") return "Finalizado";
  if (status === "closed") return "Fechado";
  if (status === "canceled") return "Cancelado";

  return status;
}

function getStatusClass(status: OrderStatus) {
  if (status === "pending") {
    return "bg-yellow-50 text-yellow-700 ring-1 ring-yellow-200 dark:bg-yellow-500/10 dark:text-yellow-400 dark:ring-yellow-500/20";
  }

  if (status === "confirmed" || status === "open") {
    return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400";
  }

  if (status === "in_progress") {
    return "bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400";
  }

  if (status === "ready") {
    return "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "finished" || status === "closed" || status === "delivered") {
    return "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300";
  }

  if (status === "canceled") {
    return "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400";
  }

  return "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-400";
}

function getKitchenStatusLabel(status: KitchenStatus | null) {
  if (status === "pending") return "Recebido";
  if (status === "preparing") return "Em preparo";
  if (status === "ready") return "Pronto";
  if (status === "delivered") return "Entregue";
  if (status === "canceled") return "Cancelado";

  return "Sem cozinha";
}

function getKitchenStatusClass(status: KitchenStatus | null) {
  if (status === "pending") {
    return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400";
  }

  if (status === "preparing") {
    return "bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400";
  }

  if (status === "ready") {
    return "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "delivered") {
    return "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300";
  }

  if (status === "canceled") {
    return "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400";
  }

  return "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-400";
}

function getPaymentStatusClass(status: PaymentStatus | null) {
  if (status === "paid") {
    return "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "partial") {
    return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400";
  }

  if (status === "canceled" || status === "refunded") {
    return "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400";
  }

  return "bg-yellow-50 text-yellow-700 dark:bg-yellow-500/10 dark:text-yellow-400";
}

function getMainIcon(order: Order) {
  if (order.status === "pending") {
    return <AlertTriangle className="h-5 w-5 text-orange-500" />;
  }

  if (order.status === "canceled") {
    return <XCircle className="h-5 w-5 text-red-500" />;
  }

  if (order.payment_status === "paid") {
    return <CheckCircle2 className="h-5 w-5 text-green-500" />;
  }

  if (order.kitchen_status === "ready") {
    return <PackageCheck className="h-5 w-5 text-green-500" />;
  }

  if (order.kitchen_status === "preparing") {
    return <ChefHat className="h-5 w-5 text-orange-500" />;
  }

  if (order.origin === "table") {
    return <Table2 className="h-5 w-5 text-orange-500" />;
  }

  if (order.order_type === "delivery" || order.origin === "delivery") {
    return <Truck className="h-5 w-5 text-blue-500" />;
  }

  return <Clock className="h-5 w-5 text-orange-500" />;
}

function getNormalizedWhatsAppPhone(order: Order) {
  if (!order.customer_phone) return null;

  const phone = order.customer_phone.replace(/\D/g, "");

  if (!phone) return null;

  return phone.startsWith("55") ? phone : `55${phone}`;
}

function getCustomerFirstName(order: Order) {
  const name = order.customer_name?.trim();

  if (!name) return "";

  return name.split(" ")[0];
}

function getWhatsAppGreeting(order: Order) {
  const firstName = getCustomerFirstName(order);

  return firstName ? `Olá, ${firstName}!` : "Olá!";
}

function getWhatsAppOrderLabel(order: Order) {
  return order.order_number ? `#${order.order_number}` : "";
}

function getWhatsAppDeliverySummary(order: Order) {
  if (order.order_type !== "delivery") return "";

  const address = getDeliveryAddressSummary(order);
  const deliveryInfo = getDeliveryInfoText(order);

  const details = [
    address ? `Endereço: ${address}` : null,
    deliveryInfo || null,
  ].filter(Boolean);

  if (details.length === 0) return "";

  return `\n\n${details.join("\n")}`;
}

function getWhatsAppMessage(order: Order, type: string) {
  const greeting = getWhatsAppGreeting(order);
  const orderLabel = getWhatsAppOrderLabel(order);
  const total = formatMoney(order.total);
  const deliverySummary = getWhatsAppDeliverySummary(order);

  if (type === "received") {
    return `${greeting} ✅

Recebemos seu pedido ${orderLabel}. Nossa equipe já vai conferir as informações e te avisaremos sobre o andamento.

Total do pedido: ${total}${deliverySummary}`;
  }

  if (type === "accepted") {
    return `${greeting} ✅

Seu pedido ${orderLabel} foi aceito e já entrou no fluxo de atendimento.

Obrigado pela preferência!`;
  }

  if (type === "preparing") {
    return `${greeting} 👨‍🍳

Seu pedido ${orderLabel} já está sendo preparado pela nossa cozinha.`;
  }

  if (type === "ready") {
    return `${greeting} ✅

Seu pedido ${orderLabel} está pronto!${
      order.order_type === "delivery"
        ? " Em breve ele seguirá para entrega."
        : " Você já pode retirar no balcão."
    }`;
  }

  if (type === "out_for_delivery") {
    return `${greeting} 🛵

Seu pedido ${orderLabel} saiu para entrega e está indo até você.${deliverySummary}`;
  }

  if (type === "finished") {
    return `${greeting} ✅

Seu pedido ${orderLabel} foi finalizado. Muito obrigado pela preferência!`;
  }

  if (type === "payment_pending") {
    return `${greeting} 💳

Seu pedido ${orderLabel} ainda está com pagamento pendente.

Valor: ${total}

Qualquer dúvida, estamos à disposição.`;
  }

  return `${greeting}! Estamos falando sobre seu pedido ${orderLabel}.`;
}

function getWhatsAppMessageOptions(order: Order) {
  return [
    { label: "Pedido recebido", type: "received" },
    { label: "Pedido aceito", type: "accepted" },
    { label: "Em preparo", type: "preparing" },
    { label: "Pedido pronto", type: "ready" },
    ...(order.order_type === "delivery"
      ? [{ label: "Saiu para entrega", type: "out_for_delivery" }]
      : []),
    { label: "Pedido finalizado", type: "finished" },
    { label: "Pagamento pendente", type: "payment_pending" },
  ];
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

const filters: {
  label: string;
  value: FilterType;
}[] = [
  { label: "Todos", value: "all" },
  { label: "Aguardando confirmação", value: "pending" },
  { label: "Ativos", value: "active" },
  { label: "Na cozinha", value: "kitchen" },
  { label: "Prontos", value: "ready" },
  { label: "Pagos", value: "paid" },
  { label: "Pagamento pendente", value: "pending_payment" },
  { label: "Cancelados", value: "canceled" },
];

export default function PedidosPage() {
  const supabase = useMemo(() => createClient(), []);
  const realtimeId = useId().replaceAll(":", "");

  const audioContextRef = useRef<AudioContext | null>(null);
  const soundEnabledRef = useRef(true);
  const audioUnlockedRef = useRef(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [newOrderNotice, setNewOrderNotice] = useState<{
    orderNumber: number | null;
    customerName: string | null;
  } | null>(null);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [openWhatsAppOrderId, setOpenWhatsAppOrderId] = useState<string | null>(
    null
  );
  const [filter, setFilter] = useState<FilterType>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchCompanyId = useCallback(async () => {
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

  const fetchOrders = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("orders")
        .select(
          `
          id,
          order_number,
          origin,
          status,
          kitchen_status,
          payment_status,
          order_type,
          delivery_zip_code,
          delivery_address,
          delivery_number,
          delivery_neighborhood,
          delivery_complement,
          delivery_reference,
          delivery_distance_km,
          delivery_estimated_time,
          delivery_rule_id,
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
            product_id,
            product_name,
            quantity,
            unit_price,
            price,
            total,
            notes,
            send_to_kitchen,
            kitchen_status,
            canceled
          ),
          payments (
            payment_method,
            amount
          )
        `
        )
        .eq("company_id", currentCompanyId)
        .order("created_at", { ascending: false });

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as unknown as Order[];
    },
    [supabase]
  );

  const loadOrders = useCallback(
    async (currentCompanyId?: string) => {
      setLoading(true);

      const selectedCompanyId =
        currentCompanyId || companyId || (await fetchCompanyId());

      if (!selectedCompanyId) {
        toast.error("Empresa não encontrada.");
        setLoading(false);
        return;
      }

      const ordersData = await fetchOrders(selectedCompanyId);

      setOrders(ordersData);
      setLoading(false);
    },
    [companyId, fetchCompanyId, fetchOrders]
  );

  const loadInitialData = useCallback(async () => {
    setLoading(true);

    const currentCompanyId = await fetchCompanyId();

    if (!currentCompanyId) {
      toast.error("Empresa não encontrada.");
      setLoading(false);
      return;
    }

    const ordersData = await fetchOrders(currentCompanyId);

    setCompanyId(currentCompanyId);
    setOrders(ordersData);
    setLoading(false);
  }, [fetchCompanyId, fetchOrders]);

  const deductOrderStock = useCallback(async (order: Order) => {
    try {
      const response = await fetch("/api/stock/deduct-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId: order.id,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        if (result?.insufficientItems?.length > 0) {
          const firstItem = result.insufficientItems[0];

          toast.warning(
            firstItem?.message ||
              "Pedido aceito, mas não foi possível baixar o estoque por falta de insumo."
          );

          return;
        }

        toast.warning(
          result?.error ||
            "Pedido aceito, mas não foi possível baixar o estoque automaticamente."
        );

        return;
      }

      if (result?.alreadyDeducted || result?.skipped) {
        return;
      }

      if (result?.success) {
        toast.success("Estoque baixado automaticamente.");
      }
    } catch {
      toast.warning(
        "Pedido aceito, mas ocorreu um erro ao baixar o estoque automaticamente."
      );
    }
  }, []);

  async function handleAcceptOrder(order: Order) {
    const { error: orderError } = await supabase
      .from("orders")
      .update({
        status: "confirmed",
        kitchen_status: "pending",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (orderError) {
      toast.error(orderError.message);
      return;
    }

    const { error: itemsError } = await supabase
      .from("order_items")
      .update({
        send_to_kitchen: true,
        kitchen_status: "pending",
      })
      .eq("order_id", order.id)
      .eq("canceled", false);

    if (itemsError) {
      toast.error(itemsError.message);
      return;
    }

    await deductOrderStock(order);

    toast.success(`Pedido #${order.order_number || ""} aceito com sucesso!`);

    await loadOrders();
  }

  async function handleRejectOrder(order: Order) {
    const { error: orderError } = await supabase
      .from("orders")
      .update({
        status: "canceled",
        kitchen_status: "canceled",
        payment_status: "canceled",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (orderError) {
      toast.error(orderError.message);
      return;
    }

    const { error: itemsError } = await supabase
      .from("order_items")
      .update({
        canceled: true,
        kitchen_status: "canceled",
      })
      .eq("order_id", order.id);

    if (itemsError) {
      toast.error(itemsError.message);
      return;
    }

    toast.success(`Pedido #${order.order_number || ""} recusado.`);

    await loadOrders();
  }

  async function handleQuickStatusChange(
    order: Order,
    nextStatus: OrderStatus,
    nextKitchenStatus: KitchenStatus
  ) {
    const { error: orderError } = await supabase
      .from("orders")
      .update({
        status: nextStatus,
        kitchen_status: nextKitchenStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (orderError) {
      toast.error(orderError.message);
      return;
    }

    const { error: itemsError } = await supabase
      .from("order_items")
      .update({
        kitchen_status: nextKitchenStatus,
      })
      .eq("order_id", order.id)
      .eq("canceled", false)
      .eq("send_to_kitchen", true);

    if (itemsError) {
      toast.error(itemsError.message);
      return;
    }

    toast.success(`Pedido #${order.order_number || ""} atualizado.`);

    await loadOrders();
  }

  async function handleMarkOrderAsPaid(order: Order) {
    const { error } = await supabase
      .from("orders")
      .update({
        payment_status: "paid",
        status: order.status === "canceled" ? order.status : "closed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(`Pedido #${order.order_number || ""} marcado como pago.`);

    await loadOrders();
  }

  function handleOpenOrderWhatsApp(order: Order, messageType: string) {
    const normalizedPhone = getNormalizedWhatsAppPhone(order);

    if (!normalizedPhone) {
      toast.warning("Telefone do cliente não informado neste pedido.");
      return;
    }

    const message = getWhatsAppMessage(order, messageType);
    const url = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(
      message
    )}`;

    window.open(url, "_blank", "noopener,noreferrer");
    setOpenWhatsAppOrderId(null);
  }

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
      // Mantém silencioso caso o navegador bloqueie áudio.
    }
  }, [getAudioContext]);

  const toggleNewOrderSound = useCallback(() => {
    const nextValue = !soundEnabledRef.current;

    soundEnabledRef.current = nextValue;
    setSoundEnabled(nextValue);

    window.localStorage.setItem(
      ORDER_ALERT_SOUND_STORAGE_KEY,
      nextValue ? "true" : "false"
    );

    if (!nextValue) {
      toast.info("Alerta sonoro de pedidos desligado.");
      return;
    }

    const audioContext = getAudioContext();

    if (!audioContext) {
      toast.error("Não foi possível ativar o som neste navegador.");
      return;
    }

    playAlertPattern(audioContext);
    toast.success("Alerta sonoro de pedidos ativado!");
  }, [getAudioContext]);

  const unlockOrderAlertSound = useCallback(() => {
    if (!soundEnabledRef.current || audioUnlockedRef.current) return;

    getAudioContext();
  }, [getAudioContext]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const storedPreference = window.localStorage.getItem(
        ORDER_ALERT_SOUND_STORAGE_KEY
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
      void loadInitialData();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadInitialData]);

  useEffect(() => {
    if (!companyId) return;

    let active = true;

    const channel = supabase
      .channel(`orders-realtime-${companyId}-${realtimeId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
          filter: `company_id=eq.${companyId}`,
        },
        async (payload) => {
          if (!active) return;

          const newOrder = payload.new as {
            id: string;
            order_number: number | null;
            origin: OrderOrigin | null;
            status: OrderStatus;
            customer_name: string | null;
          };

          if (newOrder.status === "pending" || newOrder.origin === "qr_code") {
            playNewOrderSound();

            setNewOrderNotice({
              orderNumber: newOrder.order_number,
              customerName: newOrder.customer_name,
            });

            toast.success(
              newOrder.order_number
                ? `Novo pedido #${newOrder.order_number} recebido!`
                : "Novo pedido recebido!"
            );

            setFilter("pending");
          }

          await loadOrders(companyId);
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [companyId, loadOrders, playNewOrderSound, realtimeId, supabase]);

  const pendingOrdersCount = useMemo(() => {
    return orders.filter((order) => order.status === "pending").length;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "pending" && order.status === "pending") ||
        (filter === "active" &&
          order.status !== "finished" &&
          order.status !== "closed" &&
          order.status !== "canceled") ||
        (filter === "kitchen" &&
          order.kitchen_status !== "delivered" &&
          order.kitchen_status !== "canceled" &&
          getKitchenItems(order).length > 0) ||
        (filter === "ready" && order.kitchen_status === "ready") ||
        (filter === "paid" && order.payment_status === "paid") ||
        (filter === "pending_payment" &&
          order.payment_status !== "paid" &&
          order.status !== "canceled") ||
        (filter === "canceled" && order.status === "canceled");

      if (!matchesFilter) return false;

      if (!normalizedSearch) return true;

      const orderNumber = String(order.order_number || "");
      const title = getOrderTitle(order).toLowerCase();
      const origin = getOriginLabel(order.origin).toLowerCase();
      const orderType = getOrderTypeLabel(order.order_type).toLowerCase();
      const customerName = order.customer_name?.toLowerCase() || "";
      const customerPhone = order.customer_phone?.toLowerCase() || "";
      const deliveryAddress =
        getDeliveryAddressSummary(order)?.toLowerCase() || "";
      const deliveryInfo = getDeliveryInfoText(order)?.toLowerCase() || "";

      const itemMatch = getOrderItems(order).some((item) =>
        item.product_name?.toLowerCase().includes(normalizedSearch)
      );

      return (
        orderNumber.includes(normalizedSearch) ||
        title.includes(normalizedSearch) ||
        origin.includes(normalizedSearch) ||
        orderType.includes(normalizedSearch) ||
        customerName.includes(normalizedSearch) ||
        customerPhone.includes(normalizedSearch) ||
        deliveryAddress.includes(normalizedSearch) ||
        deliveryInfo.includes(normalizedSearch) ||
        itemMatch
      );
    });
  }, [orders, filter, search]);

  const stats = useMemo(() => {
    const active = orders.filter(
      (order) =>
        order.status !== "finished" &&
        order.status !== "closed" &&
        order.status !== "canceled"
    ).length;

    const inKitchen = orders.filter(
      (order) =>
        order.kitchen_status !== "delivered" &&
        order.kitchen_status !== "canceled" &&
        getKitchenItems(order).length > 0
    ).length;

    const paid = orders.filter(
      (order) => order.payment_status === "paid"
    ).length;

    const pendingPayment = orders.filter(
      (order) => order.payment_status !== "paid" && order.status !== "canceled"
    ).length;

    return {
      active,
      inKitchen,
      paid,
      pendingPayment,
    };
  }, [orders]);

  return (
    <div>
      <PageHeader
        title="Pedidos"
        description="Acompanhe pedidos do PDV, mesas, delivery, WhatsApp, QR Code, cozinha e pagamentos em um só lugar."
      />

      {newOrderNotice && (
        <div className="mb-6 rounded-3xl border border-green-200 bg-green-50 p-5 dark:border-green-500/20 dark:bg-green-500/10">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="flex items-center gap-2 text-sm font-bold text-green-700 dark:text-green-400">
                <BellRing className="h-4 w-4" />
                Novo pedido recebido
              </p>

              <p className="mt-1 text-sm text-green-700/80 dark:text-green-300">
                {newOrderNotice.orderNumber
                  ? `Pedido #${newOrderNotice.orderNumber}`
                  : "Um novo pedido"}{" "}
                {newOrderNotice.customerName
                  ? `de ${newOrderNotice.customerName}`
                  : "foi enviado pelo cardápio digital"}
                .
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setFilter("pending");
                setNewOrderNotice(null);
              }}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700"
            >
              Ver pedido
            </button>
          </div>
        </div>
      )}

      {pendingOrdersCount > 0 && (
        <div className="mb-6 rounded-3xl border border-orange-200 bg-orange-50 p-5 dark:border-orange-500/20 dark:bg-orange-500/10">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="flex items-center gap-2 text-sm font-bold text-orange-700 dark:text-orange-400">
                <AlertTriangle className="h-4 w-4" />
                {pendingOrdersCount} pedido(s) aguardando confirmação
              </p>

              <p className="mt-1 text-sm text-orange-700/80 dark:text-orange-300">
                Novos pedidos enviados pelo cardápio digital precisam ser
                aceitos antes de ir para a cozinha.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setFilter("pending")}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              Ver pendentes
            </button>
          </div>
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                Ativos
              </p>

              <h2 className="mt-3 text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                {loading ? "..." : stats.active}
              </h2>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/10">
              <ClipboardList className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                Na cozinha
              </p>

              <h2 className="mt-3 text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                {loading ? "..." : stats.inKitchen}
              </h2>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-500/10">
              <ChefHat className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                Pagos
              </p>

              <h2 className="mt-3 text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                {loading ? "..." : stats.paid}
              </h2>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 dark:bg-green-500/10">
              <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                Pendentes
              </p>

              <h2 className="mt-3 text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                {loading ? "..." : stats.pendingPayment}
              </h2>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-yellow-50 dark:bg-yellow-500/10">
              <CreditCard className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
            </div>
          </div>
        </div>
      </div>

      <div className="mb-6 flex flex-col gap-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-2">
            {filters.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setFilter(item.value)}
                className={`inline-flex items-center rounded-xl px-4 py-2 text-sm font-medium transition ${
                  filter === item.value
                    ? "bg-orange-500 text-white"
                    : item.value === "pending" && pendingOrdersCount > 0
                      ? "border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
                      : "border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-50"
                }`}
              >
                {item.label}

                {item.value === "pending" && pendingOrdersCount > 0 && (
                  <span
                    className={`ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                      filter === item.value
                        ? "bg-white text-orange-600"
                        : "bg-orange-500 text-white"
                    }`}
                  >
                    {pendingOrdersCount}
                  </span>
                )}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleNewOrderSound}
            title={
              soundEnabled
                ? "Alerta sonoro de pedidos ativado"
                : "Ativar alerta sonoro de pedidos"
            }
            className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition ${
              soundEnabled
                ? "border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400"
                : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-50"
            }`}
          >
            <BellRing className="h-4 w-4" />
            {soundEnabled ? "Alerta ativo" : "Ativar alerta"}
          </button>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-neutral-300 bg-white px-3 py-2 dark:border-neutral-700 dark:bg-neutral-950">
          <Search className="h-4 w-4 text-neutral-400" />

          <input
            type="text"
            placeholder="Buscar por número, cliente, origem, telefone, endereço, frete ou item..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50 dark:placeholder:text-neutral-500"
          />
        </div>
      </div>

      <ContentCard
        title="Central de pedidos"
        description="Lista de pedidos registrados no sistema com status operacional, cozinha e pagamento."
      >
        {filteredOrders.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Nenhum pedido encontrado"
            description="Os pedidos aparecerão aqui conforme o atendimento acontecer."
          />
        ) : (
          <div className="space-y-3">
            {filteredOrders.map((order) => {
              const paymentDetails = getPayments(order)
                .map((payment) => getPaymentMethodLabel(payment.payment_method))
                .join(" + ");

              const paymentTotal = getPaymentTotal(order);
              const items = getOrderItems(order);
              const kitchenItems = getKitchenItems(order);
              const isPendingOrder = order.status === "pending";
              const canUseQuickActions =
                order.status !== "pending" &&
                order.status !== "canceled" &&
                order.status !== "closed" &&
                order.status !== "finished" &&
                order.status !== "delivered";
              const deliveryAddressSummary = getDeliveryAddressSummary(order);
              const deliveryInfoText = getDeliveryInfoText(order);

              return (
                <div
                  key={order.id}
                  className={`relative overflow-hidden rounded-2xl border p-4 transition ${
                    isPendingOrder
                      ? "border-orange-200 bg-orange-50/70 shadow-sm dark:border-orange-500/20 dark:bg-orange-500/10"
                      : "border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950"
                  }`}
                >
                  {isPendingOrder && (
                    <div className="absolute right-0 top-0 h-24 w-24 rounded-bl-full bg-orange-500/10" />
                  )}

                  <div className="relative flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ${
                          isPendingOrder
                            ? "bg-white ring-orange-200 dark:bg-neutral-950 dark:ring-orange-500/20"
                            : "bg-white ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800"
                        }`}
                      >
                        {getMainIcon(order)}
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">
                            Pedido #{order.order_number || "-"} ·{" "}
                            {getOrderTitle(order)}
                          </h3>

                          {isPendingOrder && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow-sm shadow-orange-500/20">
                              Novo pedido
                            </span>
                          )}

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${getStatusClass(
                              order.status
                            )}`}
                          >
                            {getStatusLabel(order.status)}
                          </span>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${getOrderTypeClass(
                              order.order_type
                            )}`}
                          >
                            {getOrderTypeLabel(order.order_type)}
                          </span>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${getKitchenStatusClass(
                              order.kitchen_status
                            )}`}
                          >
                            Cozinha:{" "}
                            {getKitchenStatusLabel(order.kitchen_status)}
                          </span>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${getPaymentStatusClass(
                              order.payment_status
                            )}`}
                          >
                            Pagamento: {getPaymentSummary(order)}
                          </span>
                        </div>

                        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                          Origem: {getOriginLabel(order.origin)}
                          {order.customer_phone
                            ? ` · Tel: ${order.customer_phone}`
                            : ""}
                        </p>

                        {deliveryAddressSummary && (
                          <p className="mt-1 text-sm text-blue-600 dark:text-blue-400">
                            Entrega: {deliveryAddressSummary}
                          </p>
                        )}

                        {deliveryInfoText && (
                          <p className="mt-1 text-sm text-blue-600 dark:text-blue-400">
                            {deliveryInfoText}
                          </p>
                        )}

                        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                          Criado em{" "}
                          {new Date(order.created_at).toLocaleDateString(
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

                        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                          Itens: {items.length} · Itens na cozinha:{" "}
                          {kitchenItems.length}
                        </p>

                        {paymentDetails && (
                          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                            Pagamento: {paymentDetails}
                          </p>
                        )}

                        {paymentTotal > 0 && (
                          <p className="mt-1 text-xs text-green-600 dark:text-green-400">
                            Recebido: {formatMoney(paymentTotal)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 xl:items-end">
                      <div className="text-left xl:text-right">
                        {order.order_type === "delivery" && (
                          <div className="mb-2 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 dark:border-blue-500/20 dark:bg-blue-500/10">
                            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                              Subtotal: {formatMoney(order.subtotal)}
                            </p>

                            <p className="mt-1 text-xs font-medium text-blue-700 dark:text-blue-400">
                              Frete: {formatMoney(order.delivery_fee)}
                            </p>
                          </div>
                        )}

                        <p className="text-xl font-bold text-orange-600 dark:text-orange-400">
                          {formatMoney(order.total)}
                        </p>
                      </div>

                      {isPendingOrder && (
                        <div className="w-full rounded-2xl border border-orange-200 bg-white p-3 dark:border-orange-500/20 dark:bg-neutral-950 xl:w-72">
                          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-orange-600 dark:text-orange-400">
                            Aguardando ação do restaurante
                          </p>

                          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
                            <button
                              type="button"
                              onClick={() => handleAcceptOrder(order)}
                              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700"
                            >
                              Aceitar pedido
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRejectOrder(order)}
                              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20"
                            >
                              Recusar
                            </button>
                          </div>
                        </div>
                      )}

                      {canUseQuickActions && (
                        <div className="grid w-full gap-2 sm:grid-cols-2 xl:w-72 xl:grid-cols-1">
                          {(order.status === "confirmed" ||
                            order.status === "open") && (
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickStatusChange(
                                  order,
                                  "in_progress",
                                  "preparing"
                                )
                              }
                              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
                            >
                              Preparar
                            </button>
                          )}

                          {order.status === "in_progress" && (
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickStatusChange(order, "ready", "ready")
                              }
                              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50 px-3 text-xs font-semibold text-green-700 transition hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
                            >
                              Marcar pronto
                            </button>
                          )}

                          {order.status === "ready" && (
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickStatusChange(
                                  order,
                                  order.order_type === "delivery"
                                    ? "delivered"
                                    : "finished",
                                  "delivered"
                                )
                              }
                              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                            >
                              {order.order_type === "delivery"
                                ? "Marcar entregue"
                                : "Finalizar"}
                            </button>
                          )}

                          {order.payment_status !== "paid" && (
                            <button
                              type="button"
                              onClick={() => handleMarkOrderAsPaid(order)}
                              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-green-600 px-3 text-xs font-semibold text-white transition hover:bg-green-700"
                            >
                              Marcar pago
                            </button>
                          )}
                        </div>
                      )}

                      {order.customer_phone && (
                        <div className="relative w-full xl:w-72">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenWhatsAppOrderId((currentOrderId) =>
                                currentOrderId === order.id ? null : order.id
                              )
                            }
                            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 text-sm font-semibold text-green-700 transition hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
                          >
                            <MessageCircle className="h-4 w-4" />
                            WhatsApp
                            <span className="text-xs">▾</span>
                          </button>

                          {openWhatsAppOrderId === order.id && (
                            <div className="mt-2 overflow-hidden rounded-2xl border border-green-200 bg-white p-2 shadow-lg shadow-green-950/5 dark:border-green-500/20 dark:bg-neutral-950 dark:shadow-black/20">
                              {getWhatsAppMessageOptions(order).map(
                                (option) => (
                                  <button
                                    key={option.type}
                                    type="button"
                                    onClick={() =>
                                      handleOpenOrderWhatsApp(
                                        order,
                                        option.type
                                      )
                                    }
                                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-neutral-700 transition hover:bg-green-50 hover:text-green-700 dark:text-neutral-300 dark:hover:bg-green-500/10 dark:hover:text-green-400"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
                                    {option.label}
                                  </button>
                                )
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      <Link
                        href={`/pedidos/${order.id}`}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                      >
                        <ReceiptText className="h-4 w-4" />
                        Ver detalhes
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ContentCard>
    </div>
  );
}