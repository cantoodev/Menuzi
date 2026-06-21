type KitchenPrintOrderOrigin =
  | "counter"
  | "table"
  | "delivery"
  | "whatsapp"
  | "qr_code";

type KitchenPrintOrderType = "pickup" | "delivery";

type KitchenPrintKitchenStatus =
  | "pending"
  | "preparing"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "canceled";

type KitchenPrintOrderItemOption = {
  id?: string | null;
  group_name?: string | null;
  option_name: string | null;
  price_delta?: number | null;
  quantity?: number | null;
};

type KitchenPrintOrderItem = {
  id: string;
  product_name: string | null;
  quantity: number;
  notes: string | null;
  canceled?: boolean | null;
  send_to_kitchen?: boolean | null;
  kitchen_status?: KitchenPrintKitchenStatus | null;
  order_item_options?: KitchenPrintOrderItemOption[] | null;
};

type KitchenPrintOrder = {
  id: string;
  order_number: number | null;
  origin: KitchenPrintOrderOrigin | null;
  status?: string | null;
  order_type: KitchenPrintOrderType | null;
  table_name: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  delivery_zip_code?: string | null;
  delivery_address?: string | null;
  delivery_number?: string | null;
  delivery_neighborhood?: string | null;
  delivery_complement?: string | null;
  delivery_reference?: string | null;
  delivery_distance_km?: number | null;
  delivery_estimated_time?: string | null;
  delivery_fee?: number | null;
  notes: string | null;
  created_at: string;
  order_items: KitchenPrintOrderItem[] | null;
};

type PrintKitchenTicketOptions = {
  targetWindow?: Window | null;
  autoPrint?: boolean;
  includeAllActiveItems?: boolean;
};

const originLabels: Record<KitchenPrintOrderOrigin, string> = {
  counter: "Balcão",
  table: "Mesa",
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

function getOriginLabel(origin: KitchenPrintOrderOrigin | null | undefined) {
  if (!origin) return "Cardápio digital";

  return originLabels[origin] || "Cardápio digital";
}

function getKitchenTypeLabel(order: KitchenPrintOrder) {
  if (order.order_type === "delivery" || order.origin === "delivery") {
    return "Delivery";
  }

  if (order.origin === "table" || order.table_name) {
    return "Mesa";
  }

  return "Retirada";
}

function getOrderTitle(order: KitchenPrintOrder) {
  if (order.table_name) return order.table_name;
  if (order.customer_name) return order.customer_name;

  return getOriginLabel(order.origin) || "Pedido";
}

function getDeliveryAddress(order: KitchenPrintOrder) {
  if (order.order_type !== "delivery") return null;

  const address = [
    order.delivery_address,
    order.delivery_number ? `nº ${order.delivery_number}` : null,
    order.delivery_neighborhood,
  ]
    .filter(Boolean)
    .join(", ");

  return address || null;
}

function getPrintableItems(order: KitchenPrintOrder, includeAllActiveItems: boolean) {
  return (order.order_items || []).filter((item) => {
    if (item.canceled) return false;
    if (item.kitchen_status === "canceled") return false;

    if (includeAllActiveItems) return true;

    return item.send_to_kitchen !== false;
  });
}

function getOptionsHtml(item: KitchenPrintOrderItem) {
  const options = item.order_item_options || [];

  if (options.length === 0) return "";

  return `
    <ul class="options">
      ${options
        .map((option) => {
          const quantity = Number(option.quantity || 1);
          const groupName = option.group_name
            ? ` <span class="muted">· ${escapeHtml(option.group_name)}</span>`
            : "";
          const price = Number(option.price_delta || 0);
          const priceLabel = price > 0 ? ` <span class="muted">(${escapeHtml(formatMoney(price))})</span>` : "";

          return `<li>+ ${escapeHtml(option.option_name || "Adicional")}${
            quantity > 1 ? ` x${quantity}` : ""
          }${groupName}${priceLabel}</li>`;
        })
        .join("")}
    </ul>
  `;
}

function getItemsHtml(order: KitchenPrintOrder, includeAllActiveItems: boolean) {
  const items = getPrintableItems(order, includeAllActiveItems);

  if (items.length === 0) {
    return `<p class="empty">Nenhum item encontrado para a cozinha.</p>`;
  }

  return items
    .map((item) => {
      return `
        <div class="item">
          <strong>${escapeHtml(item.quantity)}x ${escapeHtml(
            item.product_name || "Produto",
          )}</strong>
          ${getOptionsHtml(item)}
          ${
            item.notes
              ? `<p class="notes"><strong>Obs:</strong> ${escapeHtml(item.notes)}</p>`
              : ""
          }
        </div>
      `;
    })
    .join("");
}

function buildKitchenTicketHtml(order: KitchenPrintOrder, options: PrintKitchenTicketOptions) {
  const deliveryAddress = getDeliveryAddress(order);
  const deliveryDistance = formatDistance(order.delivery_distance_km);
  const includeAllActiveItems = options.includeAllActiveItems ?? true;

  const deliveryHtml =
    order.order_type === "delivery"
      ? `
        <div class="divider"></div>

        <div class="box">
          <strong>Entrega</strong>
          ${deliveryAddress ? `<p>${escapeHtml(deliveryAddress)}</p>` : ""}
          ${order.delivery_zip_code ? `<p><strong>CEP:</strong> ${escapeHtml(order.delivery_zip_code)}</p>` : ""}
          ${order.delivery_complement ? `<p><strong>Complemento:</strong> ${escapeHtml(order.delivery_complement)}</p>` : ""}
          ${order.delivery_reference ? `<p><strong>Referência:</strong> ${escapeHtml(order.delivery_reference)}</p>` : ""}
          ${deliveryDistance ? `<p><strong>Distância:</strong> ${escapeHtml(deliveryDistance)}</p>` : ""}
          ${order.delivery_estimated_time ? `<p><strong>Tempo estimado:</strong> ${escapeHtml(order.delivery_estimated_time)}</p>` : ""}
          <p><strong>Frete:</strong> ${escapeHtml(formatMoney(order.delivery_fee))}</p>
        </div>
      `
      : "";

  return `
    <!doctype html>
    <html lang="pt-BR">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Via da cozinha - Pedido #${escapeHtml(order.order_number || "-")}</title>
        <style>
          * { box-sizing: border-box; }

          html,
          body {
            margin: 0;
            padding: 0;
            background: #fff;
            color: #111;
            font-family: Arial, Helvetica, sans-serif;
          }

          body {
            padding: 14px;
          }

          .ticket {
            width: 100%;
            max-width: 320px;
            margin: 0 auto;
          }

          .center { text-align: center; }

          h1 {
            margin: 0;
            font-size: 22px;
            line-height: 1.15;
            font-weight: 800;
          }

          .subtitle {
            margin: 6px 0 0;
            font-size: 12px;
            color: #555;
          }

          .topline {
            display: flex;
            justify-content: space-between;
            gap: 10px;
            margin-bottom: 8px;
            font-size: 10px;
            font-weight: 700;
          }

          .divider {
            border-top: 1px dashed #111;
            margin: 12px 0;
          }

          .meta {
            display: grid;
            gap: 4px;
            font-size: 13px;
            line-height: 1.25;
          }

          .meta div strong,
          .box strong {
            font-weight: 800;
          }

          .box {
            border: 1px solid #111;
            border-radius: 8px;
            padding: 8px;
            font-size: 12px;
            line-height: 1.25;
          }

          .box p {
            margin: 4px 0 0;
          }

          .item {
            padding: 10px 0;
            border-bottom: 1px dashed #d7d7d7;
            font-size: 14px;
            line-height: 1.25;
          }

          .item strong {
            display: block;
            font-size: 16px;
            font-weight: 800;
          }

          .options {
            margin: 8px 0 0;
            padding-left: 17px;
            font-size: 13px;
          }

          .options li + li {
            margin-top: 3px;
          }

          .muted {
            color: #555;
          }

          .notes {
            margin: 8px 0 0;
            padding: 8px;
            border: 1px solid #111;
            border-radius: 8px;
            font-size: 13px;
            white-space: pre-wrap;
          }

          .general-notes {
            margin-top: 12px;
            padding: 10px;
            border: 2px solid #111;
            border-radius: 10px;
            font-size: 13px;
            white-space: pre-wrap;
          }

          .empty {
            margin: 0;
            font-size: 13px;
            color: #555;
          }

          @page {
            size: 80mm auto;
            margin: 0;
          }

          @media print {
            html,
            body {
              width: 80mm;
              min-width: 80mm;
              max-width: 80mm;
              margin: 0 !important;
              padding: 0 !important;
              background: #fff !important;
            }

            body {
              padding: 8px !important;
            }

            .ticket {
              width: 100%;
              max-width: none;
              margin: 0;
            }
          }
        </style>
      </head>
      <body>
        <main class="ticket">
          <div class="topline">
            <span>${escapeHtml(formatDateTime(new Date().toISOString()))}</span>
            <span>Via da cozinha</span>
          </div>

          <div class="center">
            <h1>Pedido #${escapeHtml(order.order_number || "-")}</h1>
            <p class="subtitle">Via da cozinha</p>
          </div>

          <div class="divider"></div>

          <div class="meta">
            <div><strong>Tipo:</strong> ${escapeHtml(getKitchenTypeLabel(order))}</div>
            <div><strong>Origem:</strong> ${escapeHtml(getOriginLabel(order.origin))}</div>
            <div><strong>Cliente/Mesa:</strong> ${escapeHtml(getOrderTitle(order))}</div>
            ${order.customer_phone ? `<div><strong>Telefone:</strong> ${escapeHtml(order.customer_phone)}</div>` : ""}
            <div><strong>Entrada:</strong> ${escapeHtml(formatDateTime(order.created_at))}</div>
          </div>

          ${deliveryHtml}

          <div class="divider"></div>

          ${getItemsHtml(order, includeAllActiveItems)}

          ${
            order.notes
              ? `<div class="general-notes"><strong>Observação geral:</strong><br />${escapeHtml(order.notes)}</div>`
              : ""
          }
        </main>

        ${
          options.autoPrint === false
            ? ""
            : `<script>
                window.onload = function () {
                  window.setTimeout(function () {
                    window.onafterprint = function () {
                      window.close();
                    };
                    window.print();
                  }, 250);
                };
              </script>`
        }
      </body>
    </html>
  `;
}

export function openKitchenOrderPrintWindow(orderNumber?: number | null) {
  const printWindow = window.open("", "_blank", "width=420,height=720");

  if (!printWindow) return null;

  printWindow.document.open();
  printWindow.document.write(`
    <!doctype html>
    <html lang="pt-BR">
      <head>
        <meta charset="utf-8" />
        <title>Via da cozinha${orderNumber ? ` - Pedido #${orderNumber}` : ""}</title>
        <style>
          body {
            margin: 0;
            padding: 24px;
            font-family: Arial, Helvetica, sans-serif;
            color: #111;
            background: #fff;
          }
          .box {
            max-width: 320px;
            margin: 0 auto;
            padding: 16px;
            border: 1px dashed #222;
            border-radius: 12px;
            text-align: center;
          }
          strong { display: block; font-size: 18px; }
          p { margin: 8px 0 0; color: #555; font-size: 13px; }
        </style>
      </head>
      <body>
        <div class="box">
          <strong>Preparando via da cozinha...</strong>
          <p>Aguarde enquanto o pedido é confirmado.</p>
        </div>
      </body>
    </html>
  `);
  printWindow.document.close();

  return printWindow;
}

export function writeKitchenOrderPrintError(
  targetWindow: Window | null,
  message = "Não foi possível gerar a via da cozinha.",
) {
  if (!targetWindow || targetWindow.closed) return;

  targetWindow.document.open();
  targetWindow.document.write(`
    <!doctype html>
    <html lang="pt-BR">
      <head>
        <meta charset="utf-8" />
        <title>Erro na via da cozinha</title>
        <style>
          body {
            margin: 0;
            padding: 24px;
            font-family: Arial, Helvetica, sans-serif;
            color: #111;
            background: #fff;
          }
          .box {
            max-width: 320px;
            margin: 0 auto;
            padding: 16px;
            border: 1px solid #b91c1c;
            border-radius: 12px;
          }
          strong { color: #b91c1c; }
          p { margin: 8px 0 0; color: #555; font-size: 13px; }
        </style>
      </head>
      <body>
        <div class="box">
          <strong>Erro</strong>
          <p>${escapeHtml(message)}</p>
        </div>
      </body>
    </html>
  `);
  targetWindow.document.close();
}

export function printKitchenOrderTicket(
  order: KitchenPrintOrder,
  options: PrintKitchenTicketOptions = {},
) {
  const targetWindow =
    options.targetWindow && !options.targetWindow.closed
      ? options.targetWindow
      : openKitchenOrderPrintWindow(order.order_number);

  if (!targetWindow) return false;

  targetWindow.document.open();
  targetWindow.document.write(buildKitchenTicketHtml(order, options));
  targetWindow.document.close();
  targetWindow.focus();

  return true;
}
