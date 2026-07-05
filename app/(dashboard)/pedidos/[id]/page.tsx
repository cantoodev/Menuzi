"use client";

import { toast } from "sonner";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  MapPin,
  MessageCircle,
  PackageCheck,
  RefreshCw,
  ReceiptText,
  Table2,
  Truck,
  User,
  XCircle,
} from "lucide-react";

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

type WhatsAppOrderEventType =
  | "order_accepted"
  | "order_preparing"
  | "order_ready"
  | "order_out_for_delivery"
  | "order_finished"
  | "payment_confirmed";

type WhatsAppNotificationResponse = {
  success?: boolean;
  sent?: boolean;
  skipped?: boolean;
  reason?: string;
  error?: string;
};


type LoyaltyAwardResponse = {
  success?: boolean;
  awarded?: boolean;
  alreadyAwarded?: boolean;
  skipped?: boolean;
  points?: number;
  error?: string;
};

async function awardOrderLoyaltyPoints(orderId: string) {
  try {
    const response = await fetch("/api/loyalty/award-order-points", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        orderId,
      }),
    });

    const result = (await response.json().catch(() => null)) as
      | LoyaltyAwardResponse
      | null;

    if (!response.ok) {
      toast.warning(
        result?.error ||
          "Pagamento registrado, mas não foi possível gerar pontos de fidelidade.",
      );
      return;
    }

    if (result?.awarded && Number(result.points || 0) > 0) {
      toast.success(`${result.points} ponto(s) adicionados à fidelidade.`);
    }
  } catch {
    toast.warning(
      "Pagamento registrado, mas não foi possível gerar pontos de fidelidade.",
    );
  }
}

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
  price: number | null;
  unit_price: number | null;
  total: number | null;
  notes: string | null;
  canceled?: boolean | null;
  cancel_reason?: string | null;
  canceled_at?: string | null;
  send_to_kitchen: boolean;
  kitchen_status: KitchenStatus;
  order_item_options: OrderItemOption[] | null;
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

type Order = {
  id: string;
  company_id: string;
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
  payments: Payment | Payment[] | null;
  order_items: OrderItem[] | null;
};

const originLabels: Record<OrderOrigin, string> = {
  counter: "PDV / Balcão",
  table: "Mesa / Comanda",
  delivery: "Delivery",
  whatsapp: "WhatsApp",
  qr_code: "Cardápio QR Code",
};

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function parseCurrency(value: string) {
  const normalizedValue = value.replace(",", ".").trim();
  const parsedValue = Number(normalizedValue);

  if (Number.isNaN(parsedValue)) {
    return null;
  }

  return parsedValue;
}

function formatDistance(value: number | null | undefined) {
  if (value === null || value === undefined) return null;

  return `${Number(value).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} km`;
}

function getPayments(order: Order | null): Payment[] {
  if (!order?.payments) return [];

  if (Array.isArray(order.payments)) {
    return order.payments;
  }

  return [order.payments];
}

function getItems(order: Order | null): OrderItem[] {
  return order?.order_items || [];
}

function getActiveItems(order: Order | null) {
  return getItems(order).filter((item) => !item.canceled);
}

function getCanceledItems(order: Order | null) {
  return getItems(order).filter((item) => item.canceled);
}

function getKitchenItems(order: Order | null) {
  return getActiveItems(order).filter(
    (item) => item.send_to_kitchen && item.kitchen_status !== "canceled",
  );
}

function getProductName(item: OrderItem) {
  if (item.product_name) return item.product_name;

  if (!item.products) return "Produto não encontrado";

  if (Array.isArray(item.products)) {
    return item.products[0]?.name || "Produto não encontrado";
  }

  return item.products.name || "Produto não encontrado";
}

function getProductDescription(item: OrderItem) {
  if (!item.products) return "Sem descrição";

  if (Array.isArray(item.products)) {
    return item.products[0]?.description || "Sem descrição";
  }

  return item.products.description || "Sem descrição";
}

function getItemPrice(item: OrderItem) {
  return Number(item.unit_price ?? item.price ?? 0);
}

function getItemTotal(item: OrderItem) {
  return Number(item.total ?? getItemPrice(item) * Number(item.quantity));
}

function getItemOptions(item: OrderItem) {
  return item.order_item_options || [];
}

function getItemOptionsTotal(item: OrderItem) {
  return getItemOptions(item).reduce((acc, option) => {
    return (
      acc +
      Number(option.price_delta || 0) *
        Number(option.quantity || 1) *
        Number(item.quantity || 1)
    );
  }, 0);
}

function getOptionsNotesSummary(item: OrderItem) {
  const options = getItemOptions(item);

  if (options.length === 0) return null;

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
  const optionGroups = getItemOptions(item)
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

function isGeneratedOptionNoteLine(line: string, item: OrderItem) {
  const options = getItemOptions(item);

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


function getRequestedPaymentDetails(order: Order | null) {
  if (!order || order.order_type !== "delivery" || !order.requested_payment_method) {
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

function getPaymentSummary(order: Order | null) {
  const payments = getPayments(order);

  if (order?.payment_status === "paid") {
    if (payments.length === 0) return "Pago";

    if (payments.length === 1) {
      return getPaymentMethodLabel(payments[0].payment_method);
    }

    return "Múltiplos pagamentos";
  }

  if (order?.payment_status === "partial") return "Parcial";
  if (order?.payment_status === "canceled") return "Cancelado";
  if (order?.payment_status === "refunded") return "Estornado";

  return "Pendente";
}

function getPaymentTotal(order: Order | null) {
  return getPayments(order).reduce((acc, payment) => {
    return acc + Number(payment.amount);
  }, 0);
}

function getOrderPaymentTransactionDescription(order: Order) {
  return `Pagamento do pedido #${order.order_number || "-"}`;
}

function hasRegisteredPayment(order: Order) {
  return (
    order.payment_status === "paid" ||
    order.payment_status === "partial" ||
    getPaymentTotal(order) > 0
  );
}

function getOrderOriginLabel(order: Order | null) {
  if (!order?.origin) return "Origem não definida";

  return originLabels[order.origin] || order.origin;
}

function getOrderTitle(order: Order | null) {
  if (!order) return "Detalhes do pedido";

  const number = order.order_number ? `#${order.order_number}` : "";

  if (order.table_name) {
    return `Pedido ${number} · ${order.table_name}`;
  }

  if (order.customer_name) {
    return `Pedido ${number} · ${order.customer_name}`;
  }

  if (order.origin && originLabels[order.origin]) {
    return `Pedido ${number} · ${originLabels[order.origin]}`;
  }

  return `Pedido ${number}`;
}

function getOrderDescription() {
  return "Veja dados gerais, itens, status da cozinha, pagamentos, entrega e valores deste pedido.";
}

function getOrderTypeLabel(orderType: OrderType | null | undefined) {
  if (orderType === "delivery") return "Delivery";

  return "Retirada";
}

function getOrderTypeClass(orderType: OrderType | null | undefined) {
  if (orderType === "delivery") {
    return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400";
  }

  return "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300";
}

function getOrderMainLabel(order: Order | null) {
  if (!order) return "-";

  if (order.table_name) return order.table_name;
  if (order.customer_name) return order.customer_name;

  return getOrderOriginLabel(order);
}

function getFullDeliveryAddress(order: Order | null) {
  if (!order || order.order_type !== "delivery") return null;

  const address = [
    order.delivery_address,
    order.delivery_number ? `nº ${order.delivery_number}` : null,
    order.delivery_neighborhood,
  ]
    .filter(Boolean)
    .join(", ");

  if (!address) return null;

  return address;
}

function getDeliveryDistanceLabel(order: Order | null) {
  if (!order || order.order_type !== "delivery") return null;

  return formatDistance(order.delivery_distance_km);
}

function getDeliveryEstimatedTimeLabel(order: Order | null) {
  if (!order || order.order_type !== "delivery") return null;

  return order.delivery_estimated_time || null;
}

function getStatusLabel(status: OrderStatus | null | undefined) {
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

  return "-";
}

function getStatusClass(status: OrderStatus | null | undefined) {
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

function getKitchenStatusLabel(status: KitchenStatus | null | undefined) {
  if (status === "pending") return "Recebido";
  if (status === "preparing") return "Em preparo";
  if (status === "ready") return "Pronto";
  if (status === "out_for_delivery") return "Saiu para entrega";
  if (status === "delivered") return "Entregue";
  if (status === "canceled") return "Cancelado";

  return "Sem cozinha";
}

function getKitchenStatusClass(status: KitchenStatus | null | undefined) {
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

function getPaymentStatusLabel(status: PaymentStatus | null | undefined) {
  if (status === "paid") return "Pago";
  if (status === "partial") return "Parcial";
  if (status === "canceled") return "Cancelado";
  if (status === "refunded") return "Estornado";

  return "Pendente";
}

function getPaymentStatusClass(status: PaymentStatus | null | undefined) {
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

function getItemKitchenStatusLabel(status: KitchenStatus) {
  if (status === "pending") return "Enviado para cozinha";
  if (status === "preparing") return "Em preparo";
  if (status === "ready") return "Pronto";
  if (status === "out_for_delivery") return "Saiu para entrega";
  if (status === "delivered") return "Entregue";
  if (status === "canceled") return "Cancelado";

  return "Cozinha";
}

function getMainIcon(order: Order | null) {
  if (order?.status === "canceled") {
    return <XCircle className="h-5 w-5 text-red-500" />;
  }

  if (order?.payment_status === "paid") {
    return <CheckCircle2 className="h-5 w-5 text-green-500" />;
  }

  if (order?.status === "out_for_delivery") {
    return <Truck className="h-5 w-5 text-blue-500" />;
  }

  if (order?.kitchen_status === "ready") {
    return <PackageCheck className="h-5 w-5 text-green-500" />;
  }

  if (order?.kitchen_status === "preparing") {
    return <ChefHat className="h-5 w-5 text-orange-500" />;
  }

  if (order?.origin === "table") {
    return <Table2 className="h-5 w-5 text-orange-500" />;
  }

  if (order?.order_type === "delivery" || order?.origin === "delivery") {
    return <Truck className="h-5 w-5 text-blue-500" />;
  }

  return <Clock className="h-5 w-5 text-orange-500" />;
}

function getNormalizedWhatsAppPhone(order: Order | null) {
  if (!order?.customer_phone) return null;

  const phone = order.customer_phone.replace(/\D/g, "");

  if (!phone) return null;

  return phone.startsWith("55") ? phone : `55${phone}`;
}

function getCustomerFirstName(order: Order | null) {
  const name = order?.customer_name?.trim();

  if (!name) return "";

  return name.split(" ")[0];
}

function getWhatsAppGreeting(order: Order | null) {
  const firstName = getCustomerFirstName(order);

  return firstName ? `Olá, ${firstName}!` : "Olá!";
}

function getWhatsAppOrderLabel(order: Order | null) {
  return order?.order_number ? `#${order.order_number}` : "";
}

function getWhatsAppDeliveryDetails(order: Order | null) {
  if (!order || order.order_type !== "delivery") return "";

  const address = getFullDeliveryAddress(order);
  const estimatedTime = getDeliveryEstimatedTimeLabel(order);

  const details = [
    address ? `Endereço: ${address}` : null,
    estimatedTime ? `Tempo estimado: ${estimatedTime}` : null,
  ].filter(Boolean);

  return details.length > 0 ? `\n\n${details.join("\n")}` : "";
}

function getWhatsAppTemplates(order: Order | null) {
  if (!order) return [];

  const greeting = getWhatsAppGreeting(order);
  const orderLabel = getWhatsAppOrderLabel(order);
  const deliveryDetails = getWhatsAppDeliveryDetails(order);
  const total = formatMoney(order.total);

  return [
    {
      id: "received",
      label: "Pedido recebido",
      description: "Avisar que o pedido chegou no restaurante.",
      message: `${greeting} ✅

Recebemos seu pedido ${orderLabel}. Nossa equipe já vai conferir as informações e te avisaremos sobre o andamento.

Total do pedido: ${total}`,
    },
    {
      id: "accepted",
      label: "Pedido aceito",
      description: "Confirmar que o restaurante aceitou o pedido.",
      message: `${greeting} ✅

Seu pedido ${orderLabel} foi aceito e já entrou no fluxo de atendimento.

Obrigado pela preferência!`,
    },
    {
      id: "preparing",
      label: "Em preparo",
      description: "Avisar que a cozinha iniciou o preparo.",
      message: `${greeting} 👨‍🍳

Seu pedido ${orderLabel} já está sendo preparado pela nossa cozinha.`,
    },
    {
      id: "ready",
      label: "Pedido pronto",
      description: "Avisar que o pedido está pronto.",
      message: `${greeting} ✅

Seu pedido ${orderLabel} está pronto!${
        order.order_type === "delivery"
          ? " Em breve ele seguirá para entrega."
          : " Você já pode retirar no balcão."
      }`,
    },
    {
      id: "out_delivery",
      label: "Saiu para entrega",
      description: "Avisar saída para entrega.",
      message: `${greeting} 🛵

Seu pedido ${orderLabel} saiu para entrega e está indo até você.${deliveryDetails}`,
    },
    {
      id: "finished",
      label: "Pedido finalizado",
      description: "Agradecer após finalizar o pedido.",
      message: `${greeting} ✅

Seu pedido ${orderLabel} foi finalizado. Muito obrigado pela preferência!`,
    },
    {
      id: "payment_pending",
      label: "Pagamento pendente",
      description: "Lembrar o cliente sobre pagamento.",
      message: `${greeting} 💳

Seu pedido ${orderLabel} ainda está com pagamento pendente.

Valor: ${total}

Qualquer dúvida, estamos à disposição.`,
    },
  ];
}

function getCustomerWhatsAppUrl(order: Order | null, message: string) {
  const normalizedPhone = getNormalizedWhatsAppPhone(order);

  if (!normalizedPhone) return null;

  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

function getWhatsAppEventFromOrderStatus({
  previousStatus,
  previousKitchenStatus,
  nextStatus,
  nextKitchenStatus,
}: {
  previousStatus: OrderStatus;
  previousKitchenStatus: KitchenStatus | null;
  nextStatus: OrderStatus;
  nextKitchenStatus?: KitchenStatus | null;
}): WhatsAppOrderEventType | null {
  const orderStatusChanged = previousStatus !== nextStatus;
  const kitchenStatusChanged =
    nextKitchenStatus !== undefined && previousKitchenStatus !== nextKitchenStatus;

  if (!orderStatusChanged && !kitchenStatusChanged) {
    return null;
  }

  if (nextStatus === "confirmed") {
    return "order_accepted";
  }

  if (nextStatus === "in_progress" || nextKitchenStatus === "preparing") {
    return "order_preparing";
  }

  if (nextStatus === "ready" || nextKitchenStatus === "ready") {
    return "order_ready";
  }

  if (nextStatus === "out_for_delivery") {
    return "order_out_for_delivery";
  }

  if (nextStatus === "delivered" || nextStatus === "finished") {
    return "order_finished";
  }

  return null;
}

export default function PedidoDetalhesPage() {
  const supabase = useMemo(() => createClient(), []);
  const params = useParams<{ id: string }>();
  const orderId = params.id;

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("pix");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [registeringPayment, setRegisteringPayment] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [whatsAppOptionsOpen, setWhatsAppOptionsOpen] = useState(false);

  const getOrder = useCallback(async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("orders")
      .select(
        `
        id,
        company_id,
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
        payments (
          payment_method,
          amount
        ),
        order_items (
          id,
          product_id,
          product_name,
          quantity,
          price,
          unit_price,
          total,
          notes,
          canceled,
          cancel_reason,
          canceled_at,
          send_to_kitchen,
          kitchen_status,
          order_item_options (
            id,
            group_name,
            option_name,
            price_delta,
            quantity
          ),
          products:product_id (
            name,
            description
          )
        )
      `,
      )
      .eq("id", orderId)
      .limit(1);

    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    setOrder((data?.[0] || null) as unknown as Order | null);
    setLoading(false);
  }, [orderId, supabase]);

  const activeItems = getActiveItems(order);
  const canceledItems = getCanceledItems(order);
  const kitchenItems = getKitchenItems(order);
  const activeItemsTotal = activeItems.reduce((acc, item) => {
    return acc + getItemTotal(item);
  }, 0);

  const paymentTotal = getPaymentTotal(order);
  const remainingAmount = Math.max(Number(order?.total || 0) - paymentTotal, 0);
  const payments = getPayments(order);
  const fullDeliveryAddress = getFullDeliveryAddress(order);
  const deliveryDistanceLabel = getDeliveryDistanceLabel(order);
  const deliveryEstimatedTimeLabel = getDeliveryEstimatedTimeLabel(order);
  const requestedPaymentDetails = getRequestedPaymentDetails(order);

  async function sendOrderWhatsAppNotification(
    eventType: WhatsAppOrderEventType,
    currentOrderId?: string,
  ) {
    const targetOrderId = currentOrderId || order?.id;

    if (!targetOrderId) return;

    try {
      const response = await fetch("/api/whatsapp/send-order-notification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId: targetOrderId,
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

  function handleOpenPaymentModal() {
    if (!order) return;

    if (remainingAmount <= 0) {
      toast.info("Este pedido já está totalmente pago.");
      return;
    }

    setPaymentAmount(remainingAmount.toFixed(2).replace(".", ","));
    setPaymentMethod("pix");
    setPaymentModalOpen(true);
  }

  async function handleRegisterPayment() {
    if (!order) return;

    const amount = parseCurrency(paymentAmount);

    if (!amount || amount <= 0) {
      toast.warning("Informe um valor de pagamento válido.");
      return;
    }

    if (amount > remainingAmount) {
      toast.warning("O valor pago não pode ser maior que o valor restante.");
      return;
    }

    setRegisteringPayment(true);

    const { data: cashRegisters, error: cashError } = await supabase
      .from("cash_registers")
      .select("id")
      .eq("company_id", order.company_id)
      .eq("status", "open")
      .order("opened_at", { ascending: false })
      .limit(1);

    if (cashError) {
      toast.error(cashError.message);
      setRegisteringPayment(false);
      return;
    }

    const openCashRegister = cashRegisters?.[0];

    if (!openCashRegister) {
      toast.warning("Abra um caixa antes de registrar o pagamento.");
      setRegisteringPayment(false);
      return;
    }

    const { error: paymentError } = await supabase.from("payments").insert({
      company_id: order.company_id,
      order_id: order.id,
      payment_method: paymentMethod,
      amount,
    });

    if (paymentError) {
      toast.error(paymentError.message);
      setRegisteringPayment(false);
      return;
    }

    const { error: cashTransactionError } = await supabase
      .from("cash_transactions")
      .insert({
        company_id: order.company_id,
        cash_register_id: openCashRegister.id,
        type: "sale",
        amount,
        payment_method: paymentMethod,
        description: `Pagamento do pedido #${order.order_number || "-"}`,
      });

    if (cashTransactionError) {
      toast.error(cashTransactionError.message);
      setRegisteringPayment(false);
      return;
    }

    const updatedPaymentTotal = paymentTotal + amount;
    const isFullyPaid = updatedPaymentTotal >= Number(order.total || 0);

    const { error: orderError } = await supabase
      .from("orders")
      .update({
        payment_status: isFullyPaid ? "paid" : "partial",
        status: isFullyPaid ? "closed" : order.status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (orderError) {
      toast.error(orderError.message);
      setRegisteringPayment(false);
      return;
    }

    setPaymentModalOpen(false);
    setPaymentAmount("");
    setPaymentMethod("pix");

    await getOrder();

    toast.success(
      isFullyPaid
        ? "Pagamento registrado e pedido fechado!"
        : "Pagamento parcial registrado!",
    );

    if (isFullyPaid) {
      await awardOrderLoyaltyPoints(order.id);
      void sendOrderWhatsAppNotification("payment_confirmed", order.id);
    }

    setRegisteringPayment(false);
  }

  function handleSendWhatsAppMessage(message: string) {
    const url = getCustomerWhatsAppUrl(order, message);

    if (!url) {
      toast.warning("Telefone do cliente não informado neste pedido.");
      return;
    }

    setWhatsAppOptionsOpen(false);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function removeOrderLoyaltyPoints(currentOrder: Order) {
    const { error } = await supabase
      .from("loyalty_movements")
      .delete()
      .eq("company_id", currentOrder.company_id)
      .eq("order_id", currentOrder.id)
      .eq("type", "add");

    if (error) {
      return {
        success: false,
        error: error.message,
      };
    }

    return {
      success: true,
      error: null,
    };
  }

  async function removeOrderFinancialEntries(currentOrder: Order) {
    const paymentDescription =
      getOrderPaymentTransactionDescription(currentOrder);

    const { error: cashTransactionsError } = await supabase
      .from("cash_transactions")
      .delete()
      .eq("company_id", currentOrder.company_id)
      .eq("type", "sale")
      .eq("description", paymentDescription);

    if (cashTransactionsError) {
      return {
        success: false,
        error: cashTransactionsError.message,
      };
    }

    const { error: paymentsError } = await supabase
      .from("payments")
      .delete()
      .eq("order_id", currentOrder.id);

    if (paymentsError) {
      return {
        success: false,
        error: paymentsError.message,
      };
    }

    return {
      success: true,
      error: null,
    };
  }

  async function handleCancelOrder(mode: "cancel" | "reject") {
    if (!order) return;

    const label = mode === "reject" ? "recusar" : "cancelar";
    const confirmed = window.confirm(
      `Tem certeza que deseja ${label} este pedido?`,
    );

    if (!confirmed) return;

    const defaultReason =
      mode === "reject"
        ? "Pedido recusado pelo restaurante."
        : "Pedido cancelado pelo restaurante.";

    const reason =
      window.prompt(`Informe o motivo para ${label} o pedido:`, defaultReason) ||
      defaultReason;

    setActionLoading(mode);

    const orderHasRegisteredPayment = hasRegisteredPayment(order);
    const nextPaymentStatus = orderHasRegisteredPayment
      ? "refunded"
      : "canceled";

    const { error: orderError } = await supabase
      .from("orders")
      .update({
        status: "canceled",
        kitchen_status: "canceled",
        payment_status: nextPaymentStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (orderError) {
      toast.error(orderError.message);
      setActionLoading(null);
      return;
    }

    const { error: itemsError } = await supabase
      .from("order_items")
      .update({
        canceled: true,
        cancel_reason: reason,
        canceled_at: new Date().toISOString(),
        kitchen_status: "canceled",
      })
      .eq("order_id", order.id);

    if (itemsError) {
      toast.error(itemsError.message);
      setActionLoading(null);
      return;
    }

    if (orderHasRegisteredPayment) {
      const financialCleanupResult = await removeOrderFinancialEntries(order);

      if (!financialCleanupResult.success) {
        toast.warning(
          financialCleanupResult.error ||
            "Pedido cancelado, mas não foi possível remover as entradas do financeiro.",
        );
      }
    }

    await getOrder();

    toast.success(
      mode === "reject"
        ? "Pedido recusado e removido do financeiro."
        : "Pedido cancelado e removido do financeiro.",
    );
    setActionLoading(null);
  }

  async function handleChangeOrderStatus(
    nextStatus: OrderStatus,
    nextKitchenStatus?: KitchenStatus | null,
  ) {
    if (!order) return;

    setActionLoading(`status-${nextStatus}`);

    const notificationEvent = getWhatsAppEventFromOrderStatus({
      previousStatus: order.status,
      previousKitchenStatus: order.kitchen_status,
      nextStatus,
      nextKitchenStatus,
    });

    const payload: {
      status: OrderStatus;
      updated_at: string;
      kitchen_status?: KitchenStatus | null;
    } = {
      status: nextStatus,
      updated_at: new Date().toISOString(),
    };

    if (nextKitchenStatus !== undefined) {
      payload.kitchen_status = nextKitchenStatus;
    }

    const { error: orderError } = await supabase
      .from("orders")
      .update(payload)
      .eq("id", order.id);

    if (orderError) {
      toast.error(orderError.message);
      setActionLoading(null);
      return;
    }

    if (nextKitchenStatus) {
      const { error: itemsError } = await supabase
        .from("order_items")
        .update({ kitchen_status: nextKitchenStatus })
        .eq("order_id", order.id)
        .eq("canceled", false)
        .eq("send_to_kitchen", true);

      if (itemsError) {
        toast.error(itemsError.message);
        setActionLoading(null);
        return;
      }
    }

    await getOrder();

    toast.success("Status do pedido atualizado.");

    if (
      nextStatus === "closed" ||
      nextStatus === "finished" ||
      nextStatus === "delivered"
    ) {
      void awardOrderLoyaltyPoints(order.id);
    }

    if (notificationEvent) {
      void sendOrderWhatsAppNotification(notificationEvent, order.id);
    }

    setActionLoading(null);
  }

  async function handleRefundPayment() {
    if (!order) return;

    if (!hasRegisteredPayment(order)) {
      toast.warning("Este pedido não possui pagamento registrado para estornar.");
      return;
    }

    if (order.payment_status === "refunded") {
      toast.info("Este pagamento já está marcado como estornado.");
      return;
    }

    const confirmed = window.confirm(
      "Tem certeza que deseja estornar o pagamento deste pedido? As entradas financeiras e pontos de fidelidade vinculados ao pedido serão removidos.",
    );

    if (!confirmed) return;

    setActionLoading("payment-refunded");

    const financialCleanupResult = await removeOrderFinancialEntries(order);

    if (!financialCleanupResult.success) {
      toast.error(
        financialCleanupResult.error ||
          "Não foi possível remover as entradas financeiras deste pedido.",
      );
      setActionLoading(null);
      return;
    }

    const loyaltyCleanupResult = await removeOrderLoyaltyPoints(order);

    if (!loyaltyCleanupResult.success) {
      toast.warning(
        loyaltyCleanupResult.error ||
          "Pagamento estornado, mas não foi possível remover os pontos de fidelidade.",
      );
    }

    const { error } = await supabase
      .from("orders")
      .update({
        payment_status: "refunded",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (error) {
      toast.error(error.message);
      setActionLoading(null);
      return;
    }

    await getOrder();

    toast.success("Pagamento estornado e removido do financeiro.");
    setActionLoading(null);
  }

  async function handleChangePaymentStatus(nextStatus: PaymentStatus) {
    if (!order) return;

    if (nextStatus === "paid") {
      handleOpenPaymentModal();
      return;
    }

    if (nextStatus === "pending" && hasRegisteredPayment(order)) {
      toast.warning(
        "Este pedido já possui pagamento registrado. Para desfazer, use Estornar pagamento.",
      );
      return;
    }

    if (nextStatus === "pending" && order.payment_status === "refunded") {
      toast.warning(
        "Este pagamento já foi estornado. Registre um novo pagamento se necessário.",
      );
      return;
    }

    setActionLoading(`payment-${nextStatus}`);

    const { error } = await supabase
      .from("orders")
      .update({
        payment_status: nextStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (error) {
      toast.error(error.message);
      setActionLoading(null);
      return;
    }

    await getOrder();

    toast.success("Status de pagamento atualizado.");
    setActionLoading(null);
  }

  useEffect(() => {
    if (!orderId) return;

    const timeoutId = window.setTimeout(() => {
      void getOrder();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [getOrder, orderId]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link
          href="/pedidos"
          className="inline-flex items-center gap-2 text-sm font-medium text-neutral-500 transition hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para pedidos
        </Link>

        {order && (
          <Link
            href={`/pedidos/${order.id}/recibo`}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <ReceiptText className="h-4 w-4" />
            Ver recibo
          </Link>
        )}

        {order && (
          <Link
            href={`/pedidos/${order.id}/via-cozinha`}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 text-sm font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
          >
            <ChefHat className="h-4 w-4" />
            Via cozinha
          </Link>
        )}

        {order && (
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setWhatsAppOptionsOpen((currentValue) => !currentValue)
              }
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 text-sm font-semibold text-green-700 transition hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </button>

            {whatsAppOptionsOpen && (
              <div className="absolute left-0 top-12 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-green-200 bg-white shadow-xl shadow-green-950/10 dark:border-green-500/20 dark:bg-neutral-950 dark:shadow-black/30">
                <div className="border-b border-green-100 bg-green-50 px-4 py-3 dark:border-green-500/20 dark:bg-green-500/10">
                  <p className="text-sm font-semibold text-green-700 dark:text-green-400">
                    Mensagens rápidas
                  </p>

                  <p className="mt-1 text-xs leading-5 text-green-700/80 dark:text-green-300">
                    O WhatsApp abre com o texto preenchido e você confirma o
                    envio.
                  </p>
                </div>

                {order.customer_phone ? (
                  <div className="max-h-80 overflow-y-auto p-2">
                    {getWhatsAppTemplates(order).map((template) => (
                      <button
                        key={template.id}
                        type="button"
                        onClick={() =>
                          handleSendWhatsAppMessage(template.message)
                        }
                        className="w-full rounded-xl px-3 py-2 text-left transition hover:bg-green-50 dark:hover:bg-green-500/10"
                      >
                        <span className="block text-xs font-semibold text-green-700 dark:text-green-400">
                          {template.label}
                        </span>

                        <span className="mt-0.5 block text-[11px] leading-4 text-neutral-500 dark:text-neutral-400">
                          {template.description}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="p-4">
                    <p className="rounded-xl bg-neutral-50 px-3 py-2 text-xs text-neutral-500 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-neutral-800">
                      Este pedido não possui telefone do cliente.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {order && order.status !== "canceled" && remainingAmount > 0 && (
          <button
            type="button"
            onClick={handleOpenPaymentModal}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700"
          >
            <CreditCard className="h-4 w-4" />
            Registrar pagamento
          </button>
        )}
      </div>

      <PageHeader
        title={loading ? "Carregando pedido..." : getOrderTitle(order)}
        description={getOrderDescription()}
      />

      {!loading && !order ? (
        <EmptyState
          icon={ReceiptText}
          title="Pedido não encontrado"
          description="Não foi possível localizar este pedido."
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_390px]">
          <div className="space-y-6">
            {order?.order_type === "delivery" && (
              <ContentCard
                title="Dados da entrega"
                description="Endereço informado pelo cliente no cardápio digital."
              >
                <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-500/20 dark:bg-blue-500/10">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 ring-1 ring-blue-200 dark:bg-neutral-950 dark:text-blue-400 dark:ring-blue-500/20">
                      <MapPin className="h-5 w-5" />
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                        Endereço de entrega
                      </p>

                      <p className="mt-2 text-sm text-blue-700/90 dark:text-blue-300">
                        {fullDeliveryAddress || "Endereço não informado"}
                      </p>

                      {order.delivery_zip_code && (
                        <p className="mt-1 text-sm text-blue-700/80 dark:text-blue-300">
                          CEP: {order.delivery_zip_code}
                        </p>
                      )}

                      {order.delivery_complement && (
                        <p className="mt-1 text-sm text-blue-700/80 dark:text-blue-300">
                          Complemento: {order.delivery_complement}
                        </p>
                      )}

                      {order.delivery_reference && (
                        <p className="mt-1 text-sm text-blue-700/80 dark:text-blue-300">
                          Referência: {order.delivery_reference}
                        </p>
                      )}

                      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="rounded-xl bg-white px-3 py-2 dark:bg-neutral-950">
                          <p className="text-xs text-blue-700/70 dark:text-blue-300">
                            Distância
                          </p>

                          <p className="mt-1 text-sm font-semibold text-blue-700 dark:text-blue-400">
                            {deliveryDistanceLabel || "Não informada"}
                          </p>
                        </div>

                        <div className="rounded-xl bg-white px-3 py-2 dark:bg-neutral-950">
                          <p className="text-xs text-blue-700/70 dark:text-blue-300">
                            Tempo estimado
                          </p>

                          <p className="mt-1 text-sm font-semibold text-blue-700 dark:text-blue-400">
                            {deliveryEstimatedTimeLabel || "Não informado"}
                          </p>
                        </div>

                        <div className="rounded-xl bg-white px-3 py-2 dark:bg-neutral-950">
                          <p className="text-xs text-blue-700/70 dark:text-blue-300">
                            Taxa de entrega
                          </p>

                          <p className="mt-1 text-sm font-semibold text-blue-700 dark:text-blue-400">
                            {formatMoney(order.delivery_fee)}
                          </p>
                        </div>

                        {requestedPaymentDetails && (
                          <div className="rounded-xl bg-white px-3 py-2 dark:bg-neutral-950">
                            <p className="text-xs text-blue-700/70 dark:text-blue-300">
                              Pagamento
                            </p>

                            <p className="mt-1 text-sm font-semibold text-blue-700 dark:text-blue-400">
                              {requestedPaymentDetails.replace(
                                "Pagamento na entrega: ",
                                "",
                              )}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </ContentCard>
            )}

            <ContentCard
              title="Itens do pedido"
              description="Histórico dos produtos adicionados neste atendimento."
            >
              {getItems(order).length === 0 ? (
                <EmptyState
                  icon={ReceiptText}
                  title="Nenhum item encontrado"
                  description="Não há itens registrados para este pedido."
                />
              ) : (
                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {getItems(order).map((item) => {
                    const itemPrice = getItemPrice(item);
                    const itemTotal = getItemTotal(item);

                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between ${
                          item.canceled ? "opacity-60" : ""
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3
                              className={`font-medium text-neutral-950 dark:text-neutral-50 ${
                                item.canceled ? "line-through" : ""
                              }`}
                            >
                              {getProductName(item)}
                            </h3>

                            {item.canceled ? (
                              <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700 dark:bg-red-500/10 dark:text-red-400">
                                Cancelado
                              </span>
                            ) : item.send_to_kitchen ? (
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-medium ${getKitchenStatusClass(
                                  item.kitchen_status,
                                )}`}
                              >
                                {getItemKitchenStatusLabel(item.kitchen_status)}
                              </span>
                            ) : (
                              <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                                Sem cozinha
                              </span>
                            )}
                          </div>

                          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                            {getProductDescription(item)}
                          </p>

                          {getItemOptions(item).length > 0 && (
                            <div className="mt-3 rounded-2xl border border-orange-200 bg-orange-50 p-3 dark:border-orange-500/20 dark:bg-orange-500/10">
                              <p className="text-xs font-semibold uppercase tracking-wide text-orange-700 dark:text-orange-400">
                                Acréscimos
                              </p>

                              <div className="mt-2 space-y-1">
                                {getItemOptions(item).map((option) => (
                                  <div
                                    key={option.id}
                                    className="flex items-center justify-between gap-3 text-xs text-orange-700 dark:text-orange-300"
                                  >
                                    <span>
                                      + {option.option_name}
                                      {Number(option.quantity || 1) > 1
                                        ? ` x${option.quantity}`
                                        : ""}
                                    </span>

                                    <span className="font-medium">
                                      {Number(option.price_delta || 0) > 0
                                        ? formatMoney(option.price_delta)
                                        : "Incluso"}
                                    </span>
                                  </div>
                                ))}
                              </div>

                              {getItemOptionsTotal(item) > 0 && (
                                <div className="mt-2 flex items-center justify-between border-t border-orange-200 pt-2 text-xs font-semibold text-orange-700 dark:border-orange-500/20 dark:text-orange-300">
                                  <span>Total dos acréscimos</span>

                                  <span>
                                    {formatMoney(getItemOptionsTotal(item))}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}

                          {getCleanItemNotes(item) && (
                            <p className="mt-2 whitespace-pre-line text-xs text-orange-600 dark:text-orange-400">
                              Obs: {getCleanItemNotes(item)}
                            </p>
                          )}

                          {item.canceled && (
                            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                              Motivo: {item.cancel_reason || "Não informado"}
                            </p>
                          )}

                          <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                            Quantidade: {item.quantity} • Valor unitário:{" "}
                            {formatMoney(itemPrice)}
                          </p>
                        </div>

                        <p
                          className={`font-semibold ${
                            item.canceled
                              ? "text-neutral-400 line-through dark:text-neutral-600"
                              : "text-orange-600 dark:text-orange-400"
                          }`}
                        >
                          {formatMoney(itemTotal)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </ContentCard>

            {order?.notes && (
              <ContentCard title="Observações do pedido">
                <p className="text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                  {order.notes}
                </p>
              </ContentCard>
            )}
          </div>

          <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
            {order && (
              <ContentCard
                title="Ações do pedido"
                description="Controle status, pagamento, contato do cliente e fluxo operacional."
              >
                <div className="space-y-4">
                  <div className="grid gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                      Status do pedido
                    </p>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleChangeOrderStatus("in_progress", "preparing")
                        }
                        disabled={
                          !!actionLoading ||
                          order.status === "pending" ||
                          order.status === "canceled"
                        }
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
                      >
                        Em preparo
                      </button>

                      <button
                        type="button"
                        onClick={() => handleChangeOrderStatus("ready", "ready")}
                        disabled={
                          !!actionLoading ||
                          order.status === "pending" ||
                          order.status === "canceled"
                        }
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50 px-3 text-xs font-semibold text-green-700 transition hover:bg-green-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
                      >
                        Pedido pronto
                      </button>

                      {order.order_type === "delivery" && (
                        <button
                          type="button"
                          onClick={() =>
                            handleChangeOrderStatus("out_for_delivery")
                          }
                          disabled={
                            !!actionLoading ||
                            order.status === "canceled" ||
                            order.status !== "ready"
                          }
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400 dark:hover:bg-blue-500/20"
                        >
                          Saiu para entrega
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          handleChangeOrderStatus(
                            order.order_type === "delivery"
                              ? "delivered"
                              : "finished",
                            "delivered",
                          )
                        }
                        disabled={
                          !!actionLoading ||
                          order.status === "canceled" ||
                          (order.order_type === "delivery" &&
                            order.status !== "out_for_delivery")
                        }
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                      >
                        {order.order_type === "delivery"
                          ? "Entregue"
                          : "Finalizar"}
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                      Pagamento
                    </p>

                    <div className="grid gap-2 sm:grid-cols-3">
                      <button
                        type="button"
                        onClick={() => handleChangePaymentStatus("paid")}
                        disabled={
                          !!actionLoading ||
                          registeringPayment ||
                          order.payment_status === "paid" ||
                          remainingAmount <= 0
                        }
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-green-600 px-3 text-xs font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Pago
                      </button>

                      <button
                        type="button"
                        onClick={() => handleChangePaymentStatus("pending")}
                        disabled={
                          !!actionLoading ||
                          registeringPayment ||
                          hasRegisteredPayment(order) ||
                          order.payment_status === "refunded"
                        }
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-yellow-200 bg-yellow-50 px-3 text-xs font-semibold text-yellow-700 transition hover:bg-yellow-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-yellow-500/20 dark:bg-yellow-500/10 dark:text-yellow-400 dark:hover:bg-yellow-500/20"
                      >
                        Pendente
                      </button>

                      <button
                        type="button"
                        onClick={handleRefundPayment}
                        disabled={
                          !!actionLoading ||
                          registeringPayment ||
                          !hasRegisteredPayment(order) ||
                          order.payment_status === "refunded"
                        }
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20"
                      >
                        Estornar
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <button
                      type="button"
                      onClick={getOrder}
                      disabled={!!actionLoading}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    >
                      <RefreshCw className="h-4 w-4" />
                      Atualizar pedido
                    </button>

                    {order.status !== "canceled" && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder("cancel")}
                        disabled={!!actionLoading}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20"
                      >
                        <Ban className="h-4 w-4" />
                        Cancelar pedido
                      </button>
                    )}
                  </div>
                </div>
              </ContentCard>
            )}

            <ContentCard title="Resumo do pedido">
              <div className="space-y-5">
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                      {getMainIcon(order)}
                    </div>

                    <div>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        Identificação
                      </p>

                      <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                        Pedido #{order?.order_number || "-"}
                      </p>
                    </div>
                  </div>

                  <p className="mt-3 text-sm text-neutral-500 dark:text-neutral-400">
                    {getOrderMainLabel(order)}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <div className="flex items-center gap-2">
                      <Table2 className="h-4 w-4 text-orange-500" />

                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        Origem
                      </p>
                    </div>

                    <p className="mt-2 font-semibold text-neutral-950 dark:text-neutral-50">
                      {getOrderOriginLabel(order)}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-blue-500" />

                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        Tipo
                      </p>
                    </div>

                    <span
                      className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-medium ${getOrderTypeClass(
                        order?.order_type,
                      )}`}
                    >
                      {getOrderTypeLabel(order?.order_type)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-orange-500" />

                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        Status
                      </p>
                    </div>

                    <span
                      className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-medium ${getStatusClass(
                        order?.status,
                      )}`}
                    >
                      {getStatusLabel(order?.status)}
                    </span>
                  </div>

                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <div className="flex items-center gap-2">
                      <ChefHat className="h-4 w-4 text-orange-500" />

                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        Cozinha
                      </p>
                    </div>

                    <span
                      className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-medium ${getKitchenStatusClass(
                        order?.kitchen_status,
                      )}`}
                    >
                      {getKitchenStatusLabel(order?.kitchen_status)}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-orange-500" />

                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Pagamento
                    </p>
                  </div>

                  <span
                    className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-medium ${getPaymentStatusClass(
                      order?.payment_status,
                    )}`}
                  >
                    {getPaymentStatusLabel(order?.payment_status)}
                  </span>

                  <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                    {getPaymentSummary(order)}
                  </p>
                </div>

                {(order?.customer_name || order?.customer_phone) && (
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-orange-500" />

                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        Cliente
                      </p>
                    </div>

                    {order.customer_name && (
                      <p className="mt-2 font-semibold text-neutral-950 dark:text-neutral-50">
                        {order.customer_name}
                      </p>
                    )}

                    {order.customer_phone && (
                      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                        {order.customer_phone}
                      </p>
                    )}
                  </div>
                )}

                {order?.order_type === "delivery" && (
                  <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-500/20 dark:bg-blue-500/10">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400" />

                      <p className="text-xs text-blue-700 dark:text-blue-400">
                        Entrega
                      </p>
                    </div>

                    <p className="mt-2 font-semibold text-blue-700 dark:text-blue-400">
                      {fullDeliveryAddress || "Endereço não informado"}
                    </p>

                    {order.delivery_zip_code && (
                      <p className="mt-1 text-sm text-blue-700/80 dark:text-blue-300">
                        CEP: {order.delivery_zip_code}
                      </p>
                    )}

                    {order.delivery_complement && (
                      <p className="mt-1 text-sm text-blue-700/80 dark:text-blue-300">
                        Complemento: {order.delivery_complement}
                      </p>
                    )}

                    {order.delivery_reference && (
                      <p className="mt-1 text-sm text-blue-700/80 dark:text-blue-300">
                        Referência: {order.delivery_reference}
                      </p>
                    )}

                    <div className="mt-4 space-y-2">
                      <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-sm dark:bg-neutral-950">
                        <span className="text-blue-700/70 dark:text-blue-300">
                          Distância
                        </span>

                        <span className="font-semibold text-blue-700 dark:text-blue-400">
                          {deliveryDistanceLabel || "Não informada"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-sm dark:bg-neutral-950">
                        <span className="text-blue-700/70 dark:text-blue-300">
                          Tempo
                        </span>

                        <span className="font-semibold text-blue-700 dark:text-blue-400">
                          {deliveryEstimatedTimeLabel || "Não informado"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-sm dark:bg-neutral-950">
                        <span className="text-blue-700/70 dark:text-blue-300">
                          Frete
                        </span>

                        <span className="font-semibold text-blue-700 dark:text-blue-400">
                          {formatMoney(order.delivery_fee)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Criado em
                  </p>

                  <p className="mt-2 font-semibold text-neutral-950 dark:text-neutral-50">
                    {order?.created_at
                      ? new Date(order.created_at).toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "-"}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Ativos
                    </p>

                    <p className="mt-2 text-xl font-bold text-neutral-950 dark:text-neutral-50">
                      {activeItems.length}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Cozinha
                    </p>

                    <p className="mt-2 text-xl font-bold text-neutral-950 dark:text-neutral-50">
                      {kitchenItems.length}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Cancelados
                    </p>

                    <p className="mt-2 text-xl font-bold text-neutral-950 dark:text-neutral-50">
                      {canceledItems.length}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Total dos itens ativos
                  </p>

                  <p className="mt-2 text-xl font-bold text-neutral-950 dark:text-neutral-50">
                    {formatMoney(activeItemsTotal)}
                  </p>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Composição do total
                  </p>

                  <div className="mt-3 space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-neutral-500 dark:text-neutral-400">
                        Subtotal
                      </span>

                      <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                        {formatMoney(order?.subtotal ?? activeItemsTotal)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-neutral-500 dark:text-neutral-400">
                        Taxa de entrega
                      </span>

                      <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                        {formatMoney(order?.delivery_fee)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-neutral-500 dark:text-neutral-400">
                        Desconto
                      </span>

                      <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                        {formatMoney(order?.discount)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-green-200 bg-green-50 p-4 dark:border-green-500/20 dark:bg-green-500/10">
                    <p className="text-xs text-green-700 dark:text-green-400">
                      Recebido
                    </p>

                    <p className="mt-2 text-xl font-bold text-green-700 dark:text-green-400">
                      {formatMoney(paymentTotal)}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Restante
                    </p>

                    <p
                      className={`mt-2 text-xl font-bold ${
                        remainingAmount > 0
                          ? "text-red-600 dark:text-red-400"
                          : "text-green-600 dark:text-green-400"
                      }`}
                    >
                      {formatMoney(remainingAmount)}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
                  <p className="text-sm font-medium text-orange-700 dark:text-orange-400">
                    Total do pedido
                  </p>

                  <p className="mt-1 text-3xl font-bold tracking-tight text-orange-700 dark:text-orange-400">
                    {formatMoney(order?.total)}
                  </p>
                </div>
              </div>
            </ContentCard>

            <ContentCard
              title="Pagamentos"
              description="Formas de pagamento registradas neste pedido."
            >
              {payments.length === 0 ? (
                <EmptyState
                  icon={CreditCard}
                  title="Nenhum pagamento"
                  description="Este pedido ainda não possui pagamento registrado."
                />
              ) : (
                <div className="space-y-2">
                  {payments.map((payment, index) => (
                    <div
                      key={`${payment.payment_method}-${index}`}
                      className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-950"
                    >
                      <span className="text-sm text-neutral-600 dark:text-neutral-300">
                        {getPaymentMethodLabel(payment.payment_method)}
                      </span>

                      <span className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        {formatMoney(payment.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </ContentCard>
          </div>
        </div>
      )}

      <Dialog open={paymentModalOpen} onOpenChange={setPaymentModalOpen}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Registrar pagamento</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Informe a forma de pagamento e o valor recebido para lançar este
              pedido no caixa.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Restante do pedido
              </p>

              <p className="mt-1 text-2xl font-bold text-orange-600 dark:text-orange-400">
                {formatMoney(remainingAmount)}
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Forma de pagamento
              </label>

              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
              >
                <option value="pix">Pix</option>
                <option value="money">Dinheiro</option>
                <option value="debit_card">Cartão de débito</option>
                <option value="credit_card">Cartão de crédito</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Valor recebido
              </label>

              <input
                type="text"
                placeholder="Ex: 50,00"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />

              <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                Para pagamento total, mantenha o valor restante preenchido. Para
                pagamento parcial, informe um valor menor.
              </p>
            </div>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setPaymentModalOpen(false)}
              disabled={registeringPayment}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleRegisterPayment}
              disabled={registeringPayment}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {registeringPayment ? "Registrando..." : "Confirmar pagamento"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}