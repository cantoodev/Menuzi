"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChefHat, Printer, ReceiptText } from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { EmptyState } from "@/components/layout/empty-state";

type OrderOrigin = "counter" | "table" | "delivery" | "whatsapp" | "qr_code";

type OrderType = "pickup" | "delivery";

type KitchenPaperSize = "58mm" | "80mm";

type CompanyKitchenData = {
  name: string | null;
  logo_url: string | null;
  receipt_trade_name: string | null;
  receipt_address: string | null;
  receipt_phone: string | null;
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
  notes: string | null;
  canceled?: boolean | null;
  send_to_kitchen: boolean;
  kitchen_status: string | null;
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
  order_type: OrderType | null;
  status: string | null;
  kitchen_status: string | null;

  table_name: string | null;
  customer_name: string | null;
  customer_phone: string | null;

  delivery_zip_code: string | null;
  delivery_address: string | null;
  delivery_number: string | null;
  delivery_neighborhood: string | null;
  delivery_complement: string | null;
  delivery_reference: string | null;
  delivery_distance_km: number | null;
  delivery_estimated_time: string | null;

  notes: string | null;
  created_at: string;
  updated_at: string | null;

  order_items: OrderItem[] | null;
};

const originLabels: Record<OrderOrigin, string> = {
  counter: "PDV / Balcão",
  table: "Mesa / Comanda",
  delivery: "Delivery",
  whatsapp: "WhatsApp",
  qr_code: "Cardápio QR Code",
};

function formatDate(value: string | null | undefined) {
  if (!value) return "-";

  return new Date(value).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDistance(value: number | null | undefined) {
  if (value === null || value === undefined) return null;

  return `${Number(value).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} km`;
}

function getItems(order: Order | null): OrderItem[] {
  return order?.order_items || [];
}

function getActiveItems(order: Order | null) {
  return getItems(order).filter((item) => !item.canceled);
}

function getKitchenPrintableItems(order: Order | null) {
  const activeItems = getActiveItems(order);
  const kitchenItems = activeItems.filter((item) => item.send_to_kitchen);

  return kitchenItems.length > 0 ? kitchenItems : activeItems;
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
  if (!item.products) return null;

  if (Array.isArray(item.products)) {
    return item.products[0]?.description || null;
  }

  return item.products.description || null;
}

function getItemOptions(item: OrderItem) {
  return item.order_item_options || [];
}

function groupItemOptions(item: OrderItem) {
  return getItemOptions(item).reduce<Record<string, OrderItemOption[]>>(
    (acc, option) => {
      const groupName = option.group_name || "Adicionais";

      if (!acc[groupName]) {
        acc[groupName] = [];
      }

      acc[groupName].push(option);

      return acc;
    },
    {},
  );
}

function getManualItemNotes(item: OrderItem) {
  const itemOptions = getItemOptions(item);

  if (!item.notes) return null;

  if (itemOptions.length === 0) return item.notes;

  const groupNames = Array.from(
    new Set(
      itemOptions
        .map((option) => option.group_name)
        .filter(Boolean) as string[],
    ),
  );

  const filteredLines = item.notes
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => {
      if (!line) return false;

      return !groupNames.some((groupName) =>
        line.toLowerCase().startsWith(`${groupName.toLowerCase()}:`),
      );
    });

  return filteredLines.join("\n") || null;
}

function getOriginLabel(order: Order | null) {
  if (!order?.origin) return "Origem não definida";

  return originLabels[order.origin] || order.origin;
}

function getOrderTypeLabel(order: Order | null) {
  if (order?.order_type === "delivery") return "Delivery";

  return "Retirada";
}

function getCustomerLabel(order: Order | null) {
  if (!order) return null;

  if (order.table_name) return order.table_name;
  if (order.customer_name) return order.customer_name;

  return null;
}

function getDeliveryAddress(order: Order | null) {
  if (!order || order.order_type !== "delivery") return null;

  const address = [
    order.delivery_address,
    order.delivery_number ? `nº ${order.delivery_number}` : null,
    order.delivery_neighborhood,
  ]
    .filter(Boolean)
    .join(", ");

  return address || null;
}

function getStoreName(companyData: CompanyKitchenData | null) {
  return companyData?.receipt_trade_name || companyData?.name || "Menuzi";
}

function normalizePaperSize(value: string | null): KitchenPaperSize {
  if (value === "58mm") return "58mm";

  return "80mm";
}

function getStatusLabel(status: string | null | undefined) {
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

function getKitchenStatusLabel(status: string | null | undefined) {
  if (status === "pending") return "Recebido";
  if (status === "preparing") return "Em preparo";
  if (status === "ready") return "Pronto";
  if (status === "out_for_delivery") return "Saiu para entrega";
  if (status === "delivered") return "Entregue";
  if (status === "canceled") return "Cancelado";

  return "Cozinha";
}


export default function PedidoViaCozinhaPage() {
  const supabase = useMemo(() => createClient(), []);
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const orderId = params.id;

  const [order, setOrder] = useState<Order | null>(null);
  const [companyData, setCompanyData] = useState<CompanyKitchenData | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [paperSize, setPaperSize] = useState<KitchenPaperSize>(
    normalizePaperSize(searchParams.get("paper")),
  );
  const [autoPrinted, setAutoPrinted] = useState(false);

  const getCompanyData = useCallback(
    async (companyId: string) => {
      const { data } = await supabase
        .from("companies")
        .select(
          `
          name,
          logo_url,
          receipt_trade_name,
          receipt_address,
          receipt_phone
        `,
        )
        .eq("id", companyId)
        .limit(1);

      setCompanyData((data?.[0] || null) as CompanyKitchenData | null);
    },
    [supabase],
  );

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
        order_type,
        status,
        kitchen_status,
        table_name,
        customer_name,
        customer_phone,
        delivery_zip_code,
        delivery_address,
        delivery_number,
        delivery_neighborhood,
        delivery_complement,
        delivery_reference,
        delivery_distance_km,
        delivery_estimated_time,
        notes,
        created_at,
        updated_at,
        order_items (
          id,
          product_id,
          product_name,
          quantity,
          notes,
          canceled,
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

    const currentOrder = (data?.[0] || null) as unknown as Order | null;

    setOrder(currentOrder);

    if (currentOrder?.company_id) {
      await getCompanyData(currentOrder.company_id);
    }

    setLoading(false);
  }, [getCompanyData, orderId, supabase]);

  function handlePrint(selectedPaperSize: KitchenPaperSize) {
    setPaperSize(selectedPaperSize);

    window.setTimeout(() => {
      window.print();
    }, 100);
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

  useEffect(() => {
    const shouldAutoPrint = searchParams.get("print") === "1";

    if (!shouldAutoPrint || loading || !order || autoPrinted) return;

    const timeoutId = window.setTimeout(() => {
      window.print();
      setAutoPrinted(true);
    }, 600);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [autoPrinted, loading, order, searchParams]);

  const activeItems = getActiveItems(order);
  const kitchenItems = getKitchenPrintableItems(order);
  const deliveryAddress = getDeliveryAddress(order);
  const customerLabel = getCustomerLabel(order);
  const deliveryDistance = formatDistance(order?.delivery_distance_km);
  const importantNotes = kitchenItems
    .map((item) => getManualItemNotes(item))
    .filter(Boolean);

  const receiptPaperClass =
    paperSize === "58mm"
      ? "w-[58mm] max-w-[58mm] p-3 text-[11px]"
      : "w-[80mm] max-w-[80mm] p-4 text-xs";

  const receiptLogoClass =
    paperSize === "58mm"
      ? "mx-auto mb-2 max-h-14 max-w-[120px] object-contain"
      : "mx-auto mb-3 max-h-20 max-w-[180px] object-contain";

  if (loading) {
    return (
      <div className="mx-auto max-w-md py-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
        Carregando via da cozinha...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-md py-10">
        <EmptyState
          icon={ReceiptText}
          title="Pedido não encontrado"
          description="Não foi possível carregar a via da cozinha deste pedido."
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-100 px-4 py-6 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50 print:bg-white print:px-0 print:py-0">
      <style jsx global>{`
        @media print {
          @page {
            size: ${paperSize} auto;
            margin: 0;
          }

          html,
          body {
            width: ${paperSize} !important;
            min-width: ${paperSize} !important;
            max-width: ${paperSize} !important;
            background: white !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          .no-print {
            display: none !important;
          }

          .kitchen-page {
            width: ${paperSize} !important;
            min-width: ${paperSize} !important;
            max-width: ${paperSize} !important;
            background: white !important;
            padding: 0 !important;
            margin: 0 !important;
          }

          .kitchen-paper {
            width: ${paperSize} !important;
            min-width: ${paperSize} !important;
            max-width: ${paperSize} !important;
            border: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            padding: ${paperSize === "58mm" ? "8px" : "12px"} !important;
            color: #000 !important;
            background: #fff !important;
            margin: 0 !important;
          }

          .kitchen-paper * {
            color: #000 !important;
          }

          .kitchen-logo {
            max-width: ${paperSize === "58mm" ? "40mm" : "48mm"} !important;
            max-height: ${paperSize === "58mm" ? "18mm" : "22mm"} !important;
            object-fit: contain !important;
            margin-left: auto !important;
            margin-right: auto !important;
          }

          .kitchen-cut-line {
            display: block !important;
            margin-top: 8px !important;
            border-top: 1px dashed #000 !important;
          }
        }
      `}</style>

      <div className="no-print mx-auto mb-5 flex max-w-2xl flex-col gap-3 rounded-3xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href={`/pedidos/${order.id}`}
            className="inline-flex h-10 w-fit items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </Link>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPaperSize("58mm")}
              className={`inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-semibold transition ${
                paperSize === "58mm"
                  ? "bg-orange-500 text-white"
                  : "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              }`}
            >
              Prévia 58mm
            </button>

            <button
              type="button"
              onClick={() => setPaperSize("80mm")}
              className={`inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-semibold transition ${
                paperSize === "80mm"
                  ? "bg-orange-500 text-white"
                  : "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              }`}
            >
              Prévia 80mm
            </button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => handlePrint("58mm")}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 text-sm font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
          >
            <Printer className="h-4 w-4" />
            Imprimir 58mm
          </button>

          <button
            type="button"
            onClick={() => handlePrint("80mm")}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            <Printer className="h-4 w-4" />
            Imprimir 80mm
          </button>
        </div>

        <p className="text-xs leading-5 text-neutral-500 dark:text-neutral-400">
          Esta é uma via operacional para cozinha/produção. Ela não substitui o
          recibo do cliente.
        </p>
      </div>

      <div className="kitchen-page mx-auto flex justify-center print:block">
        <div
          className={`kitchen-paper rounded-3xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900 ${receiptPaperClass}`}
        >
          <header className="text-center">
            {companyData?.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={companyData.logo_url}
                alt={getStoreName(companyData)}
                className={`kitchen-logo ${receiptLogoClass}`}
              />
            )}

            <h1 className="text-sm font-bold uppercase tracking-wide">
              {getStoreName(companyData)}
            </h1>

            {companyData?.receipt_address && (
              <p className="mt-1 text-[11px] leading-4 text-neutral-500 dark:text-neutral-400">
                {companyData.receipt_address}
              </p>
            )}

            {companyData?.receipt_phone && (
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                Tel: {companyData.receipt_phone}
              </p>
            )}

            <div className="my-3 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

            <div className="rounded-xl border border-neutral-300 p-2 dark:border-neutral-700">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-500 dark:text-neutral-400">
                Via cozinha
              </p>

              <p className="mt-1 text-2xl font-black tracking-tight">
                Pedido #{order.order_number || "-"}
              </p>

              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                Criado em {formatDate(order.created_at)}
              </p>

              {order.updated_at && (
                <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                  Atualizado em {formatDate(order.updated_at)}
                </p>
              )}
            </div>
          </header>

          <section className="mt-4 space-y-1 text-[11px]">
            <div className="flex justify-between gap-3">
              <span className="text-neutral-500 dark:text-neutral-400">
                Origem
              </span>

              <span className="text-right font-medium">
                {getOriginLabel(order)}
              </span>
            </div>

            <div className="flex justify-between gap-3">
              <span className="text-neutral-500 dark:text-neutral-400">
                Tipo
              </span>

              <span className="text-right font-medium">
                {getOrderTypeLabel(order)}
              </span>
            </div>

            <div className="flex justify-between gap-3">
              <span className="text-neutral-500 dark:text-neutral-400">
                Status
              </span>

              <span className="text-right font-medium">
                {getStatusLabel(order.status)}
              </span>
            </div>

            {customerLabel && (
              <div className="flex justify-between gap-3">
                <span className="text-neutral-500 dark:text-neutral-400">
                  Cliente/Mesa
                </span>

                <span className="text-right font-medium">{customerLabel}</span>
              </div>
            )}

            {order.customer_phone && (
              <div className="flex justify-between gap-3">
                <span className="text-neutral-500 dark:text-neutral-400">
                  Telefone
                </span>

                <span className="text-right font-medium">
                  {order.customer_phone}
                </span>
              </div>
            )}
          </section>

          {deliveryAddress && (
            <section className="mt-3 rounded-xl border border-neutral-300 p-2 text-[11px] dark:border-neutral-700">
              <p className="flex items-center gap-1 font-bold uppercase tracking-wide">
                Delivery
              </p>

              <p className="mt-1 font-semibold">{deliveryAddress}</p>

              {order.delivery_zip_code && (
                <p className="mt-1 text-neutral-500 dark:text-neutral-400">
                  CEP: {order.delivery_zip_code}
                </p>
              )}

              {order.delivery_complement && (
                <p className="mt-1 text-neutral-500 dark:text-neutral-400">
                  Complemento: {order.delivery_complement}
                </p>
              )}

              {order.delivery_reference && (
                <p className="mt-1 text-neutral-500 dark:text-neutral-400">
                  Referência: {order.delivery_reference}
                </p>
              )}

              {(deliveryDistance || order.delivery_estimated_time) && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {deliveryDistance && (
                    <div className="rounded-lg border border-neutral-200 p-1.5 text-center dark:border-neutral-800">
                      <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
                        Distância
                      </p>

                      <p className="font-bold">{deliveryDistance}</p>
                    </div>
                  )}

                  {order.delivery_estimated_time && (
                    <div className="rounded-lg border border-neutral-200 p-1.5 text-center dark:border-neutral-800">
                      <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
                        Tempo
                      </p>

                      <p className="font-bold">{order.delivery_estimated_time}</p>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          <div className="my-3 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

          <section>
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-[11px] font-bold uppercase tracking-wide">
                Itens para produção
              </p>

              <span className="rounded-full border border-neutral-300 px-2 py-0.5 text-[10px] font-bold dark:border-neutral-700">
                {kitchenItems.length} item(ns)
              </span>
            </div>

            {kitchenItems.length === 0 ? (
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Nenhum item ativo encontrado.
              </p>
            ) : (
              <div className="space-y-3">
                {kitchenItems.map((item, index) => {
                  const groupedOptions = groupItemOptions(item);
                  const itemNotes = getManualItemNotes(item);
                  const productDescription = getProductDescription(item);

                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-neutral-300 p-2 dark:border-neutral-700"
                    >
                      <div className="flex items-start gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-[11px] font-black text-white dark:bg-white dark:text-neutral-950">
                          {index + 1}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-black uppercase leading-5">
                              {item.quantity}x {getProductName(item)}
                            </p>

                            {item.kitchen_status && (
                              <span className="shrink-0 rounded-full border border-neutral-300 px-2 py-0.5 text-[9px] font-bold uppercase dark:border-neutral-700">
                                {getKitchenStatusLabel(item.kitchen_status)}
                              </span>
                            )}
                          </div>

                          {productDescription && (
                            <p className="mt-1 text-[10px] leading-4 text-neutral-500 dark:text-neutral-400">
                              {productDescription}
                            </p>
                          )}
                        </div>
                      </div>

                      {Object.entries(groupedOptions).length > 0 && (
                        <div className="mt-2 space-y-2 border-t border-dashed border-neutral-300 pt-2 dark:border-neutral-700">
                          {Object.entries(groupedOptions).map(
                            ([groupName, options]) => (
                              <div key={groupName}>
                                <p className="text-[10px] font-bold uppercase tracking-wide">
                                  {groupName}
                                </p>

                                <div className="mt-1 space-y-0.5">
                                  {options.map((option) => {
                                    const optionQuantity = Number(
                                      option.quantity || 1,
                                    );

                                    return (
                                      <p
                                        key={option.id}
                                        className="text-[11px] leading-4 text-neutral-700 dark:text-neutral-300"
                                      >
                                        + {option.option_name}
                                        {optionQuantity > 1
                                          ? ` x${optionQuantity}`
                                          : ""}
                                      </p>
                                    );
                                  })}
                                </div>
                              </div>
                            ),
                          )}
                        </div>
                      )}

                      {itemNotes && (
                        <div className="mt-2 rounded-lg border border-neutral-300 p-2 dark:border-neutral-700">
                          <p className="text-[10px] font-bold uppercase tracking-wide">
                            Observação do item
                          </p>

                          <p className="mt-1 whitespace-pre-line text-[12px] font-semibold leading-5">
                            {itemNotes}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {(order.notes || importantNotes.length > 0) && (
            <>
              <div className="my-3 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

              <section className="rounded-xl border border-neutral-300 p-2 text-[11px] dark:border-neutral-700">
                <p className="font-bold uppercase tracking-wide">
                  Observações gerais
                </p>

                {order.notes && (
                  <p className="mt-2 whitespace-pre-line text-[12px] font-semibold leading-5">
                    {order.notes}
                  </p>
                )}

                {!order.notes && importantNotes.length > 0 && (
                  <p className="mt-2 text-neutral-500 dark:text-neutral-400">
                    Existem observações nos itens acima.
                  </p>
                )}
              </section>
            </>
          )}

          <div className="my-3 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

          <footer className="text-center text-[10px] text-neutral-500 dark:text-neutral-400">
            <p>Conferir todos os itens antes de finalizar.</p>
            <p className="mt-1">Menuzi · Via cozinha</p>
          </footer>

          <div className="kitchen-cut-line hidden" />
        </div>
      </div>
    </div>
  );
}
