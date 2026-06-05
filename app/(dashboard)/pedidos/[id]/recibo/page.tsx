"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Printer, ReceiptText } from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { EmptyState } from "@/components/layout/empty-state";

type OrderOrigin = "counter" | "table" | "delivery" | "whatsapp" | "qr_code";

type OrderType = "pickup" | "delivery";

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

export default function PedidoReciboPage() {
  const supabase = createClient();
  const params = useParams();
  const orderId = params.id as string;

  const [order, setOrder] = useState<Order | null>(null);
  const [companyReceiptData, setCompanyReceiptData] =
    useState<CompanyReceiptData | null>(null);
  const [loading, setLoading] = useState(true);

  async function getOrder() {
    setLoading(true);

    const { data, error } = await supabase
      .from("orders")
      .select(`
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
      `)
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
  }

  async function getCompanyReceiptData(companyId: string) {
    const { data, error } = await supabase
      .from("companies")
      .select(`
        name,
        logo_url,
        receipt_trade_name,
        receipt_document,
        receipt_address,
        receipt_phone,
        receipt_footer_message,
        service_fee_percent
      `)
      .eq("id", companyId)
      .limit(1);

    if (error) {
      return;
    }

    setCompanyReceiptData((data?.[0] || null) as CompanyReceiptData | null);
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

  function getPayments(): Payment[] {
    if (!order?.payments) return [];

    if (Array.isArray(order.payments)) {
      return order.payments;
    }

    return [order.payments];
  }

  function getItems(): OrderItem[] {
    return order?.order_items || [];
  }

  function getActiveItems() {
    return getItems().filter((item) => !item.canceled);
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
      return (
        acc +
        Number(option.price_delta || 0) * Number(option.quantity || 1)
      );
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

  function getOriginLabel() {
    if (!order?.origin) return "Origem não definida";

    return originLabels[order.origin] || order.origin;
  }

  function getOrderTypeLabel() {
    if (order?.order_type === "delivery") return "Delivery";

    return "Retirada";
  }

  function getCustomerLabel() {
    if (!order) return null;

    if (order.table_name) return order.table_name;
    if (order.customer_name) return order.customer_name;

    return null;
  }

  function getDeliveryAddress() {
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

  function getReceiptStoreName() {
    return (
      companyReceiptData?.receipt_trade_name ||
      companyReceiptData?.name ||
      "Menuzi"
    );
  }

  function getReceiptFooterMessage() {
    return (
      companyReceiptData?.receipt_footer_message ||
      "Obrigado pela preferência!"
    );
  }

  function handlePrint() {
    window.print();
  }

  useEffect(() => {
    if (!orderId) return;

    getOrder();
  }, [orderId]);

  const activeItems = useMemo(() => {
    return getActiveItems();
  }, [order]);

  const payments = getPayments();

  const itemsTotal = useMemo(() => {
    return activeItems.reduce((acc, item) => {
      return acc + getItemTotal(item);
    }, 0);
  }, [activeItems]);

  const subtotalValue = useMemo(() => {
    return Number(order?.subtotal ?? itemsTotal);
  }, [order, itemsTotal]);

  const serviceFeePercent = useMemo(() => {
    return Number(companyReceiptData?.service_fee_percent || 0);
  }, [companyReceiptData]);

  const serviceFeeAmount = useMemo(() => {
    if (serviceFeePercent <= 0) return 0;

    return Number(((itemsTotal * serviceFeePercent) / 100).toFixed(2));
  }, [itemsTotal, serviceFeePercent]);

  const receiptTotal = useMemo(() => {
    const deliveryFee = Number(order?.delivery_fee || 0);
    const discount = Number(order?.discount || 0);

    return Math.max(subtotalValue + serviceFeeAmount + deliveryFee - discount, 0);
  }, [order, subtotalValue, serviceFeeAmount]);

  const paymentTotal = useMemo(() => {
    return payments.reduce((acc, payment) => {
      return acc + Number(payment.amount || 0);
    }, 0);
  }, [payments]);

  const deliveryAddress = getDeliveryAddress();
  const customerLabel = getCustomerLabel();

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
            size: 80mm auto;
            margin: 0;
          }

          body {
            background: white !important;
          }

          .no-print {
            display: none !important;
          }

          .receipt-paper {
            width: 80mm !important;
            max-width: 80mm !important;
            border: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            padding: 12px !important;
            color: #000 !important;
            background: #fff !important;
          }

          .receipt-paper * {
            color: #000 !important;
          }

          .receipt-logo {
            max-width: 48mm !important;
            max-height: 22mm !important;
            object-fit: contain !important;
            margin-left: auto !important;
            margin-right: auto !important;
          }
        }
      `}</style>

      <div className="no-print mx-auto mb-5 flex max-w-md items-center justify-between gap-3">
        <Link
          href={`/pedidos/${order.id}`}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Link>

        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
        >
          <Printer className="h-4 w-4" />
          Imprimir
        </button>
      </div>

      <div className="receipt-paper mx-auto max-w-md rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 print:mx-0">
        <header className="text-center">
          {companyReceiptData?.logo_url && (
            <img
              src={companyReceiptData.logo_url}
              alt={getReceiptStoreName()}
              className="receipt-logo mx-auto mb-3 max-h-20 max-w-[180px] object-contain"
            />
          )}

          <h1 className="text-lg font-bold uppercase tracking-wide">
            {getReceiptStoreName()}
          </h1>

          {companyReceiptData?.receipt_document && (
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              {companyReceiptData.receipt_document}
            </p>
          )}

          {companyReceiptData?.receipt_address && (
            <p className="mt-1 text-xs leading-4 text-neutral-500 dark:text-neutral-400">
              {companyReceiptData.receipt_address}
            </p>
          )}

          {companyReceiptData?.receipt_phone && (
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              Tel: {companyReceiptData.receipt_phone}
            </p>
          )}

          <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
            Recibo não fiscal
          </p>

          <div className="my-4 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

          <p className="text-sm font-bold">
            Pedido #{order.order_number || "-"}
          </p>

          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {formatDate(order.created_at)}
          </p>
        </header>

        <section className="mt-5 space-y-1 text-xs">
          <div className="flex justify-between gap-3">
            <span className="text-neutral-500 dark:text-neutral-400">
              Origem
            </span>
            <span className="font-medium">{getOriginLabel()}</span>
          </div>

          <div className="flex justify-between gap-3">
            <span className="text-neutral-500 dark:text-neutral-400">Tipo</span>
            <span className="font-medium">{getOrderTypeLabel()}</span>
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
              <span className="font-medium">{order.customer_phone}</span>
            </div>
          )}
        </section>

        {deliveryAddress && (
          <section className="mt-4 rounded-xl border border-neutral-200 p-3 text-xs dark:border-neutral-800">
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

        <div className="my-4 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

        <section>
          <p className="mb-3 text-xs font-bold uppercase tracking-wide">
            Itens
          </p>

          {activeItems.length === 0 ? (
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Nenhum item ativo encontrado.
            </p>
          ) : (
            <div className="space-y-3">
              {activeItems.map((item) => {
                const itemPrice = getItemPrice(item);
                const itemTotal = getItemTotal(item);

                return (
                  <div key={item.id} className="text-xs">
                    <div className="flex justify-between gap-3">
                      <span className="font-medium">{getProductName(item)}</span>
                      <span className="font-semibold">
                        {formatMoney(itemTotal)}
                      </span>
                    </div>

                    <div className="mt-1 flex justify-between gap-3 text-neutral-500 dark:text-neutral-400">
                      <span>
                        {item.quantity} x {formatMoney(itemPrice)}
                      </span>
                    </div>

                    {getItemOptions(item).length > 0 && (
                      <div className="mt-2 space-y-1">
                        {getItemOptions(item).map((option) => {
                          const optionQuantity = Number(option.quantity || 1);
                          const optionTotal =
                            Number(option.price_delta || 0) * optionQuantity;

                          return (
                            <div
                              key={option.id}
                              className="flex justify-between gap-3 text-neutral-500 dark:text-neutral-400"
                            >
                              <span>
                                + {option.option_name}
                                {optionQuantity > 1 ? ` x${optionQuantity}` : ""}
                              </span>

                              {optionTotal > 0 && (
                                <span>{formatMoney(optionTotal)}</span>
                              )}
                            </div>
                          );
                        })}

                        {getItemOptionsTotal(item) > 0 && (
                          <div className="flex justify-between gap-3 text-neutral-500 dark:text-neutral-400">
                            <span>Total dos acréscimos</span>
                            <span>{formatMoney(getItemOptionsTotal(item))}</span>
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

        <div className="my-4 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

        <section className="space-y-2 text-xs">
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

          {serviceFeePercent > 0 && (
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
            <span className="font-medium">{formatMoney(order.delivery_fee)}</span>
          </div>

          <div className="flex justify-between gap-3">
            <span className="text-neutral-500 dark:text-neutral-400">
              Desconto
            </span>
            <span className="font-medium">{formatMoney(order.discount)}</span>
          </div>

          <div className="border-t border-dashed border-neutral-300 pt-3 dark:border-neutral-700">
            <div className="flex justify-between gap-3">
              <span className="text-sm font-bold">Total</span>
              <span className="text-sm font-bold">
                {formatMoney(receiptTotal)}
              </span>
            </div>
          </div>
        </section>

        <div className="my-4 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

        <section>
          <p className="mb-3 text-xs font-bold uppercase tracking-wide">
            Pagamento
          </p>

          {payments.length === 0 ? (
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Nenhum pagamento registrado.
            </p>
          ) : (
            <div className="space-y-2 text-xs">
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
            <div className="my-4 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

            <section className="text-xs">
              <p className="font-bold uppercase tracking-wide">Observações</p>
              <p className="mt-2 text-neutral-600 dark:text-neutral-300">
                {order.notes}
              </p>
            </section>
          </>
        )}

        <div className="my-4 border-t border-dashed border-neutral-300 dark:border-neutral-700" />

        <footer className="text-center text-[11px] text-neutral-500 dark:text-neutral-400">
          <p>{getReceiptFooterMessage()}</p>
          <p className="mt-1">Menuzi</p>
        </footer>
      </div>
    </div>
  );
}
