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
  ChevronDown,
  ChefHat,
  ClipboardList,
  Clock,
  CreditCard,
  PackageCheck,
  Printer,
  ReceiptText,
  Search,
  Table2,
  Truck,
  XCircle,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { EmptyState } from "@/components/layout/empty-state";
import {
  openKitchenOrderPrintWindow,
  printKitchenOrderTicket,
  writeKitchenOrderPrintError,
  type CompanyReceiptData,
  type OrderPrintVia,
} from "@/lib/print-kitchen-ticket";

type KitchenRoutingItem = {
  id: string;
  product_id: string | null;
  products:
    | {
        send_to_kitchen: boolean | null;
      }
    | {
        send_to_kitchen: boolean | null;
      }[]
    | null;
};

type OrderOrigin = "counter" | "table" | "delivery" | "whatsapp" | "qr_code";

type OrderStatus =
  | "pending"
  | "open"
  | "confirmed"
  | "in_progress"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "finished"
  | "canceled"
  | "closed";

type KitchenStatus =
  | "pending"
  | "preparing"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "canceled";

type PaymentStatus = "pending" | "paid" | "partial" | "canceled" | "refunded";

type OrderType = "pickup" | "delivery";

type WhatsAppOrderEventType = "order_accepted" | "order_out_for_delivery";

type WhatsAppNotificationResponse = {
  success?: boolean;
  sent?: boolean;
  skipped?: boolean;
  reason?: string;
  error?: string;
};

type Payment = {
  payment_method: string;
  amount: number;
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
  order_item_options: OrderItemOption[] | null;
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
  requested_payment_method: string | null;
  cash_change_for: number | null;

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
    (item) => item.send_to_kitchen && item.kitchen_status !== "canceled",
  );
}


function normalizeGeneratedNotesText(value: string | null | undefined) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\s*:\s*/g, ":")
    .trim();
}

function getGeneratedOptionNotePrefixes(item: OrderItem) {
  const optionGroups = (item.order_item_options || [])
    .map((option) => option.group_name || "Acréscimos")
    .filter(Boolean)
    .map((groupName) => normalizeGeneratedNotesText(groupName));

  return Array.from(
    new Set([
      ...optionGroups,
      "acrescimos",
      "adicionais",
      "adicional",
      "complemento",
      "complementos",
      "opcoes",
      "opcao",
      "tamanho",
      "sabores",
      "borda",
    ]),
  );
}

function getOptionsNotesSummary(item: OrderItem) {
  const options = item.order_item_options || [];

  if (options.length === 0) return "";

  const groupedOptions = options.reduce<Record<string, string[]>>(
    (acc, option) => {
      const groupName = option.group_name || "Acréscimos";

      if (!acc[groupName]) {
        acc[groupName] = [];
      }

      acc[groupName].push(
        `${option.option_name}${
          Number(option.price_delta || 0) > 0
            ? ` + ${formatMoney(option.price_delta)}`
            : ""
        }`,
      );

      return acc;
    },
    {},
  );

  return Object.entries(groupedOptions)
    .map(([groupName, optionNames]) => {
      return `${groupName}: ${optionNames.join(", ")}`;
    })
    .join(" | ");
}

function isGeneratedOptionNoteLine(line: string, item: OrderItem) {
  const options = item.order_item_options || [];

  if (options.length === 0) {
    return false;
  }

  const normalizedLine = normalizeGeneratedNotesText(line);
  const normalizedSummary = normalizeGeneratedNotesText(
    getOptionsNotesSummary(item),
  );

  if (!normalizedLine) {
    return true;
  }

  if (normalizedSummary && normalizedLine === normalizedSummary) {
    return true;
  }

  return getGeneratedOptionNotePrefixes(item).some((prefix) => {
    return normalizedLine.startsWith(`${prefix}:`);
  });
}

function getCleanItemNotes(item: OrderItem) {
  if (!item.notes) return null;

  const cleanedNotes = item.notes
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !isGeneratedOptionNoteLine(line, item))
    .join("\n");

  return cleanedNotes || null;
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


function getRequestedPaymentDetails(order: Order) {
  if (order.order_type !== "delivery" || !order.requested_payment_method) {
    return null;
  }

  const methodLabel = getPaymentMethodLabel(order.requested_payment_method);

  if (order.requested_payment_method !== "money") {
    return `Pagamento na entrega: ${methodLabel}`;
  }

  if (Number(order.cash_change_for || 0) > 0) {
    return `Pagamento na entrega: Dinheiro · Troco para ${formatMoney(
      order.cash_change_for,
    )}`;
  }

  return "Pagamento na entrega: Dinheiro · Sem troco informado";
}

function canMarkOutForDelivery(order: Order) {
  return order.order_type === "delivery" && order.status === "ready";
}

function canStartOrderPreparation(order: Order) {
  if (
    order.status === "pending" ||
    order.status === "ready" ||
    order.status === "out_for_delivery" ||
    order.status === "delivered" ||
    order.status === "finished" ||
    order.status === "closed" ||
    order.status === "canceled"
  ) {
    return false;
  }

  return (
    order.status === "confirmed" ||
    order.status === "open" ||
    order.kitchen_status === "pending"
  );
}

function canMarkOrderReady(order: Order) {
  if (
    order.status === "pending" ||
    order.status === "ready" ||
    order.status === "out_for_delivery" ||
    order.status === "delivered" ||
    order.status === "finished" ||
    order.status === "closed" ||
    order.status === "canceled"
  ) {
    return false;
  }

  return order.status === "in_progress" || order.kitchen_status === "preparing";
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
  if (status === "out_for_delivery") return "Saiu para entrega";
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

  if (status === "out_for_delivery") {
    return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400";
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
  if (status === "out_for_delivery") return "Saiu para entrega";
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

  if (status === "out_for_delivery") {
    return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400";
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

  if (order.status === "out_for_delivery") {
    return <Truck className="h-5 w-5 text-blue-500" />;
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

const ORDER_SELECT_QUERY = `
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
  requested_payment_method,
  cash_change_for,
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
    canceled,
    order_item_options (
      id,
      group_name,
      option_name,
      price_delta,
      quantity
    )
  ),
  payments (
    payment_method,
    amount
  )
`;


function getPrintViaLabel(via: OrderPrintVia) {
  if (via === "delivery") return "via do entregador";
  if (via === "customer") return "via do cliente";

  return "via da cozinha";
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
  const [companyReceiptData, setCompanyReceiptData] =
    useState<CompanyReceiptData | null>(null);
  const [newOrderNotice, setNewOrderNotice] = useState<{
    orderNumber: number | null;
    customerName: string | null;
  } | null>(null);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [acceptingOrderId, setAcceptingOrderId] = useState<string | null>(null);
  const [deliveryActionLoadingId, setDeliveryActionLoadingId] = useState<
    string | null
  >(null);
  const [statusActionLoadingId, setStatusActionLoadingId] = useState<
    string | null
  >(null);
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

  const fetchCompanyReceiptData = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("companies")
        .select(
          `
          name,
          logo_url,
          address,
          number,
          neighborhood,
          city,
          state,
          zip_code,
          whatsapp,
          receipt_trade_name,
          receipt_document,
          receipt_address,
          receipt_phone,
          receipt_footer_message
        `,
        )
        .eq("id", currentCompanyId)
        .maybeSingle();

      if (error) {
        toast.warning("Não foi possível carregar as configurações do recibo.");
        return null;
      }

      return (data || null) as CompanyReceiptData | null;
    },
    [supabase],
  );

  const fetchOrders = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("orders")
        .select(ORDER_SELECT_QUERY)
        .eq("company_id", currentCompanyId)
        .order("created_at", { ascending: false });

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as unknown as Order[];
    },
    [supabase],
  );

  const fetchOrderById = useCallback(
    async (orderId: string) => {
      const { data, error } = await supabase
        .from("orders")
        .select(ORDER_SELECT_QUERY)
        .eq("id", orderId)
        .maybeSingle();

      if (error) {
        toast.warning(
          "Pedido aceito, mas não foi possível carregar os dados atualizados para impressão.",
        );
        return null;
      }

      return (data || null) as unknown as Order | null;
    },
    [supabase],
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
    [companyId, fetchCompanyId, fetchOrders],
  );

  const loadInitialData = useCallback(async () => {
    setLoading(true);

    const currentCompanyId = await fetchCompanyId();

    if (!currentCompanyId) {
      toast.error("Empresa não encontrada.");
      setLoading(false);
      return;
    }

    const [ordersData, receiptData] = await Promise.all([
      fetchOrders(currentCompanyId),
      fetchCompanyReceiptData(currentCompanyId),
    ]);

    setCompanyId(currentCompanyId);
    setCompanyReceiptData(receiptData);
    setOrders(ordersData);
    setLoading(false);
  }, [fetchCompanyId, fetchCompanyReceiptData, fetchOrders]);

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
              "Pedido aceito, mas não foi possível baixar o estoque por falta de insumo.",
          );

          return;
        }

        toast.warning(
          result?.error ||
            "Pedido aceito, mas não foi possível baixar o estoque automaticamente.",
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
        "Pedido aceito, mas ocorreu um erro ao baixar o estoque automaticamente.",
      );
    }
  }, []);

  async function sendOrderWhatsAppNotification(
    orderId: string,
    eventType: WhatsAppOrderEventType,
  ) {
    try {
      const response = await fetch("/api/whatsapp/send-order-notification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId,
          eventType,
        }),
      });

      const result = (await response.json()) as WhatsAppNotificationResponse;

      if (!response.ok) {
        toast.warning(
          result.error ||
            "Pedido atualizado, mas o WhatsApp automático não foi enviado.",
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
        "Pedido atualizado, mas ocorreu um erro ao enviar WhatsApp automático.",
      );
    }
  }

  function handlePrintOrderVia(order: Order, via: OrderPrintVia) {
    const printed = printKitchenOrderTicket(order, {
      type: via,
      company: companyReceiptData,
    });

    if (!printed) {
      toast.error(`Não foi possível abrir a ${getPrintViaLabel(via)}.`);
    }
  }

  function getKitchenRoutingValue(item: KitchenRoutingItem) {
  if (!item.product_id) return true;

  if (!item.products) return true;

  if (Array.isArray(item.products)) {
    return item.products[0]?.send_to_kitchen ?? true;
  }

  return item.products.send_to_kitchen ?? true;
}

  async function syncOrderItemsKitchenRouting(orderId: string) {
  const { data, error } = await supabase
    .from("order_items")
    .select(
      `
      id,
      product_id,
      products:product_id (
        send_to_kitchen
      )
    `,
    )
    .eq("order_id", orderId)
    .eq("canceled", false);

  if (error) {
    return {
      success: false,
      error: error.message,
    };
  }

  const items = (data || []) as unknown as KitchenRoutingItem[];

  const kitchenItemIds = items
    .filter((item) => getKitchenRoutingValue(item))
    .map((item) => item.id);

  const nonKitchenItemIds = items
    .filter((item) => !getKitchenRoutingValue(item))
    .map((item) => item.id);

  if (kitchenItemIds.length > 0) {
    const { error: kitchenItemsError } = await supabase
      .from("order_items")
      .update({
        send_to_kitchen: true,
        kitchen_status: "pending",
      })
      .in("id", kitchenItemIds);

    if (kitchenItemsError) {
      return {
        success: false,
        error: kitchenItemsError.message,
      };
    }
  }

  if (nonKitchenItemIds.length > 0) {
    const { error: nonKitchenItemsError } = await supabase
      .from("order_items")
      .update({
        send_to_kitchen: false,
      })
      .in("id", nonKitchenItemIds);

    if (nonKitchenItemsError) {
      return {
        success: false,
        error: nonKitchenItemsError.message,
      };
    }
  }

  return {
    success: true,
    error: null,
  };
}

  async function handleAcceptOrder(order: Order) {
    const printWindow = openKitchenOrderPrintWindow(order.order_number);

    if (!printWindow) {
      toast.warning(
        "O navegador bloqueou a guia de impressão. O pedido será aceito normalmente.",
      );
    }

    setAcceptingOrderId(order.id);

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
      writeKitchenOrderPrintError(printWindow, orderError.message);
      setAcceptingOrderId(null);
      return;
    }

    const kitchenRoutingResult = await syncOrderItemsKitchenRouting(order.id);

    if (!kitchenRoutingResult.success) {
      toast.error(
        kitchenRoutingResult.error ||
          "Não foi possível preparar os itens para a cozinha.",
      );
      writeKitchenOrderPrintError(
        printWindow,
        kitchenRoutingResult.error ||
          "Não foi possível preparar os itens para a cozinha.",
      );
      setAcceptingOrderId(null);
      return;
    }

    await deductOrderStock(order);

    const orderForPrint = await fetchOrderById(order.id);
    const printed = printKitchenOrderTicket(orderForPrint || order, {
      targetWindow: printWindow,
      type: "kitchen",
      company: companyReceiptData,
    });

    if (!printed && printWindow) {
      writeKitchenOrderPrintError(
        printWindow,
        "Não foi possível abrir a via da cozinha.",
      );
    }

    await loadOrders();

    toast.success(`Pedido #${order.order_number || ""} aceito com sucesso!`);

    void sendOrderWhatsAppNotification(order.id, "order_accepted");

    setAcceptingOrderId(null);
  }

  async function handleUpdateOrderOperationalStatus(
    order: Order,
    nextStatus: "in_progress" | "ready",
  ) {
    const nextKitchenStatus: KitchenStatus =
      nextStatus === "in_progress" ? "preparing" : "ready";

    const statusLabel =
      nextStatus === "in_progress" ? "em preparo" : "pronto";

    setStatusActionLoadingId(order.id);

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
      setStatusActionLoadingId(null);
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
      setStatusActionLoadingId(null);
      return;
    }

    await loadOrders();

    toast.success(
      `Pedido #${order.order_number || ""} marcado como ${statusLabel}.`,
    );

    setStatusActionLoadingId(null);
  }

  async function handleMarkOutForDelivery(order: Order) {
    if (!canMarkOutForDelivery(order)) {
      toast.warning("Marque o pedido como pronto antes de sair para entrega.");
      return;
    }

    setDeliveryActionLoadingId(order.id);

    const { error: orderError } = await supabase
      .from("orders")
      .update({
        status: "out_for_delivery",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (orderError) {
      toast.error(orderError.message);
      setDeliveryActionLoadingId(null);
      return;
    }

    await loadOrders();

    toast.success(`Pedido #${order.order_number || ""} saiu para entrega.`);

    void sendOrderWhatsAppNotification(order.id, "order_out_for_delivery");

    setDeliveryActionLoadingId(null);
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
      nextValue ? "true" : "false",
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
                : "Novo pedido recebido!",
            );

            setFilter("pending");
          }

          await loadOrders(companyId);
        },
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
      const requestedPayment =
        getRequestedPaymentDetails(order)?.toLowerCase() || "";

      const itemMatch = getOrderItems(order).some((item) =>
        item.product_name?.toLowerCase().includes(normalizedSearch),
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
        requestedPayment.includes(normalizedSearch) ||
        itemMatch
      );
    });
  }, [orders, filter, search]);

  const stats = useMemo(() => {
    const active = orders.filter(
      (order) =>
        order.status !== "finished" &&
        order.status !== "closed" &&
        order.status !== "canceled",
    ).length;

    const inKitchen = orders.filter(
      (order) =>
        order.kitchen_status !== "delivered" &&
        order.kitchen_status !== "canceled" &&
        getKitchenItems(order).length > 0,
    ).length;

    const paid = orders.filter(
      (order) => order.payment_status === "paid",
    ).length;

    const pendingPayment = orders.filter(
      (order) => order.payment_status !== "paid" && order.status !== "canceled",
    ).length;

    return {
      active,
      inKitchen,
      paid,
      pendingPayment,
    };
  }, [orders]);

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[2rem] border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div className="relative overflow-hidden bg-neutral-950 p-6 text-white dark:bg-neutral-900 sm:p-7">
          <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-orange-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-10 h-48 w-48 rounded-full bg-green-500/20 blur-3xl" />

          <div className="relative flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/80 ring-1 ring-white/10">
                  <ClipboardList className="h-3.5 w-3.5" />
                  Central de pedidos
                </span>

                {pendingOrdersCount > 0 && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-orange-400/15 px-3 py-1.5 text-xs font-semibold text-orange-200 ring-1 ring-orange-400/20">
                    <span className="h-2 w-2 rounded-full bg-orange-400" />
                    {pendingOrdersCount} aguardando confirmação
                  </span>
                )}

                {soundEnabled && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-green-400/15 px-3 py-1.5 text-xs font-semibold text-green-200 ring-1 ring-green-400/20">
                    <BellRing className="h-3.5 w-3.5" />
                    Alerta ativo
                  </span>
                )}
              </div>

              <p className="mt-6 text-sm font-medium text-white/55">
                Pedidos, cozinha, delivery e pagamentos
              </p>

              <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
                {loading ? "..." : filteredOrders.length}
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/60">
                pedido(s) exibido(s) no filtro atual • {orders.length} pedido(s)
                carregado(s) no sistema.
              </p>
            </div>

            <div className="grid grid-cols-4 gap-2 rounded-3xl bg-white/10 p-2 ring-1 ring-white/10 backdrop-blur max-sm:grid-cols-2">
              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-white/55">
                  Ativos
                </p>

                <p className="mt-1 text-sm font-semibold text-white">
                  {loading ? "..." : stats.active}
                </p>
              </div>

              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-white/55">
                  Cozinha
                </p>

                <p className="mt-1 text-sm font-semibold text-white">
                  {loading ? "..." : stats.inKitchen}
                </p>
              </div>

              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-white/55">
                  Pagos
                </p>

                <p className="mt-1 text-sm font-semibold text-white">
                  {loading ? "..." : stats.paid}
                </p>
              </div>

              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-white/55">
                  Pendentes
                </p>

                <p className="mt-1 text-sm font-semibold text-white">
                  {loading ? "..." : stats.pendingPayment}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 transition focus-within:border-orange-500 focus-within:bg-white dark:border-neutral-800 dark:bg-neutral-950 dark:focus-within:border-orange-500">
              <Search className="h-4 w-4 shrink-0 text-neutral-400" />

              <input
                type="text"
                placeholder="Buscar por número, cliente, origem, telefone, endereço, frete ou item..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={toggleNewOrderSound}
                title={
                  soundEnabled
                    ? "Alerta sonoro de pedidos ativado"
                    : "Ativar alerta sonoro de pedidos"
                }
                className={`inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition ${
                  soundEnabled
                    ? "bg-green-50 text-green-700 ring-1 ring-green-200 dark:bg-green-500/10 dark:text-green-400 dark:ring-green-500/20"
                    : "bg-neutral-100 text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-200 hover:text-neutral-950 dark:bg-neutral-950 dark:text-neutral-400 dark:ring-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-neutral-50"
                }`}
              >
                <BellRing className="h-4 w-4" />
                {soundEnabled ? "Alerta ativo" : "Ativar alerta"}
              </button>

              <button
                type="button"
                onClick={() => void loadOrders()}
                disabled={loading}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-neutral-950 px-4 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-neutral-50 dark:text-neutral-950 dark:hover:bg-neutral-200"
              >
                <Clock className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                Atualizar
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex w-max gap-2">
              {filters.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value)}
                  className={`inline-flex h-10 shrink-0 items-center rounded-2xl px-4 text-sm font-semibold transition ${
                    filter === item.value
                      ? "bg-neutral-950 text-white shadow-sm dark:bg-neutral-50 dark:text-neutral-950"
                      : item.value === "pending" && pendingOrdersCount > 0
                        ? "bg-orange-50 text-orange-700 ring-1 ring-orange-200 hover:bg-orange-100 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20 dark:hover:bg-orange-500/20"
                        : "bg-neutral-100 text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-200 hover:text-neutral-950 dark:bg-neutral-950 dark:text-neutral-400 dark:ring-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-neutral-50"
                  }`}
                >
                  {item.label}

                  {item.value === "pending" && pendingOrdersCount > 0 && (
                    <span
                      className={`ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                        filter === item.value
                          ? "bg-white text-neutral-950 dark:bg-neutral-950 dark:text-white"
                          : "bg-orange-500 text-white"
                      }`}
                    >
                      {pendingOrdersCount}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {newOrderNotice && (
        <div className="rounded-[1.75rem] border border-green-200 bg-green-50 p-5 dark:border-green-500/20 dark:bg-green-500/10">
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
              className="inline-flex h-10 items-center justify-center rounded-2xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700"
            >
              Ver pedido
            </button>
          </div>
        </div>
      )}

      {pendingOrdersCount > 0 && (
        <div className="rounded-[1.75rem] border border-orange-200 bg-orange-50 p-5 dark:border-orange-500/20 dark:bg-orange-500/10">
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
              className="inline-flex h-10 items-center justify-center rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              Ver pendentes
            </button>
          </div>
        </div>
      )}

      {filteredOrders.length === 0 ? (
        <div className="rounded-[1.75rem] border border-neutral-200 bg-white p-8 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
          <EmptyState
            icon={ClipboardList}
            title="Nenhum pedido encontrado"
            description="Os pedidos aparecerão aqui conforme o atendimento acontecer."
          />
        </div>
      ) : (
        <section>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
                Pedidos
              </h2>

              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                Acompanhe os pedidos em tempo real.
              </p>
            </div>

            <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
              Exibindo {filteredOrders.length} de {orders.length}
            </p>
          </div>

          <div className="grid gap-4 xl:grid-cols-2 2xl:grid-cols-3">
            {filteredOrders.map((order) => {
              const paymentDetails = getPayments(order)
                .map((payment) => getPaymentMethodLabel(payment.payment_method))
                .join(" + ");

              const paymentTotal = getPaymentTotal(order);
              const items = getOrderItems(order);
              const activeItems = getActiveItems(order);
              const kitchenItems = getKitchenItems(order);
              const visibleItems = activeItems.slice(0, 3);
              const hiddenItemsCount = Math.max(activeItems.length - visibleItems.length, 0);
              const isPendingOrder = order.status === "pending";
              const deliveryAddressSummary = getDeliveryAddressSummary(order);
              const deliveryInfoText = getDeliveryInfoText(order);
              const requestedPaymentDetails = getRequestedPaymentDetails(order);
              const isAcceptingCurrentOrder = acceptingOrderId === order.id;
              const canStartPreparation = canStartOrderPreparation(order);
              const canSetOrderReady = canMarkOrderReady(order);
              const canSendDelivery = canMarkOutForDelivery(order);
              const isStatusActionLoading = statusActionLoadingId === order.id;
              const isDeliveryActionLoading = deliveryActionLoadingId === order.id;

              return (
                <article
                  key={order.id}
                  className={`group relative flex min-h-[360px] flex-col overflow-hidden rounded-[1.75rem] border bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-neutral-950/10 dark:bg-neutral-900 dark:hover:shadow-black/30 ${
                    isPendingOrder
                      ? "border-orange-300 ring-4 ring-orange-500/10 dark:border-orange-500/40"
                      : "border-neutral-200 dark:border-neutral-800"
                  }`}
                >
                  {isPendingOrder && (
                    <div className="absolute inset-x-0 top-0 h-1 bg-orange-500" />
                  )}

                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 ${
                          isPendingOrder
                            ? "bg-orange-50 ring-orange-200 dark:bg-orange-500/10 dark:ring-orange-500/20"
                            : "bg-neutral-100 ring-neutral-200 dark:bg-neutral-800 dark:ring-neutral-700"
                        }`}
                      >
                        {getMainIcon(order)}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-bold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                            #{order.order_number || "-"}
                          </span>

                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${getStatusClass(
                              order.status,
                            )}`}
                          >
                            {getStatusLabel(order.status)}
                          </span>
                        </div>

                        <h3 className="mt-3 line-clamp-1 text-base font-semibold text-neutral-950 dark:text-neutral-50">
                          {getOrderTitle(order)}
                        </h3>

                        <p className="mt-1 line-clamp-1 text-xs text-neutral-500 dark:text-neutral-400">
                          {getOriginLabel(order.origin)} •{" "}
                          {getOrderTypeLabel(order.order_type)}
                          {order.customer_phone
                            ? ` • ${order.customer_phone}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <p className="shrink-0 text-right text-lg font-semibold text-orange-600 dark:text-orange-400">
                      {formatMoney(order.total)}
                    </p>
                  </div>

                  {isPendingOrder && (
                    <div className="mt-4 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm font-medium text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-300">
                      Novo pedido aguardando confirmação.
                    </div>
                  )}

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <div className="rounded-2xl bg-neutral-50 px-3 py-2 dark:bg-neutral-950">
                      <p className="text-[11px] text-neutral-400">
                        Cozinha
                      </p>

                      <p className="mt-1 truncate text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                        {getKitchenStatusLabel(order.kitchen_status)}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-neutral-50 px-3 py-2 dark:bg-neutral-950">
                      <p className="text-[11px] text-neutral-400">
                        Pagamento
                      </p>

                      <p className="mt-1 truncate text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                        {getPaymentSummary(order)}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-neutral-50 px-3 py-2 dark:bg-neutral-950">
                      <p className="text-[11px] text-neutral-400">
                        Itens
                      </p>

                      <p className="mt-1 truncate text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                        {activeItems.length} • KDS {kitchenItems.length}
                      </p>
                    </div>
                  </div>

                  {(deliveryAddressSummary || deliveryInfoText || requestedPaymentDetails) && (
                    <div className="mt-3 rounded-2xl border border-blue-200 bg-blue-50 p-3 dark:border-blue-500/20 dark:bg-blue-500/10">
                      {deliveryAddressSummary && (
                        <p className="line-clamp-2 text-xs font-medium text-blue-700 dark:text-blue-300">
                          Entrega: {deliveryAddressSummary}
                        </p>
                      )}

                      {deliveryInfoText && (
                        <p className="mt-1 text-xs text-blue-700/80 dark:text-blue-300/80">
                          {deliveryInfoText}
                        </p>
                      )}

                      {requestedPaymentDetails && (
                        <p className="mt-1 text-xs font-semibold text-green-700 dark:text-green-400">
                          {requestedPaymentDetails}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="mt-4 flex-1 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
                    {visibleItems.length === 0 ? (
                      <p className="text-sm text-neutral-500 dark:text-neutral-400">
                        Nenhum item ativo neste pedido.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {visibleItems.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-start justify-between gap-3 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                                {item.quantity}x {item.product_name || "Produto"}
                              </p>

                              {item.order_item_options && item.order_item_options.length > 0 && (
                                <div className="mt-1 space-y-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                                  {item.order_item_options.slice(0, 2).map((option) => (
                                    <p key={option.id}>
                                      + {option.option_name}
                                      {Number(option.price_delta || 0) > 0
                                        ? ` (${formatMoney(option.price_delta)})`
                                        : ""}
                                    </p>
                                  ))}
                                </div>
                              )}

                              {getCleanItemNotes(item) && (
                                <p className="mt-1 line-clamp-1 text-xs text-orange-600 dark:text-orange-400">
                                  Obs: {getCleanItemNotes(item)}
                                </p>
                              )}
                            </div>

                            <p className="shrink-0 font-semibold text-neutral-950 dark:text-neutral-50">
                              {formatMoney(item.total ?? item.price)}
                            </p>
                          </div>
                        ))}

                        {hiddenItemsCount > 0 && (
                          <p className="pt-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                            + {hiddenItemsCount} item(ns). Abra os detalhes para ver tudo.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                    <div className="mb-3 flex items-center justify-between gap-3 text-xs text-neutral-500 dark:text-neutral-400">
                      <span>
                        Criado em{" "}
                        {new Date(order.created_at).toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>

                      {paymentDetails && <span>{paymentDetails}</span>}
                    </div>

                    <div className="mb-3 grid grid-cols-2 gap-2 text-xs">
                      {order.order_type === "delivery" && (
                        <>
                          <div className="rounded-xl bg-neutral-50 px-3 py-2 dark:bg-neutral-950">
                            <p className="text-neutral-400">Subtotal</p>
                            <p className="font-semibold text-neutral-700 dark:text-neutral-200">
                              {formatMoney(order.subtotal)}
                            </p>
                          </div>

                          <div className="rounded-xl bg-neutral-50 px-3 py-2 dark:bg-neutral-950">
                            <p className="text-neutral-400">Frete</p>
                            <p className="font-semibold text-neutral-700 dark:text-neutral-200">
                              {formatMoney(order.delivery_fee)}
                            </p>
                          </div>
                        </>
                      )}

                      {paymentTotal > 0 && (
                        <div className="rounded-xl bg-green-50 px-3 py-2 dark:bg-green-500/10">
                          <p className="text-green-700/70 dark:text-green-300/70">
                            Recebido
                          </p>
                          <p className="font-semibold text-green-700 dark:text-green-400">
                            {formatMoney(paymentTotal)}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="grid gap-2">
                      {isPendingOrder && (
                        <button
                          type="button"
                          onClick={() => handleAcceptOrder(order)}
                          disabled={!!acceptingOrderId || !!deliveryActionLoadingId || !!statusActionLoadingId}
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {isAcceptingCurrentOrder
                            ? "Aceitando..."
                            : "Aceitar pedido"}
                        </button>
                      )}

                      {canStartPreparation && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateOrderOperationalStatus(
                              order,
                              "in_progress",
                            )
                          }
                          disabled={!!acceptingOrderId || !!deliveryActionLoadingId || !!statusActionLoadingId}
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <ChefHat className="h-4 w-4" />
                          {isStatusActionLoading
                            ? "Atualizando..."
                            : "Em preparo"}
                        </button>
                      )}

                      {canSetOrderReady && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateOrderOperationalStatus(order, "ready")
                          }
                          disabled={!!acceptingOrderId || !!deliveryActionLoadingId || !!statusActionLoadingId}
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <PackageCheck className="h-4 w-4" />
                          {isStatusActionLoading
                            ? "Atualizando..."
                            : "Pedido pronto"}
                        </button>
                      )}

                      {canSendDelivery && (
                        <button
                          type="button"
                          onClick={() => handleMarkOutForDelivery(order)}
                          disabled={!!acceptingOrderId || !!deliveryActionLoadingId || !!statusActionLoadingId}
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <Truck className="h-4 w-4" />
                          {isDeliveryActionLoading
                            ? "Enviando..."
                            : "Saiu para entrega"}
                        </button>
                      )}

                      <div className="grid grid-cols-[1fr_1fr] gap-2">
                        <details className="group relative">
                          <summary className="inline-flex h-10 w-full cursor-pointer list-none items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 group-open:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:group-open:bg-neutral-800 [&::-webkit-details-marker]:hidden">
                            <Printer className="h-4 w-4" />
                            Vias
                            <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
                          </summary>

                          <div className="absolute bottom-11 left-0 z-30 grid w-56 gap-1 rounded-2xl border border-neutral-200 bg-white p-2 shadow-xl shadow-neutral-950/10 dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-black/30">
                            <button
                              type="button"
                              onClick={() => handlePrintOrderVia(order, "kitchen")}
                              disabled={!!acceptingOrderId || !!deliveryActionLoadingId || !!statusActionLoadingId}
                              className="inline-flex h-9 items-center justify-start gap-2 rounded-xl px-3 text-sm font-medium text-neutral-700 transition hover:bg-orange-50 hover:text-orange-700 disabled:cursor-not-allowed disabled:opacity-60 dark:text-neutral-300 dark:hover:bg-orange-500/10 dark:hover:text-orange-400"
                            >
                              <ChefHat className="h-4 w-4" />
                              Via da cozinha
                            </button>

                            <button
                              type="button"
                              onClick={() => handlePrintOrderVia(order, "delivery")}
                              disabled={!!acceptingOrderId || !!deliveryActionLoadingId || !!statusActionLoadingId}
                              className="inline-flex h-9 items-center justify-start gap-2 rounded-xl px-3 text-sm font-medium text-neutral-700 transition hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-60 dark:text-neutral-300 dark:hover:bg-blue-500/10 dark:hover:text-blue-400"
                            >
                              <Truck className="h-4 w-4" />
                              Via do entregador
                            </button>

                            <button
                              type="button"
                              onClick={() => handlePrintOrderVia(order, "customer")}
                              disabled={!!acceptingOrderId || !!deliveryActionLoadingId || !!statusActionLoadingId}
                              className="inline-flex h-9 items-center justify-start gap-2 rounded-xl px-3 text-sm font-medium text-neutral-700 transition hover:bg-green-50 hover:text-green-700 disabled:cursor-not-allowed disabled:opacity-60 dark:text-neutral-300 dark:hover:bg-green-500/10 dark:hover:text-green-400"
                            >
                              <ReceiptText className="h-4 w-4" />
                              Via do cliente
                            </button>
                          </div>
                        </details>

                        <Link
                          href={`/pedidos/${order.id}`}
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                        >
                          <ReceiptText className="h-4 w-4" />
                          Detalhes
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}