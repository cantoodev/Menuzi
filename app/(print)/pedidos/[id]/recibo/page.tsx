"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Printer, ReceiptText } from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { EmptyState } from "@/components/layout/empty-state";

type OrderOrigin = "counter" | "table" | "delivery" | "whatsapp" | "qr_code";

type OrderType = "pickup" | "delivery";

type ReceiptPaperSize = "58mm" | "80mm";

type Payment = {
  payment_method: string;
  amount: number;
};

type CompanyReceiptData = {
  name: string | null;
  logo_url: string | null;
  receipt_trade_name: string | null;
  receipt_document: string | null;
  receipt_address: string | null;
  receipt_phone: string | null;
  receipt_footer_message: string | null;
  service_fee_percent: number | null;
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

  table_name: string | null;
  customer_name: string | null;
  customer_phone: string | null;

  delivery_zip_code: string | null;
  delivery_address: string | null;
  delivery_number: string | null;
  delivery_neighborhood: string | null;
  delivery_complement: string | null;
  delivery_reference: string | null;

  subtotal: number | null;
  delivery_fee: number | null;
  discount: number | null;
  total: number;
  notes: string | null;
  created_at: string;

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

function shouldApplyServiceFee(order: Order | null) {
  return order?.origin === "table" || Boolean(order?.table_name);
}

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatPercent(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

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
  return Number(item.total ?? getItemPrice(item) * Number(item.quantity));
}

function getItemOptions(item: OrderItem) {
  return item.order_item_options || [];
}

function getItemOptionsTotal(item: OrderItem) {
  return getItemOptions(item).reduce((acc, option) => {
    return acc + Number(option.price_delta || 0) * Number(option.quantity || 1);
  }, 0);
}

function getManualItemNotes(item: OrderItem) {
  const itemOptions = getItemOptions(item);

  if (!item.notes) return null;

  if (itemOptions.length === 0) return item.notes;

  const groupNames = Array.from(
    new Set(
      itemOptions
        .map((option) => option.group_name)
        .filter(Boolean) as string[]
    )
  );

  const filteredLines = item.notes
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => {
      if (!line) return false;

      return !groupNames.some((groupName) =>
        line.toLowerCase().startsWith(`${groupName.toLowerCase()}:`)
      );
    });

  return filteredLines.join("\n") || null;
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

function getReceiptStoreName(companyReceiptData: CompanyReceiptData | null) {
  return (
    companyReceiptData?.receipt_trade_name ||
    companyReceiptData?.name ||
    "Menuzi"
  );
}

function getReceiptFooterMessage(companyReceiptData: CompanyReceiptData | null) {
  return (
    companyReceiptData?.receipt_footer_message || "Obrigado pela preferência!"
  );
}

export default function PedidoReciboPage() {
  const supabase = useMemo(() => createClient(), []);
  const params = useParams<{ id: string }>();
  const orderId = params.id;

  const [order, setOrder] = useState<Order | null>(null);
  const [companyReceiptData, setCompanyReceiptData] =
    useState<CompanyReceiptData | null>(null);
  const [loading, setLoading] = useState(true);
  const [paperSize, setPaperSize] = useState<ReceiptPaperSize>("80mm");

  const getCompanyReceiptData = useCallback(
    async (companyId: string) => {
      const { data, error } = await supabase
        .from("companies")
        .select(
          `
          name,
          logo_url,
          receipt_trade_name,
          receipt_document,
          receipt_address,
          receipt_phone,
          receipt_footer_message,
          service_fee_percent
        `
        )
        .eq("id", companyId)
        .limit(1);

      if (error) {
        return;
      }

      setCompanyReceiptData((data?.[0] || null) as CompanyReceiptData | null);
    },
    [supabase]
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
        table_name,
        customer_name,
        customer_phone,
        delivery_zip_code,
        delivery_address,
        delivery_number,
        delivery_neighborhood,
        delivery_complement,
        delivery_reference,
        subtotal,
        delivery_fee,
        discount,
        total,
        notes,
        created_at,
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
      `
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
      await getCompanyReceiptData(currentOrder.company_id);
    }

    setLoading(false);
  }, [getCompanyReceiptData, orderId, supabase]);

  function handlePrint(selectedPaperSize: ReceiptPaperSize) {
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

  const activeItems = getActiveItems(order);
  const payments = getPayments(order);

  const itemsTotal = activeItems.reduce((acc, item) => {
    return acc + getItemTotal(item);
  }, 0);

  const subtotalValue = Number(order?.subtotal ?? itemsTotal);
  const serviceFeePercent = Number(companyReceiptData?.service_fee_percent || 0);
  const applyServiceFee = shouldApplyServiceFee(order);

  const serviceFeeAmount =
    applyServiceFee && serviceFeePercent > 0
      ? Number(((itemsTotal * serviceFeePercent) / 100).toFixed(2))
      : 0;

  const receiptTotal = Math.max(
    subtotalValue +
      serviceFeeAmount +
      Number(order?.delivery_fee || 0) -
      Number(order?.discount || 0),
    0
  );

  const paymentTotal = payments.reduce((acc, payment) => {
    return acc + Number(payment.amount || 0);
  }, 0);

  const deliveryAddress = getDeliveryAddress(order);
  const customerLabel = getCustomerLabel(order);

  const receiptPaperClass =
    paperSize === "58mm"
      ? "w-[58mm] max-w-[58mm] p-3 text-[11px]"
      : "w-[80mm] max-w-[80mm] p-4 text-xs";

  const receiptLogoClass =
    paperSize === "58mm"
      ? "receipt-logo mx-auto mb-2 max-h-14 max-w-[120px] object-contain"
      : "receipt-logo mx-auto mb-3 max-h-20 max-w-[180px] object-contain";

  if (loading) {
    return (
      <div className="mx-auto max-w-md py-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
        Carregando recibo...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-md py-10">
        <EmptyState
          icon={ReceiptText}
          title="Pedido não encontrado"
          description="Não foi possível carregar o recibo deste pedido."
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

          .receipt-page {
            width: ${paperSize} !important;
            min-width: ${paperSize} !important;
            max-width: ${paperSize} !important;
            background: white !important;
            padding: 0 !important;
            margin: 0 !important;
          }

          .receipt-paper {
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

          .receipt-paper * {
            color: #000 !important;
          }

          .receipt-logo {
            max-width: ${paperSize === "58mm" ? "40mm" : "48mm"} !important;
            max-height: ${paperSize === "58mm" ? "18mm" : "22mm"} !important;
            object-fit: contain !important;
            margin-left: auto !important;
            margin-right: auto !important;
          }

          .receipt-cut-line {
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
          Para impressoras térmicas, escolha o mesmo tamanho no diálogo de
          impressão do navegador e desative cabeçalhos/rodapés do navegador.
        </p>
      </div>

      <div className="receipt-page mx-auto flex justify-center print:block">
        <div
          className={`receipt-paper rounded-3xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900 ${receiptPaperClass}`}
        >
          <header className="text-center">
            {companyReceiptData?.logo_url && (
              <img
                src={companyReceiptData.logo_url}
                alt={getReceiptStoreName(companyReceiptData)}
                className={receiptLogoClass}
              />
            )}

            <h1 className="text-sm font-bold uppercase tracking-wide">
              {getReceiptStoreName(companyReceiptData)}
            </h1>

            {companyReceiptData?.receipt_document && (
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                {companyReceiptData.receipt_document}
              </p>
            )}

            {companyReceiptData?.receipt_address && (
              <p className="mt-1 text-[11px] leading-4 text-neutral-500 dark:text-neutral-400">
                {companyReceiptData.receipt_address}
              </p>
            )}

            {companyReceiptData?.receipt_phone && (
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                Tel: {companyReceiptData.receipt_phone}
              </p>
            )}

            <p className="mt-2 text-[11px] text-neutral-500 dark:text-neutral-400">
              Recibo não fiscal
            </p>

            <div className="my-3 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

            <p className="text-sm font-bold">
              Pedido #{order.order_number || "-"}
            </p>

            <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
              {formatDate(order.created_at)}
            </p>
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
            <section className="mt-3 rounded-xl border border-neutral-200 p-2 text-[11px] dark:border-neutral-800">
              <p className="font-semibold">Entrega</p>

              <p className="mt-1 text-neutral-600 dark:text-neutral-300">
                {deliveryAddress}
              </p>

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
            </section>
          )}

          <div className="my-3 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

          <section>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide">
              Itens
            </p>

            {activeItems.length === 0 ? (
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Nenhum item ativo encontrado.
              </p>
            ) : (
              <div className="space-y-3">
                {activeItems.map((item) => {
                  const itemPrice = getItemPrice(item);
                  const itemTotal = getItemTotal(item);

                  return (
                    <div key={item.id} className="text-[11px]">
                      <div className="flex justify-between gap-2">
                        <span className="font-medium">
                          {getProductName(item)}
                        </span>

                        <span className="shrink-0 font-semibold">
                          {formatMoney(itemTotal)}
                        </span>
                      </div>

                      <div className="mt-1 flex justify-between gap-3 text-neutral-500 dark:text-neutral-400">
                        <span>
                          {item.quantity} x {formatMoney(itemPrice)}
                        </span>
                      </div>

                      {getItemOptions(item).length > 0 && (
                        <div className="mt-1 space-y-1">
                          {getItemOptions(item).map((option) => {
                            const optionQuantity = Number(option.quantity || 1);
                            const optionTotal =
                              Number(option.price_delta || 0) * optionQuantity;

                            return (
                              <div
                                key={option.id}
                                className="flex justify-between gap-2 text-neutral-500 dark:text-neutral-400"
                              >
                                <span>
                                  + {option.option_name}
                                  {optionQuantity > 1
                                    ? ` x${optionQuantity}`
                                    : ""}
                                </span>

                                {optionTotal > 0 && (
                                  <span className="shrink-0">
                                    {formatMoney(optionTotal)}
                                  </span>
                                )}
                              </div>
                            );
                          })}

                          {getItemOptionsTotal(item) > 0 && (
                            <div className="flex justify-between gap-2 text-neutral-500 dark:text-neutral-400">
                              <span>Total dos acréscimos</span>

                              <span className="shrink-0">
                                {formatMoney(getItemOptionsTotal(item))}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {getManualItemNotes(item) && (
                        <p className="mt-1 whitespace-pre-line text-neutral-500 dark:text-neutral-400">
                          Obs: {getManualItemNotes(item)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <div className="my-3 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

          <section className="space-y-1.5 text-[11px]">
            <div className="flex justify-between gap-3">
              <span className="text-neutral-500 dark:text-neutral-400">
                Itens ativos
              </span>

              <span className="font-medium">{formatMoney(itemsTotal)}</span>
            </div>

            <div className="flex justify-between gap-3">
              <span className="text-neutral-500 dark:text-neutral-400">
                Subtotal
              </span>

              <span className="font-medium">{formatMoney(subtotalValue)}</span>
            </div>

            {applyServiceFee && serviceFeePercent > 0 && (
              <div className="flex justify-between gap-3">
                <span className="text-neutral-500 dark:text-neutral-400">
                  Taxa de serviço ({formatPercent(serviceFeePercent)}%)
                </span>

                <span className="font-medium">
                  {formatMoney(serviceFeeAmount)}
                </span>
              </div>
            )}

            <div className="flex justify-between gap-3">
              <span className="text-neutral-500 dark:text-neutral-400">
                Frete
              </span>

              <span className="font-medium">
                {formatMoney(order.delivery_fee)}
              </span>
            </div>

            <div className="flex justify-between gap-3">
              <span className="text-neutral-500 dark:text-neutral-400">
                Desconto
              </span>

              <span className="font-medium">
                {formatMoney(order.discount)}
              </span>
            </div>

            <div className="border-t border-dashed border-neutral-300 pt-2 dark:border-neutral-700">
              <div className="flex justify-between gap-3">
                <span className="text-sm font-bold">Total</span>

                <span className="text-sm font-bold">
                  {formatMoney(receiptTotal)}
                </span>
              </div>
            </div>
          </section>

          <div className="my-3 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

          <section>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide">
              Pagamento
            </p>

            {payments.length === 0 ? (
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Nenhum pagamento registrado.
              </p>
            ) : (
              <div className="space-y-1.5 text-[11px]">
                {payments.map((payment, index) => (
                  <div
                    key={`${payment.payment_method}-${index}`}
                    className="flex justify-between gap-3"
                  >
                    <span className="text-neutral-500 dark:text-neutral-400">
                      {getPaymentMethodLabel(payment.payment_method)}
                    </span>

                    <span className="font-medium">
                      {formatMoney(payment.amount)}
                    </span>
                  </div>
                ))}

                <div className="border-t border-dashed border-neutral-300 pt-2 dark:border-neutral-700">
                  <div className="flex justify-between gap-3">
                    <span className="font-semibold">Total recebido</span>

                    <span className="font-semibold">
                      {formatMoney(paymentTotal)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </section>

          {order.notes && (
            <>
              <div className="my-3 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

              <section className="text-[11px]">
                <p className="font-bold uppercase tracking-wide">Observações</p>

                <p className="mt-2 text-neutral-600 dark:text-neutral-300">
                  {order.notes}
                </p>
              </section>
            </>
          )}

          <div className="my-3 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

          <footer className="text-center text-[10px] text-neutral-500 dark:text-neutral-400">
            <p>{getReceiptFooterMessage(companyReceiptData)}</p>
            <p className="mt-1">Menuzi</p>
          </footer>

          <div className="receipt-cut-line hidden" />
        </div>
      </div>
    </div>
  );
}