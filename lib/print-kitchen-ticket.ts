export type KitchenStatus =
  | "pending"
  | "preparing"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "canceled";

export type OrderStatus =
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

export type PaymentStatus = "pending" | "paid" | "partial" | "canceled" | "refunded";

export type OrderType = "pickup" | "delivery";

export type OrderOrigin = "counter" | "table" | "delivery" | "whatsapp" | "qr_code";

export type OrderPrintVia = "kitchen" | "delivery" | "customer";

export type CompanyReceiptData = {
  name?: string | null;
  logo_url?: string | null;
  address?: string | null;
  whatsapp?: string | null;
  receipt_trade_name?: string | null;
  receipt_document?: string | null;
  receipt_address?: string | null;
  receipt_phone?: string | null;
  receipt_footer_message?: string | null;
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

type PrintKitchenOrderOptions = {
  targetWindow?: Window | null;
  type?: OrderPrintVia;
  company?: CompanyReceiptData | null;
  autoPrint?: boolean;
  includeAllActiveItems?: boolean;
};

const MENUZI_FOOTER_TEXT = "Pedido realizado via Menuzi";
const MENUZI_FOOTER_URL = "www.menuzi.com.br";

const originLabels: Record<OrderOrigin, string> = {
  counter: "PDV / Balcão",
  table: "Mesa / Comanda",
  delivery: "Delivery",
  whatsapp: "WhatsApp",
  qr_code: "Cardápio QR Code",
};

function escapeHtml(value: string | number | null | undefined) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalizeText(value: string | null | undefined) {
  const normalized = String(value || "").trim();

  return normalized.length > 0 ? normalized : null;
}

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatDate(value: string | null | undefined) {
  if (!value) return "-";

  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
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

function getPayments(order: Order): Payment[] {
  if (!order.payments) return [];

  if (Array.isArray(order.payments)) {
    return order.payments;
  }

  return [order.payments];
}

function getActiveItems(order: Order) {
  return (order.order_items || []).filter((item) => !item.canceled);
}

function getKitchenItems(order: Order, includeAllActiveItems = false) {
  const activeItems = getActiveItems(order);

  if (includeAllActiveItems) {
    return activeItems;
  }

  return activeItems.filter((item) => {
    return item.send_to_kitchen !== false && item.kitchen_status !== "canceled";
  });
}

function getItemUnitPrice(item: OrderItem) {
  return Number(item.unit_price ?? item.price ?? 0);
}

function getItemTotal(item: OrderItem) {
  if (item.total !== null && item.total !== undefined) {
    return Number(item.total);
  }

  return getItemUnitPrice(item) * Number(item.quantity || 0);
}

function getSubtotal(order: Order) {
  if (order.subtotal !== null && order.subtotal !== undefined) {
    return Number(order.subtotal);
  }

  return getActiveItems(order).reduce((acc, item) => acc + getItemTotal(item), 0);
}

function getTotal(order: Order) {
  const subtotal = getSubtotal(order);
  const deliveryFee = Number(order.delivery_fee || 0);
  const discount = Number(order.discount || 0);

  return Number(order.total || subtotal + deliveryFee - discount);
}

function getOrderTypeLabel(orderType: OrderType | null) {
  if (orderType === "delivery") return "Delivery";

  return "Retirada";
}

function getOriginLabel(origin: OrderOrigin | null) {
  if (!origin) return "Origem não definida";

  return originLabels[origin] || origin;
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

function getPaymentStatusLabel(status: PaymentStatus | null) {
  if (status === "paid") return "Pago";
  if (status === "partial") return "Parcial";
  if (status === "canceled") return "Cancelado";
  if (status === "refunded") return "Estornado";

  return "Pendente";
}

function getRequestedPaymentMethod(order: Order) {
  if (order.requested_payment_method) {
    return order.requested_payment_method;
  }

  const firstPayment = getPayments(order)[0];

  return firstPayment?.payment_method || null;
}

function getRequestedPaymentDetails(order: Order) {
  const method = getRequestedPaymentMethod(order);

  if (!method) {
    return getPaymentStatusLabel(order.payment_status);
  }

  const methodLabel = getPaymentMethodLabel(method);

  if (method !== "money") {
    return methodLabel;
  }

  if (Number(order.cash_change_for || 0) > 0) {
    return `Dinheiro · Troco para ${formatMoney(order.cash_change_for)}`;
  }

  return "Dinheiro · Sem troco informado";
}

function getDeliveryAddressLines(order: Order) {
  if (order.order_type !== "delivery") return [];

  const mainAddress = [
    order.delivery_address,
    order.delivery_number ? `nº ${order.delivery_number}` : null,
  ]
    .filter(Boolean)
    .join(", ");

  const neighborhood = order.delivery_neighborhood
    ? `Bairro: ${order.delivery_neighborhood}`
    : null;

  const complement = order.delivery_complement
    ? `Complemento: ${order.delivery_complement}`
    : null;

  const reference = order.delivery_reference
    ? `Referência: ${order.delivery_reference}`
    : null;

  const zipCode = order.delivery_zip_code ? `CEP: ${order.delivery_zip_code}` : null;

  return [mainAddress, neighborhood, complement, reference, zipCode].filter(
    Boolean,
  ) as string[];
}

function getDeliveryMeta(order: Order) {
  if (order.order_type !== "delivery") return [];

  const distance = formatDistance(order.delivery_distance_km);

  return [
    distance ? `Distância: ${distance}` : null,
    order.delivery_estimated_time
      ? `Tempo estimado: ${order.delivery_estimated_time}`
      : null,
    `Frete: ${formatMoney(order.delivery_fee)}`,
  ].filter(Boolean) as string[];
}

function getRestaurantName(company?: CompanyReceiptData | null) {
  return (
    normalizeText(company?.name) ||
    normalizeText(company?.receipt_trade_name) ||
    "Restaurante"
  );
}

function getCustomerReceiptName(company?: CompanyReceiptData | null) {
  return (
    normalizeText(company?.receipt_trade_name) ||
    normalizeText(company?.name) ||
    "Restaurante"
  );
}

function getCustomerReceiptPhone(company?: CompanyReceiptData | null) {
  return normalizeText(company?.receipt_phone) || normalizeText(company?.whatsapp);
}

function getCustomerReceiptAddress(company?: CompanyReceiptData | null) {
  return normalizeText(company?.receipt_address) || normalizeText(company?.address);
}

function renderOptions(options: OrderItemOption[] | null) {
  if (!options || options.length === 0) return "";

  const optionsHtml = options
    .map((option) => {
      const quantity = Number(option.quantity || 1);
      const quantityText = quantity > 1 ? `${quantity}x ` : "";
      const groupText = option.group_name ? `${option.group_name}: ` : "";
      const priceDelta = Number(option.price_delta || 0);
      const priceText = priceDelta > 0 ? ` (${formatMoney(priceDelta)})` : "";

      return `<li>${escapeHtml(quantityText)}${escapeHtml(groupText)}${escapeHtml(
        option.option_name,
      )}${escapeHtml(priceText)}</li>`;
    })
    .join("");

  return `<ul class="item-options">${optionsHtml}</ul>`;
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
  if (!item.notes) return "";

  return item.notes
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !isGeneratedOptionNoteLine(line, item))
    .join("\n");
}

function renderKitchenItems(order: Order, includeAllActiveItems = false) {
  const items = getKitchenItems(order, includeAllActiveItems);

  if (items.length === 0) {
    return `
      <div class="empty-box">
        Nenhum item enviado para cozinha.
      </div>
    `;
  }

  return items
    .map((item, index) => {
      const cleanNotes = getCleanItemNotes(item);
      const notes = cleanNotes
        ? `<div class="item-note">Obs: ${escapeHtml(cleanNotes)}</div>`
        : "";

      return `
        <div class="ticket-item">
          <div class="item-line item-line-strong">
            <span>${escapeHtml(index + 1)}. ${escapeHtml(item.quantity)}x ${escapeHtml(
              item.product_name || "Produto",
            )}</span>
          </div>
          ${renderOptions(item.order_item_options)}
          ${notes}
        </div>
      `;
    })
    .join("");
}

function renderCustomerItems(order: Order) {
  const items = getActiveItems(order);

  if (items.length === 0) {
    return `
      <div class="empty-box">
        Nenhum item no pedido.
      </div>
    `;
  }

  return items
    .map((item) => {
      const cleanNotes = getCleanItemNotes(item);
      const notes = cleanNotes
        ? `<div class="item-note compact">Obs: ${escapeHtml(cleanNotes)}</div>`
        : "";

      return `
        <div class="ticket-item">
          <div class="item-line">
            <span>
              <strong>${escapeHtml(item.quantity)}x ${escapeHtml(
                item.product_name || "Produto",
              )}</strong>
            </span>
            <strong>${escapeHtml(formatMoney(getItemTotal(item)))}</strong>
          </div>
          ${renderOptions(item.order_item_options)}
          ${notes}
        </div>
      `;
    })
    .join("");
}

function renderFinancialSummary(order: Order) {
  const subtotal = getSubtotal(order);
  const deliveryFee = Number(order.delivery_fee || 0);
  const discount = Number(order.discount || 0);
  const total = getTotal(order);

  return `
    <div class="summary">
      <div class="summary-row">
        <span>Valor dos produtos</span>
        <strong>${escapeHtml(formatMoney(subtotal))}</strong>
      </div>

      ${
        discount > 0
          ? `
            <div class="summary-row">
              <span>Descontos</span>
              <strong>- ${escapeHtml(formatMoney(discount))}</strong>
            </div>
          `
          : ""
      }

      ${
        order.order_type === "delivery"
          ? `
            <div class="summary-row">
              <span>Taxa de entrega</span>
              <strong>${escapeHtml(formatMoney(deliveryFee))}</strong>
            </div>
          `
          : ""
      }

      <div class="summary-row total-row">
        <span>Total</span>
        <strong>${escapeHtml(formatMoney(total))}</strong>
      </div>
    </div>
  `;
}

function renderPaymentSection(order: Order, highlightChange = false) {
  const payments = getPayments(order);
  const requestedMethod = getRequestedPaymentMethod(order);
  const requestedPaymentDetails = getRequestedPaymentDetails(order);
  const cashChangeFor = Number(order.cash_change_for || 0);

  if (requestedMethod) {
    return `
      <section class="section">
        <div class="section-title">Forma de pagamento</div>
        <div class="text-strong">${escapeHtml(getPaymentMethodLabel(requestedMethod))}</div>

        ${
          requestedMethod === "money"
            ? `
              <div class="${highlightChange ? "highlight-box" : "meta-block"}">
                ${
                  cashChangeFor > 0
                    ? `Troco para ${escapeHtml(formatMoney(cashChangeFor))}`
                    : "Sem troco informado"
                }
              </div>
            `
            : ""
        }

        <div class="small-muted">${escapeHtml(requestedPaymentDetails)}</div>
      </section>
    `;
  }

  if (payments.length === 0) {
    return `
      <section class="section">
        <div class="section-title">Forma de pagamento</div>
        <div class="text-strong">${escapeHtml(getPaymentStatusLabel(order.payment_status))}</div>
      </section>
    `;
  }

  return `
    <section class="section">
      <div class="section-title">Forma de pagamento</div>
      ${payments
        .map((payment) => {
          return `
            <div class="summary-row">
              <span>${escapeHtml(getPaymentMethodLabel(payment.payment_method))}</span>
              <strong>${escapeHtml(formatMoney(payment.amount))}</strong>
            </div>
          `;
        })
        .join("")}
      <div class="small-muted">Status: ${escapeHtml(
        getPaymentStatusLabel(order.payment_status),
      )}</div>
    </section>
  `;
}

function renderDeliverySection(order: Order) {
  const deliveryAddressLines = getDeliveryAddressLines(order);
  const deliveryMeta = getDeliveryMeta(order);

  if (deliveryAddressLines.length === 0) {
    return "";
  }

  return `
    <section class="section">
      <div class="section-title">Entrega</div>
      <div class="text-strong">${escapeHtml(deliveryAddressLines[0])}</div>
      ${deliveryAddressLines
        .slice(1)
        .map((line) => `<div class="meta-line">${escapeHtml(line)}</div>`)
        .join("")}
      ${
        deliveryMeta.length > 0
          ? `
            <div class="thin-divider"></div>
            ${deliveryMeta
              .map((line) => `<div class="meta-line">${escapeHtml(line)}</div>`)
              .join("")}
          `
          : ""
      }
    </section>
  `;
}

function renderCustomerSection(order: Order) {
  if (!order.customer_name && !order.customer_phone) {
    return "";
  }

  return `
    <section class="section">
      <div class="section-title">Cliente</div>
      ${order.customer_name ? `<div class="text-strong">${escapeHtml(order.customer_name)}</div>` : ""}
      ${order.customer_phone ? `<div class="meta-line">${escapeHtml(order.customer_phone)}</div>` : ""}
    </section>
  `;
}

function renderOrderNotes(order: Order) {
  if (!order.notes) return "";

  return `
    <section class="section">
      <div class="section-title">Observações</div>
      <div class="notes">${escapeHtml(order.notes)}</div>
    </section>
  `;
}

function renderMenuziFooter() {
  return `
    <div class="menuzi-footer">
      ${escapeHtml(MENUZI_FOOTER_TEXT)}<br />
      <strong>${escapeHtml(MENUZI_FOOTER_URL)}</strong>
    </div>
  `;
}

function renderCustomerReceiptHeader(company?: CompanyReceiptData | null) {
  const logoUrl = normalizeText(company?.logo_url);
  const receiptName = getCustomerReceiptName(company);
  const receiptDocument = normalizeText(company?.receipt_document);
  const receiptAddress = getCustomerReceiptAddress(company);
  const receiptPhone = getCustomerReceiptPhone(company);

  return `
    <header class="receipt-header">
      ${
        logoUrl
          ? `<img class="receipt-logo" src="${escapeHtml(logoUrl)}" alt="${escapeHtml(
              receiptName,
            )}" />`
          : ""
      }
      <div class="receipt-name">${escapeHtml(receiptName)}</div>
      ${receiptDocument ? `<div class="receipt-meta">${escapeHtml(receiptDocument)}</div>` : ""}
      ${receiptAddress ? `<div class="receipt-meta">${escapeHtml(receiptAddress)}</div>` : ""}
      ${receiptPhone ? `<div class="receipt-meta">${escapeHtml(receiptPhone)}</div>` : ""}
    </header>
  `;
}

function renderCustomerReceiptFooter(company?: CompanyReceiptData | null) {
  const footerMessage = normalizeText(company?.receipt_footer_message);

  if (!footerMessage) return "";

  return `
    <div class="receipt-footer-message">
      ${escapeHtml(footerMessage)}
    </div>
  `;
}

function renderPrintShell(params: {
  title: string;
  body: string;
  autoPrint: boolean;
}) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(params.title)}</title>
  <style>
    @page {
      size: 80mm auto;
      margin: 0;
    }

    * {
      box-sizing: border-box;
    }

    html,
    body {
      width: 80mm;
      min-width: 80mm;
      margin: 0;
      padding: 0;
      background: #fff;
      color: #000;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 11px;
      line-height: 1.25;
    }

    body {
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .ticket {
      width: 80mm;
      padding: 5mm 4mm;
    }

    .no-print {
      margin: 8px 4mm 0;
      display: flex;
      gap: 8px;
    }

    .no-print button {
      width: 100%;
      border: 0;
      border-radius: 8px;
      padding: 10px;
      background: #111;
      color: #fff;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
    }

    .receipt-header,
    .center {
      text-align: center;
    }

    .receipt-logo {
      display: block;
      max-width: 35mm;
      max-height: 24mm;
      margin: 0 auto 4mm;
      object-fit: contain;
    }

    .receipt-name,
    .restaurant-name {
      font-size: 18px;
      font-weight: 900;
      line-height: 1.1;
    }

    .restaurant-name {
      margin-bottom: 5mm;
      text-align: center;
    }

    .receipt-meta {
      margin-top: 1px;
      font-size: 10px;
    }

    .via-title {
      font-size: 17px;
      font-weight: 900;
      text-align: center;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .via-subtitle {
      margin-top: 1px;
      font-size: 10px;
      text-align: center;
      text-transform: uppercase;
    }

    .order-heading {
      margin-top: 6mm;
      font-size: 17px;
      font-weight: 900;
    }

    .order-date {
      margin-top: 1px;
      font-size: 11px;
    }

    .solid-divider {
      margin: 3mm 0;
      border-top: 1px solid #000;
    }

    .thin-divider {
      margin: 2.5mm 0;
      border-top: 1px solid #000;
    }

    .section {
      padding: 3mm 0;
      border-top: 1px solid #000;
      break-inside: avoid;
    }

    .section:first-child {
      border-top: 0;
    }

    .section-title {
      margin-bottom: 1.5mm;
      font-size: 15px;
      font-weight: 900;
    }

    .meta-block {
      margin-top: 2mm;
      padding: 2mm;
      border: 1px solid #000;
      font-weight: 800;
    }

    .meta-line {
      margin-top: 1mm;
    }

    .small-muted {
      margin-top: 1mm;
      font-size: 10px;
    }

    .text-strong {
      font-size: 13px;
      font-weight: 900;
    }

    .ticket-item {
      padding: 2.5mm 0;
      border-top: 1px dashed #888;
      break-inside: avoid;
    }

    .ticket-item:first-child {
      border-top: 0;
    }

    .item-line,
    .summary-row {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 3mm;
    }

    .item-line span,
    .summary-row span {
      flex: 1;
    }

    .item-line-strong {
      font-size: 14px;
      font-weight: 900;
    }

    .item-options {
      margin: 1mm 0 0 4mm;
      padding: 0;
      font-size: 10.5px;
    }

    .item-note {
      margin-top: 1.5mm;
      font-weight: 800;
    }

    .item-note.compact {
      font-weight: 700;
    }

    .summary {
      padding-top: 1mm;
    }

    .summary-row {
      margin-top: 1mm;
      font-size: 13px;
    }

    .total-row {
      margin-top: 2mm;
      border-top: 1px solid #000;
      padding-top: 2mm;
      font-size: 17px;
      font-weight: 900;
    }

    .notes {
      font-size: 13px;
      font-weight: 700;
      white-space: pre-wrap;
    }

    .highlight-box {
      margin-top: 2mm;
      padding: 2.5mm;
      border: 2px solid #000;
      font-size: 15px;
      font-weight: 900;
      text-align: center;
      text-transform: uppercase;
    }

    .empty-box {
      margin-top: 2mm;
      padding: 3mm;
      border: 1px dashed #999;
      text-align: center;
      font-size: 10px;
    }

    .receipt-footer-message {
      margin-top: 4mm;
      border-top: 1px solid #000;
      padding-top: 3mm;
      text-align: center;
      font-size: 11px;
      white-space: pre-wrap;
    }

    .menuzi-footer {
      margin-top: 4mm;
      border-top: 1px solid #000;
      padding-top: 3mm;
      text-align: center;
      font-size: 10px;
    }

    @media print {
      .no-print {
        display: none !important;
      }

      .ticket {
        padding: 5mm 4mm;
      }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <button type="button" onclick="window.print()">Imprimir</button>
    <button type="button" onclick="window.close()">Fechar</button>
  </div>

  <main class="ticket">
    ${params.body}
  </main>

  ${
    params.autoPrint
      ? `
        <script>
          function menuziPrintWhenReady() {
            var images = Array.prototype.slice.call(document.images || []);
            var printed = false;

            function printNow() {
              if (printed) return;
              printed = true;
              window.setTimeout(function () {
                window.focus();
                window.print();
              }, 250);
            }

            if (images.length === 0) {
              printNow();
              return;
            }

            var loaded = 0;

            function markLoaded() {
              loaded += 1;

              if (loaded >= images.length) {
                printNow();
              }
            }

            images.forEach(function (image) {
              if (image.complete) {
                markLoaded();
                return;
              }

              image.addEventListener("load", markLoaded, { once: true });
              image.addEventListener("error", markLoaded, { once: true });
            });

            window.setTimeout(printNow, 2500);
          }

          window.addEventListener("load", function () {
            window.setTimeout(menuziPrintWhenReady, 150);
          });
        </script>
      `
      : ""
  }
</body>
</html>`;
}

function buildKitchenPrintHtml(
  order: Order,
  company: CompanyReceiptData | null | undefined,
  options: PrintKitchenOrderOptions,
) {
  const deliveryAddressLines = getDeliveryAddressLines(order);
  const requestedPaymentDetails = getRequestedPaymentDetails(order);

  return renderPrintShell({
    title: `Pedido #${order.order_number || "-"} - Via da Cozinha`,
    autoPrint: options.autoPrint !== false,
    body: `
      <section class="center">
        <div class="via-title">Via da cozinha</div>
        <div class="via-subtitle">${escapeHtml(getRestaurantName(company))}</div>
      </section>

      <section class="section">
        <div class="order-heading">Pedido #${escapeHtml(order.order_number || "-")}</div>
        <div class="order-date">Realizado em: ${escapeHtml(formatDate(order.created_at))}</div>
      </section>

      <section class="section">
        <div class="section-title">Dados do pedido</div>
        <div class="meta-line"><strong>Tipo:</strong> ${escapeHtml(
          getOrderTypeLabel(order.order_type),
        )}</div>
        <div class="meta-line"><strong>Origem:</strong> ${escapeHtml(
          getOriginLabel(order.origin),
        )}</div>
        ${
          order.table_name
            ? `<div class="meta-line"><strong>Mesa:</strong> ${escapeHtml(order.table_name)}</div>`
            : ""
        }
        ${
          order.customer_name
            ? `<div class="meta-line"><strong>Cliente:</strong> ${escapeHtml(order.customer_name)}</div>`
            : ""
        }
        ${
          order.customer_phone
            ? `<div class="meta-line"><strong>Telefone:</strong> ${escapeHtml(order.customer_phone)}</div>`
            : ""
        }
        ${
          requestedPaymentDetails
            ? `<div class="meta-line"><strong>Pagamento:</strong> ${escapeHtml(
                requestedPaymentDetails,
              )}</div>`
            : ""
        }
      </section>

      <section class="section">
        <div class="section-title">Itens para preparo</div>
        ${renderKitchenItems(order, options.includeAllActiveItems)}
      </section>

      ${renderOrderNotes(order)}

      ${
        deliveryAddressLines.length > 0
          ? `
            <section class="section">
              <div class="section-title">Dados de entrega</div>
              ${deliveryAddressLines
                .map((line) => `<div class="meta-line">${escapeHtml(line)}</div>`)
                .join("")}
            </section>
          `
          : ""
      }

      ${renderMenuziFooter()}
    `,
  });
}

function buildDeliveryPrintHtml(
  order: Order,
  company: CompanyReceiptData | null | undefined,
  options: PrintKitchenOrderOptions,
) {
  return renderPrintShell({
    title: `Pedido #${order.order_number || "-"} - Via do Entregador`,
    autoPrint: options.autoPrint !== false,
    body: `
      <header>
        <div class="restaurant-name">${escapeHtml(getRestaurantName(company))}</div>
      </header>

      <section class="section">
        <div class="order-heading">Pedido #${escapeHtml(order.order_number || "-")}</div>
        <div class="order-date">Realizado em: ${escapeHtml(formatDate(order.created_at))}</div>
      </section>

      <section class="section">
        <div class="section-title">Resumo</div>
        ${renderFinancialSummary(order)}
      </section>

      ${renderOrderNotes(order)}
      ${renderDeliverySection(order)}
      ${renderPaymentSection(order, true)}
      ${renderCustomerSection(order)}
      ${renderMenuziFooter()}
    `,
  });
}

function buildCustomerPrintHtml(
  order: Order,
  company: CompanyReceiptData | null | undefined,
  options: PrintKitchenOrderOptions,
) {
  return renderPrintShell({
    title: `Pedido #${order.order_number || "-"} - Via do Cliente`,
    autoPrint: options.autoPrint !== false,
    body: `
      ${renderCustomerReceiptHeader(company)}

      <section class="section">
        <div class="order-heading">Pedido #${escapeHtml(order.order_number || "-")}</div>
        <div class="order-date">Realizado em: ${escapeHtml(formatDate(order.created_at))}</div>
      </section>

      <section class="section">
        <div class="section-title">Itens</div>
        ${renderCustomerItems(order)}
      </section>

      <section class="section">
        <div class="section-title">Resumo</div>
        ${renderFinancialSummary(order)}
      </section>

      ${renderOrderNotes(order)}
      ${renderDeliverySection(order)}
      ${renderPaymentSection(order)}
      ${renderCustomerSection(order)}
      ${renderCustomerReceiptFooter(company)}
      ${renderMenuziFooter()}
    `,
  });
}

function buildPrintHtml(order: Order, options: PrintKitchenOrderOptions = {}) {
  const type = options.type || "kitchen";

  if (type === "delivery") {
    return buildDeliveryPrintHtml(order, options.company, options);
  }

  if (type === "customer") {
    return buildCustomerPrintHtml(order, options.company, options);
  }

  return buildKitchenPrintHtml(order, options.company, options);
}

function writePrintDocument(targetWindow: Window, html: string) {
  targetWindow.document.open();
  targetWindow.document.write(html);
  targetWindow.document.close();
}

export function openKitchenOrderPrintWindow(orderNumber?: number | null) {
  if (typeof window === "undefined") return null;

  const printWindow = window.open("", "_blank", "width=420,height=720");

  if (!printWindow) return null;

  writePrintDocument(
    printWindow,
    `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Pedido #${escapeHtml(orderNumber || "-")} - Impressão</title>
  <style>
    body {
      margin: 0;
      padding: 24px;
      font-family: Arial, Helvetica, sans-serif;
      color: #111;
    }
  </style>
</head>
<body>
  <strong>Preparando impressão...</strong>
  <p>Pedido #${escapeHtml(orderNumber || "-")}</p>
</body>
</html>`,
  );

  return printWindow;
}

export function writeKitchenOrderPrintError(
  targetWindow: Window | null,
  message: string,
) {
  if (!targetWindow) return;

  writePrintDocument(
    targetWindow,
    `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Erro na impressão</title>
  <style>
    body {
      margin: 0;
      padding: 24px;
      font-family: Arial, Helvetica, sans-serif;
      color: #111;
    }
  </style>
</head>
<body>
  <strong>Não foi possível preparar a impressão.</strong>
  <p>${escapeHtml(message)}</p>
</body>
</html>`,
  );
}

export function printKitchenOrderTicket(
  order: Order,
  options: PrintKitchenOrderOptions = {},
) {
  if (typeof window === "undefined") return false;

  const shouldOpenWindow = options.targetWindow === undefined;
  const printWindow =
    options.targetWindow || (shouldOpenWindow ? window.open("", "_blank") : null);

  if (!printWindow) return false;

  writePrintDocument(printWindow, buildPrintHtml(order, options));

  return true;
}
