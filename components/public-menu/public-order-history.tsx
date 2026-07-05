"use client";

import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Gift,
  Loader2,
  PackageCheck,
  Phone,
  ReceiptText,
  Search,
  ShoppingBag,
  User,
  X,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

type PublicOrderHistoryOption = {
  groupName: string | null;
  optionName: string | null;
  priceDelta: number | null;
  quantity: number | null;
};

type PublicOrderHistoryItem = {
  id: string;
  productName: string | null;
  quantity: number | null;
  unitPrice: number | null;
  total: number | null;
  notes: string | null;
  options: PublicOrderHistoryOption[];
};

type PublicOrderHistoryOrder = {
  id: string;
  orderNumber: number | null;
  origin: string | null;
  status: string | null;
  kitchenStatus: string | null;
  paymentStatus: string | null;
  orderType: string | null;
  subtotal: number | null;
  deliveryFee: number | null;
  discount: number | null;
  total: number | null;
  createdAt: string | null;
  items: PublicOrderHistoryItem[];
};


type PublicOrderHistoryLoyaltyOrderPoints = {
  orderId: string | null;
  points: number | null;
};

type PublicOrderHistoryLoyalty = {
  enabled: boolean;
  customerFound: boolean;
  pointsBalance: number;
  totalAddedPoints: number;
  totalRedeemedPoints: number;
  pointsToRedeem: number | null;
  discountValue: number | null;
  moneyPerPoint: number | null;
  description: string | null;
  pointsMissingToRedeem: number;
  rewardAvailable: boolean;
  orderPoints: PublicOrderHistoryLoyaltyOrderPoints[];
};

type PublicOrderHistoryResponse = {
  success: boolean;
  error?: string;
  orders?: PublicOrderHistoryOrder[];
  loyalty?: PublicOrderHistoryLoyalty | null;
};


const DEFAULT_BRAND_COLOR = "#f97316";

type MenuziBrandStyle = CSSProperties & {
  "--menuzi-brand": string;
  "--menuzi-brand-hover": string;
  "--menuzi-brand-soft": string;
  "--menuzi-brand-border": string;
  "--menuzi-brand-text": string;
};

function normalizeBrandColor(value: string | null | undefined) {
  const color = String(value || "").trim();

  if (/^#[0-9a-fA-F]{6}$/.test(color)) {
    return color;
  }

  return DEFAULT_BRAND_COLOR;
}

function getBrandRgb(value: string) {
  const color = normalizeBrandColor(value).replace("#", "");

  return {
    red: Number.parseInt(color.slice(0, 2), 16),
    green: Number.parseInt(color.slice(2, 4), 16),
    blue: Number.parseInt(color.slice(4, 6), 16),
  };
}

function getBrandAlpha(value: string, alpha: number) {
  const { red, green, blue } = getBrandRgb(value);

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function getBrandHover(value: string) {
  const { red, green, blue } = getBrandRgb(value);

  return `rgb(${Math.max(0, Math.round(red * 0.88))}, ${Math.max(
    0,
    Math.round(green * 0.88),
  )}, ${Math.max(0, Math.round(blue * 0.88))})`;
}

function getBrandStyle(value: string | null | undefined): MenuziBrandStyle {
  const brandColor = normalizeBrandColor(value);

  return {
    "--menuzi-brand": brandColor,
    "--menuzi-brand-hover": getBrandHover(brandColor),
    "--menuzi-brand-soft": getBrandAlpha(brandColor, 0.1),
    "--menuzi-brand-border": getBrandAlpha(brandColor, 0.28),
    "--menuzi-brand-text": brandColor,
  };
}


type PublicOrderHistoryProps = {
  slug: string;
  companyName: string;
  brandColor?: string | null;
};

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";

  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getOrderStatusLabel(status: string | null | undefined) {
  const labels: Record<string, string> = {
    pending: "Aguardando confirmação",
    accepted: "Aceito",
    preparing: "Em preparo",
    ready: "Pronto",
    out_for_delivery: "Saiu para entrega",
    delivered: "Entregue",
    finished: "Finalizado",
    closed: "Finalizado",
    canceled: "Cancelado",
    refused: "Recusado",
  };

  if (!status) return "Aguardando";

  return labels[status] || status;
}

function getKitchenStatusLabel(status: string | null | undefined) {
  const labels: Record<string, string> = {
    pending: "Aguardando cozinha",
    preparing: "Em preparo",
    ready: "Pronto",
    delivered: "Entregue",
    canceled: "Cancelado",
  };

  if (!status) return null;

  return labels[status] || status;
}

function getPaymentStatusLabel(status: string | null | undefined) {
  const labels: Record<string, string> = {
    pending: "Pagamento pendente",
    paid: "Pago",
    canceled: "Cancelado",
    refunded: "Estornado",
  };

  if (!status) return null;

  return labels[status] || status;
}

function getOrderTypeLabel(orderType: string | null | undefined) {
  const labels: Record<string, string> = {
    pickup: "Retirada",
    delivery: "Delivery",
    counter: "Balcão",
    table: "Mesa",
  };

  if (!orderType) return "Pedido";

  return labels[orderType] || orderType;
}


type OrderTimelineStep = {
  label: string;
  completed: boolean;
  current: boolean;
};

function isOrderCanceled(order: PublicOrderHistoryOrder) {
  return (
    order.status === "canceled" ||
    order.status === "refused" ||
    order.paymentStatus === "canceled" ||
    order.paymentStatus === "refunded"
  );
}

function isOrderConfirmed(order: PublicOrderHistoryOrder) {
  return [
    "accepted",
    "confirmed",
    "in_progress",
    "preparing",
    "ready",
    "out_for_delivery",
    "delivered",
    "finished",
    "closed",
  ].includes(String(order.status || ""));
}

function isPaymentApproved(order: PublicOrderHistoryOrder) {
  return order.paymentStatus === "paid" || order.paymentStatus === "partial";
}

function isOrderPreparing(order: PublicOrderHistoryOrder) {
  return (
    ["preparing", "ready", "delivered"].includes(
      String(order.kitchenStatus || ""),
    ) ||
    ["in_progress", "preparing", "ready", "out_for_delivery", "delivered", "finished", "closed"].includes(
      String(order.status || ""),
    )
  );
}

function isOrderReady(order: PublicOrderHistoryOrder) {
  return (
    order.kitchenStatus === "ready" ||
    ["ready", "out_for_delivery", "delivered", "finished", "closed"].includes(
      String(order.status || ""),
    )
  );
}

function isOutForDelivery(order: PublicOrderHistoryOrder) {
  return ["out_for_delivery", "delivered", "finished", "closed"].includes(
    String(order.status || ""),
  );
}

function isOrderDeliveredOrFinished(order: PublicOrderHistoryOrder) {
  return (
    order.kitchenStatus === "delivered" ||
    ["delivered", "finished", "closed"].includes(String(order.status || ""))
  );
}

function buildOrderTimelineSteps(order: PublicOrderHistoryOrder) {
  if (isOrderCanceled(order)) {
    return [];
  }

  const isDelivery = order.orderType === "delivery";

  const accepted =
    isOrderConfirmed(order) ||
    ["pending", "preparing", "ready", "delivered"].includes(
      String(order.kitchenStatus || ""),
    );

  const preparing = isOrderPreparing(order);

  const ready = isOrderReady(order);

  const outForDelivery = isOutForDelivery(order);

  const finished = isOrderDeliveredOrFinished(order);

  const baseSteps = isDelivery
    ? [
        {
          label: "Pedido aceito",
          completed: accepted,
        },
        {
          label: "Em preparo",
          completed: preparing,
        },
        {
          label: "Pedido pronto",
          completed: ready,
        },
        {
          label: "Saiu pra entrega",
          completed: outForDelivery,
        },
        {
          label: "Entregue",
          completed: finished,
        },
      ]
    : [
        {
          label: "Pedido aceito",
          completed: accepted,
        },
        {
          label: "Em preparo",
          completed: preparing,
        },
        {
          label: "Pedido pronto",
          completed: ready,
        },
        {
          label: "Finalizado",
          completed: finished,
        },
      ];

  const firstPendingIndex = baseSteps.findIndex((step) => !step.completed);
  const currentIndex =
    firstPendingIndex === -1 ? baseSteps.length - 1 : firstPendingIndex;

  return baseSteps.map((step, index) => ({
    ...step,
    current: index === currentIndex,
  }));
}

function getCurrentTimelineLabel(order: PublicOrderHistoryOrder) {
  if (isOrderCanceled(order)) {
    if (order.paymentStatus === "refunded") return "Pagamento estornado";
    if (order.status === "refused") return "Pedido recusado";

    return "Pedido cancelado";
  }

  const currentStep = buildOrderTimelineSteps(order).find((step) => step.current);

  return currentStep?.label || getOrderStatusLabel(order.status);
}

function OrderStatusTimeline({ order }: { order: PublicOrderHistoryOrder }) {
  if (isOrderCanceled(order)) {
    return (
      <div className="mt-4 rounded-3xl border border-red-200 bg-red-50/70 p-4 dark:border-red-500/20 dark:bg-red-500/10">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-red-600 shadow-sm dark:bg-neutral-950 dark:text-red-400">
            <AlertTriangle className="h-5 w-5" />
          </div>

          <div className="min-w-0">
            <p className="text-sm font-semibold text-red-700 dark:text-red-300">
              {getCurrentTimelineLabel(order)}
            </p>

            <p className="mt-1 text-xs leading-5 text-red-700/80 dark:text-red-300/80">
              O pedido não seguirá na linha do tempo. Entre em contato com o
              estabelecimento caso precise de mais informações.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const steps = buildOrderTimelineSteps(order);
  const currentLabel = getCurrentTimelineLabel(order);

  return (
    <div className="mt-4 rounded-3xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-neutral-400">
            Status do pedido
          </p>

          <p className="mt-1 text-base font-semibold text-neutral-950 dark:text-neutral-50">
            {currentLabel}
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--menuzi-brand-soft)] px-3 py-1 text-xs font-bold text-[var(--menuzi-brand-text)]">
          <Clock className="h-3.5 w-3.5" />
          Em tempo real
        </span>
      </div>

      <div className="mt-5 space-y-0">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          const isActive = step.completed || step.current;

          return (
            <div
              key={`${order.id}-premium-history-status-${step.label}`}
              className="grid grid-cols-[32px_1fr] gap-3"
            >
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full ring-4 ring-white dark:ring-neutral-950 ${
                    step.completed
                      ? "bg-[var(--menuzi-brand)] text-white"
                      : step.current
                        ? "bg-white text-[var(--menuzi-brand-text)] ring-[var(--menuzi-brand-border)] dark:bg-neutral-950"
                        : "bg-neutral-200 text-neutral-400 dark:bg-neutral-800 dark:text-neutral-500"
                  }`}
                >
                  {step.completed ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-current" />
                  )}
                </span>

                {!isLast && (
                  <span
                    className={`h-9 w-px ${
                      isActive
                        ? "bg-[var(--menuzi-brand)]"
                        : "bg-neutral-200 dark:bg-neutral-800"
                    }`}
                  />
                )}
              </div>

              <div className="pb-5">
                <p
                  className={`text-sm font-semibold ${
                    isActive
                      ? "text-neutral-950 dark:text-neutral-50"
                      : "text-neutral-400 dark:text-neutral-600"
                  }`}
                >
                  {step.label}
                </p>

                {step.current && (
                  <p className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                    Essa é a etapa atual do seu pedido.
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}


function getOrderLoyaltyPoints(
  loyalty: PublicOrderHistoryLoyalty | null,
  orderId: string,
) {
  if (!loyalty?.orderPoints?.length) return 0;

  const currentOrder = loyalty.orderPoints.find(
    (orderPoint) => orderPoint.orderId === orderId,
  );

  return Number(currentOrder?.points || 0);
}

function PublicLoyaltySummaryCard({
  loyalty,
  formatMoney,
}: {
  loyalty: PublicOrderHistoryLoyalty;
  formatMoney: (value: number | null | undefined) => string;
}) {
  const pointsToRedeem = Number(loyalty.pointsToRedeem || 0);
  const discountValue = Number(loyalty.discountValue || 0);
  const moneyPerPoint = Number(loyalty.moneyPerPoint || 0);

  return (
    <div className="mt-5 overflow-hidden rounded-3xl border border-[var(--menuzi-brand-border)] bg-white shadow-sm dark:border-[var(--menuzi-brand-border)] dark:bg-neutral-900">
      <div className="bg-[var(--menuzi-brand-soft)] p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[var(--menuzi-brand-text)] shadow-sm dark:bg-neutral-950">
            <Gift className="h-5 w-5" />
          </div>

          <div className="min-w-0">
            <p className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
              Seus pontos de fidelidade
            </p>

            <p className="mt-1 text-xs leading-5 text-neutral-600 dark:text-neutral-300">
              {loyalty.customerFound
                ? "Saldo calculado com base nos pedidos feitos neste telefone."
                : "Você ainda não possui pontos vinculados a este telefone."}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 p-4">
        <div className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-950">
          <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            Saldo
          </p>

          <p className="mt-1 text-lg font-bold text-[var(--menuzi-brand-text)]">
            {Number(loyalty.pointsBalance || 0)} pts
          </p>
        </div>

        <div className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-950">
          <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            Ganhos
          </p>

          <p className="mt-1 text-lg font-bold text-neutral-950 dark:text-neutral-50">
            {Number(loyalty.totalAddedPoints || 0)}
          </p>
        </div>

        <div className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-950">
          <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            Usados
          </p>

          <p className="mt-1 text-lg font-bold text-neutral-950 dark:text-neutral-50">
            {Number(loyalty.totalRedeemedPoints || 0)}
          </p>
        </div>
      </div>

      {(pointsToRedeem > 0 || moneyPerPoint > 0 || loyalty.description) && (
        <div className="border-t border-neutral-100 px-4 py-4 dark:border-neutral-800">
          {loyalty.rewardAvailable ? (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-3 dark:border-green-500/20 dark:bg-green-500/10">
              <p className="text-sm font-semibold text-green-700 dark:text-green-300">
                Você já tem pontos para resgatar.
              </p>

              {discountValue > 0 && (
                <p className="mt-1 text-xs leading-5 text-green-700/80 dark:text-green-300/80">
                  Fale com o restaurante para usar {formatMoney(discountValue)} de desconto.
                </p>
              )}
            </div>
          ) : pointsToRedeem > 0 ? (
            <p className="text-sm leading-6 text-neutral-600 dark:text-neutral-300">
              Faltam{" "}
              <strong className="text-neutral-950 dark:text-neutral-50">
                {Number(loyalty.pointsMissingToRedeem || 0)} pontos
              </strong>{" "}
              para liberar o próximo resgate
              {discountValue > 0 ? ` de ${formatMoney(discountValue)}` : ""}.
            </p>
          ) : null}

          {loyalty.description ? (
            <p className="mt-2 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
              {loyalty.description}
            </p>
          ) : moneyPerPoint > 0 ? (
            <p className="mt-2 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
              A cada {formatMoney(moneyPerPoint)} em compras, você ganha 1 ponto.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

function getDigitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

export function PublicOrderHistory({
  slug,
  companyName,
  brandColor,
}: PublicOrderHistoryProps) {
  const [open, setOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orders, setOrders] = useState<PublicOrderHistoryOrder[]>([]);
  const [loyalty, setLoyalty] = useState<PublicOrderHistoryLoyalty | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const brandStyle = getBrandStyle(brandColor);
  const supabase = useMemo(() => createClient(), []);

  function closeModal() {
    setOpen(false);
  }

  async function fetchOrderHistory(silent = false) {
    const name = customerName.trim();
    const phone = customerPhone.trim();
    const normalizedPhone = getDigitsOnly(phone);

    if (name.length < 3 || normalizedPhone.length < 10) {
      return;
    }

    if (!silent) {
      setLoading(true);
    }

    try {
      const response = await fetch("/api/public-orders/history", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          slug,
          name,
          phone,
        }),
      });

      const result = (await response.json()) as PublicOrderHistoryResponse;

      if (!response.ok || !result.success) {
        if (!silent) {
          setErrorMessage(
            result.error || "Não foi possível buscar seus pedidos.",
          );
          setHasSearched(true);
        }

        return;
      }

      setOrders(Array.isArray(result.orders) ? result.orders : []);
      setLoyalty(result.loyalty || null);
      setHasSearched(true);
    } catch {
      if (!silent) {
        setErrorMessage("Erro inesperado ao buscar seus pedidos.");
        setHasSearched(true);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }

  async function handleSearchOrders(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = customerName.trim();
    const phone = customerPhone.trim();
    const normalizedPhone = getDigitsOnly(phone);

    setErrorMessage("");
    setHasSearched(false);
    setOrders([]);
    setLoyalty(null);

    if (name.length < 3) {
      setErrorMessage("Informe o nome usado no pedido.");
      return;
    }

    if (normalizedPhone.length < 10 || normalizedPhone.length > 13) {
      setErrorMessage("Informe um telefone válido com DDD.");
      return;
    }

    await fetchOrderHistory();
  }

  useEffect(() => {
    if (!open || !hasSearched || orders.length === 0) {
      return;
    }

    const currentOrderIds = new Set(orders.map((order) => order.id));

    const channel = supabase
      .channel(`public-order-history-component-${slug}-${getDigitsOnly(customerPhone)}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
        },
        (payload) => {
          const changedOrder = payload.new as { id?: string } | null;
          const changedOrderId = changedOrder?.id;

          if (changedOrderId && !currentOrderIds.has(changedOrderId)) {
            return;
          }

          void fetchOrderHistory(true);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "order_items",
        },
        () => {
          void fetchOrderHistory(true);
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [open, hasSearched, orders, customerPhone, slug, supabase]);

  return (
    <div style={brandStyle}>
      <div className="mb-5 rounded-3xl border border-[var(--menuzi-brand-border)] bg-white p-4 shadow-sm dark:border-[var(--menuzi-brand-border)] dark:bg-neutral-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--menuzi-brand-soft)] text-[var(--menuzi-brand-text)] dark:bg-[var(--menuzi-brand-soft)] dark:text-[var(--menuzi-brand-text)]">
              <ReceiptText className="h-5 w-5" />
            </div>

            <div>
              <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                Já pediu aqui antes?
              </p>

              <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                Consulte seus pedidos anteriores usando o nome e telefone
                informados no pedido.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--menuzi-brand)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--menuzi-brand-hover)] sm:w-fit"
          >
            <Search className="h-4 w-4" />
            Meus pedidos
          </button>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50">
          <div
            onClick={closeModal}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />

          <div className="absolute inset-x-4 top-8 mx-auto flex max-h-[92vh] max-w-2xl flex-col overflow-hidden rounded-[2rem] bg-white shadow-2xl dark:bg-neutral-950 sm:top-14">
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 p-5 dark:border-neutral-800">
              <div>
                <div className="flex items-center gap-2">
                  <ReceiptText className="h-5 w-5 text-[var(--menuzi-brand-text)]" />
                  <h3 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">
                    Meus pedidos
                  </h3>
                </div>

                <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                  Consulte os pedidos feitos no cardápio digital de{" "}
                  <strong>{companyName}</strong>.
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 transition hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800"
                aria-label="Fechar histórico de pedidos"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-5">
              <form
                onSubmit={handleSearchOrders}
                className="rounded-3xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Nome usado no pedido
                    </label>

                    <div className="flex h-11 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 transition focus-within:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950">
                      <User className="h-4 w-4 shrink-0 text-neutral-400" />

                      <input
                        type="text"
                        value={customerName}
                        onChange={(event) =>
                          setCustomerName(event.target.value)
                        }
                        placeholder="Ex: Lucas Henrique"
                        className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Telefone / WhatsApp
                    </label>

                    <div className="flex h-11 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 transition focus-within:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950">
                      <Phone className="h-4 w-4 shrink-0 text-neutral-400" />

                      <input
                        type="text"
                        value={customerPhone}
                        onChange={(event) =>
                          setCustomerPhone(event.target.value)
                        }
                        placeholder="Ex: 31999999999"
                        className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50"
                      />
                    </div>
                  </div>
                </div>

                {errorMessage && (
                  <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
                    <div className="flex gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--menuzi-brand)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--menuzi-brand-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Buscando pedidos...
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4" />
                      Buscar pedidos
                    </>
                  )}
                </button>

                <p className="mt-3 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                  Para sua segurança, a busca exige nome e telefone usados no
                  pedido. O sistema não exibe endereço ou dados sensíveis.
                </p>
              </form>

              {loyalty && (
                <PublicLoyaltySummaryCard
                  loyalty={loyalty}
                  formatMoney={formatMoney}
                />
              )}

              <div className="mt-5">
                {!hasSearched && orders.length === 0 && (
                  <div className="rounded-3xl border border-dashed border-neutral-300 p-6 text-center dark:border-neutral-800">
                    <PackageCheck className="mx-auto h-9 w-9 text-neutral-400" />

                    <p className="mt-3 font-semibold text-neutral-950 dark:text-neutral-50">
                      Consulte seus pedidos anteriores
                    </p>

                    <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                      Preencha os dados acima para buscar o histórico feito neste
                      cardápio.
                    </p>
                  </div>
                )}

                {hasSearched && !loading && orders.length === 0 && (
                  <div className="rounded-3xl border border-dashed border-neutral-300 p-6 text-center dark:border-neutral-800">
                    <ShoppingBag className="mx-auto h-9 w-9 text-neutral-400" />

                    <p className="mt-3 font-semibold text-neutral-950 dark:text-neutral-50">
                      Nenhum pedido encontrado
                    </p>

                    <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                      Confira se o nome e telefone são os mesmos usados no
                      pedido.
                    </p>
                  </div>
                )}

                {loyalty && (
                  <div className="mb-4 rounded-3xl border border-[var(--menuzi-brand-border)] bg-white p-4 shadow-sm dark:border-[var(--menuzi-brand-border)] dark:bg-neutral-900">
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-neutral-400">
                          Saldo de fidelidade
                        </p>

                        <p className="mt-1 text-sm leading-5 text-neutral-500 dark:text-neutral-400">
                          Pontos acumulados neste telefone.
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-2xl font-bold text-[var(--menuzi-brand-text)]">
                          {Number(loyalty.pointsBalance || 0)}
                        </p>

                        <p className="text-xs font-semibold text-neutral-400">
                          pontos
                        </p>
                      </div>
                    </div>

                    {Number(loyalty.pointsToRedeem || 0) > 0 && (
                      <div className="mt-3 rounded-2xl bg-neutral-50 px-3 py-2 text-xs leading-5 text-neutral-600 dark:bg-neutral-950 dark:text-neutral-300">
                        {loyalty.rewardAvailable ? (
                          <span>
                            Você já pode solicitar um resgate ao restaurante.
                          </span>
                        ) : (
                          <span>
                            Faltam{" "}
                            <strong>
                              {Number(loyalty.pointsMissingToRedeem || 0)}
                            </strong>{" "}
                            pontos para liberar o próximo resgate.
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {orders.length > 0 && (
                  <div className="space-y-3">
                    {orders.map((order) => {
                      const kitchenStatus = getKitchenStatusLabel(
                        order.kitchenStatus,
                      );
                      const paymentStatus = getPaymentStatusLabel(
                        order.paymentStatus,
                      );
                      const loyaltyPoints = getOrderLoyaltyPoints(
                        loyalty,
                        order.id,
                      );

                      return (
                        <details
                          key={order.id}
                          className="group overflow-hidden rounded-3xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900"
                        >
                          <summary className="flex cursor-pointer list-none items-start justify-between gap-4 p-4">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-full bg-[var(--menuzi-brand-soft)] px-3 py-1 text-xs font-bold text-[var(--menuzi-brand-text)] dark:bg-[var(--menuzi-brand-soft)] dark:text-[var(--menuzi-brand-text)]">
                                  Pedido #{order.orderNumber || "-"}
                                </span>

                                <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                                  {getOrderTypeLabel(order.orderType)}
                                </span>
                              </div>

                              <p className="mt-3 font-semibold text-neutral-950 dark:text-neutral-50">
                                {getCurrentTimelineLabel(order)}
                              </p>

                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3.5 w-3.5" />
                                  {formatDateTime(order.createdAt)}
                                </span>

                                {kitchenStatus && <span>{kitchenStatus}</span>}
                                {paymentStatus && <span>{paymentStatus}</span>}

                                {loyaltyPoints > 0 && (
                                  <span className="font-semibold text-[var(--menuzi-brand-text)]">
                                    +{loyaltyPoints} pts
                                  </span>
                                )}
                              </div>

                              <OrderStatusTimeline order={order} />
                            </div>

                            <div className="shrink-0 text-right">
                              <p className="font-semibold text-[var(--menuzi-brand-text)] dark:text-[var(--menuzi-brand-text)]">
                                {formatMoney(order.total)}
                              </p>

                              <ChevronDown className="ml-auto mt-2 h-5 w-5 text-neutral-400 transition group-open:rotate-180" />
                            </div>
                          </summary>

                          <div className="border-t border-neutral-100 p-4 dark:border-neutral-800">
                            <div className="space-y-3">
                              {order.items.map((item) => (
                                <div
                                  key={item.id}
                                  className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-950"
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                                        {Number(item.quantity || 0)}x{" "}
                                        {item.productName || "Produto"}
                                      </p>

                                      {item.options.length > 0 && (
                                        <div className="mt-1 space-y-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                                          {item.options.map((option) => (
                                            <p
                                              key={`${item.id}-${option.optionName}-${option.groupName}`}
                                            >
                                              + {option.optionName}
                                              {Number(option.priceDelta || 0) >
                                              0
                                                ? ` (${formatMoney(
                                                    option.priceDelta,
                                                  )})`
                                                : ""}
                                            </p>
                                          ))}
                                        </div>
                                      )}

                                      {item.notes && (
                                        <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                                          Obs: {item.notes}
                                        </p>
                                      )}
                                    </div>

                                    <p className="shrink-0 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                                      {formatMoney(item.total)}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>

                            <div className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
                              <div className="flex justify-between text-sm text-neutral-500 dark:text-neutral-400">
                                <span>Subtotal</span>
                                <span>{formatMoney(order.subtotal)}</span>
                              </div>

                              {Number(order.deliveryFee || 0) > 0 && (
                                <div className="mt-2 flex justify-between text-sm text-neutral-500 dark:text-neutral-400">
                                  <span>Entrega</span>
                                  <span>{formatMoney(order.deliveryFee)}</span>
                                </div>
                              )}

                              {Number(order.discount || 0) > 0 && (
                                <div className="mt-2 flex justify-between text-sm text-neutral-500 dark:text-neutral-400">
                                  <span>Desconto</span>
                                  <span>- {formatMoney(order.discount)}</span>
                                </div>
                              )}

                              <div className="mt-3 flex justify-between border-t border-neutral-200 pt-3 text-sm font-bold text-neutral-950 dark:border-neutral-800 dark:text-neutral-50">
                                <span>Total</span>
                                <span>{formatMoney(order.total)}</span>
                              </div>
                            </div>
                          </div>
                        </details>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}