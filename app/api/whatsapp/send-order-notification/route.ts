import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getEvolutionConnectionState,
  getEvolutionStateLabel,
  isValidWhatsAppNumber,
  isWhatsAppIntegrationEnabled,
  mapEvolutionStateToMenuziStatus,
  normalizeWhatsAppNumber,
  sendEvolutionTextMessage,
} from "@/lib/evolution";
import { getCompanyPlanAccess, type CompanyPlanData } from "@/lib/plan";
import {
  WHATSAPP_PRO_REQUIRED_MESSAGE,
  canUseWhatsAppAutomation,
  getWhatsAppMonthlyMessageLimit,
} from "@/lib/plans";

type WhatsAppEventType =
  | "order_accepted"
  | "order_preparing"
  | "order_ready"
  | "order_out_for_delivery"
  | "order_finished"
  | "payment_confirmed";

type SupportedWhatsAppEventType =
  | "order_accepted"
  | "order_preparing"
  | "order_ready"
  | "order_out_for_delivery"
  | "order_finished";

type CompanyContext = {
  userId: string;
  companyId: string;
};

type SendOrderNotificationBody = {
  orderId?: unknown;
  eventType?: unknown;
};

type CompanyRow = CompanyPlanData & {
  id: string;
  name: string | null;
};

type OrderItemOptionRow = {
  id: string;
  group_name: string | null;
  option_name: string | null;
  price_delta: number | null;
  quantity: number | null;
};

type OrderItemRow = {
  id: string;
  product_id: string | null;
  product_name: string | null;
  quantity: number | null;
  unit_price: number | null;
  total: number | null;
  notes: string | null;
  canceled?: boolean | null;
  order_item_options?: OrderItemOptionRow[] | null;
};

type OrderRow = {
  id: string;
  company_id: string;
  order_number: number | null;
  status: string | null;
  order_type: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  subtotal: number | null;
  delivery_fee: number | null;
  discount: number | null;
  total: number | null;
  notes: string | null;
  delivery_address: string | null;
  delivery_number: string | null;
  delivery_neighborhood: string | null;
  delivery_complement: string | null;
  delivery_reference: string | null;
  delivery_estimated_time: string | null;
  whatsapp_opt_in: boolean | null;
  whatsapp_opt_in_at: string | null;
  whatsapp_opt_in_source: string | null;
  order_items?: OrderItemRow[] | null;
};

type WhatsAppInstanceRow = {
  id: string;
  company_id: string;
  instance_name: string;
  phone: string | null;
  status: string;
  warmup_status: string | null;
  daily_message_limit: number | null;
};

type WhatsAppAutomationSettingsRow = {
  id: string;
  company_id: string;
  enabled: boolean;
  send_on_order_accepted: boolean;
  send_on_order_preparing: boolean;
  send_on_order_ready: boolean;
  send_on_order_out_for_delivery: boolean;
  send_on_order_finished: boolean;
  send_on_payment_confirmed: boolean;
  monthly_message_limit: number;
  order_accepted_template: string | null;
  order_preparing_template: string | null;
  order_ready_template: string | null;
  order_out_for_delivery_template: string | null;
  order_finished_template: string | null;
  payment_confirmed_template: string | null;
};

type MessageBuildParams = {
  company: CompanyRow;
  order: OrderRow;
  eventType: SupportedWhatsAppEventType;
  settings: WhatsAppAutomationSettingsRow;
  reviewUrl?: string;
};

const validEventTypes: WhatsAppEventType[] = [
  "order_accepted",
  "order_preparing",
  "order_ready",
  "order_out_for_delivery",
  "order_finished",
  "payment_confirmed",
];

const supportedEventTypes: SupportedWhatsAppEventType[] = [
  "order_accepted",
  "order_preparing",
  "order_ready",
  "order_out_for_delivery",
  "order_finished",
];

async function getCompanyContext(): Promise<CompanyContext | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profileData, error: profileError } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", user.id)
    .limit(1);

  if (profileError) {
    throw new Error(profileError.message);
  }

  const companyId = profileData?.[0]?.company_id;

  if (!companyId) return null;

  return {
    userId: user.id,
    companyId,
  };
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Erro ao enviar notificação do WhatsApp.";
}

function createReviewToken() {
  return randomBytes(32).toString("hex");
}

function hashReviewToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function getReviewRequestText(reviewUrl: string) {
  if (!reviewUrl) return "";

  return `Sua opinião ajuda muito. Avalie sua experiência aqui:\n${reviewUrl}`;
}

function getRequestOrigin(request: Request) {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost || request.headers.get("host");

  if (host) {
    return `${forwardedProto || "https"}://${host}`;
  }

  try {
    return new URL(request.url).origin;
  } catch {
    return "";
  }
}

function canCreateReviewForOrder(order: OrderRow) {
  return ["delivered", "finished", "closed"].includes(String(order.status || ""));
}

async function createOrderReviewUrl(params: {
  request: Request;
  order: OrderRow;
}) {
  if (!canCreateReviewForOrder(params.order)) {
    return "";
  }

  try {
    const supabaseAdmin = createAdminClient();

    const { data: existingReview, error: existingReviewError } =
      await supabaseAdmin
        .from("store_reviews")
        .select("id")
        .eq("order_id", params.order.id)
        .maybeSingle();

    if (existingReviewError || existingReview) {
      return "";
    }

    const token = createReviewToken();
    const tokenHash = hashReviewToken(token);
    const expiresAt = new Date();

    expiresAt.setDate(expiresAt.getDate() + 30);

    const { error: tokenError } = await supabaseAdmin
      .from("store_review_tokens")
      .upsert(
        {
          company_id: params.order.company_id,
          order_id: params.order.id,
          customer_name: params.order.customer_name,
          customer_phone: params.order.customer_phone,
          token_hash: tokenHash,
          status: "active",
          expires_at: expiresAt.toISOString(),
          used_at: null,
        },
        {
          onConflict: "order_id",
        },
      );

    if (tokenError) {
      return "";
    }

    const origin = getRequestOrigin(params.request);

    if (!origin) {
      return `/avaliar/${token}`;
    }

    return `${origin}/avaliar/${token}`;
  } catch {
    return "";
  }
}

function isWhatsAppEventType(value: string): value is WhatsAppEventType {
  return validEventTypes.includes(value as WhatsAppEventType);
}

function isSupportedWhatsAppEventType(
  value: WhatsAppEventType,
): value is SupportedWhatsAppEventType {
  return supportedEventTypes.includes(value as SupportedWhatsAppEventType);
}

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}


function formatQuantity(value: number | null | undefined) {
  const quantity = Number(value || 0);

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return 1;
  }

  return Number.isInteger(quantity)
    ? String(quantity)
    : quantity.toLocaleString("pt-BR", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      });
}

function getOrderTypeLabel(order: OrderRow) {
  if (order.order_type === "delivery") return "Delivery";
  if (order.order_type === "pickup") return "Retirada";

  return "Pedido";
}

function getCleanText(value: string | null | undefined) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim();
}

function getCleanOrderItemNotes(value: string | null | undefined) {
  const notes = getCleanText(value);

  if (!notes) return "";

  const normalized = notes
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const looksGeneratedByOptions =
    normalized.startsWith("acrescimos:") ||
    normalized.startsWith("adicionais:") ||
    normalized.startsWith("tamanho:") ||
    normalized.includes(" tamanho:");

  if (looksGeneratedByOptions) {
    return "";
  }

  return notes;
}


function getOrderItems(order: OrderRow) {
  return (order.order_items || []).filter((item) => !item.canceled);
}

function getOptionLine(option: OrderItemOptionRow) {
  const optionName = getCleanText(option.option_name);

  if (!optionName) return "";

  const quantity = Math.max(1, Number(option.quantity || 1));
  const quantityPrefix = quantity > 1 ? `${quantity}x ` : "";
  const priceDelta = Number(option.price_delta || 0);
  const priceSuffix = priceDelta > 0 ? ` +${formatMoney(priceDelta)}` : "";

  return `   _+ ${quantityPrefix}${optionName}${priceSuffix}_`;
}

function buildOrderItemsSummary(order: OrderRow) {
  const items = getOrderItems(order);

  if (items.length === 0) {
    return "";
  }

  return items
    .map((item) => {
      const quantity = formatQuantity(item.quantity);
      const productName = getCleanText(item.product_name) || "Produto";
      const itemTotal = Number(item.total || 0);
      const itemHeader =
        itemTotal > 0
          ? `• *${quantity}x ${productName}* — ${formatMoney(itemTotal)}`
          : `• *${quantity}x ${productName}*`;

      const optionLines = (item.order_item_options || [])
        .map(getOptionLine)
        .filter(Boolean);

      const notes = getCleanOrderItemNotes(item.notes);
      const notesLine = notes ? `   _Obs.: ${notes}_` : "";

      return [itemHeader, ...optionLines, notesLine].filter(Boolean).join("\n");
    })
    .join("\n\n");
}

function buildOrderTotalsSummary(order: OrderRow) {
  const lines = [
    order.subtotal !== null && order.subtotal !== undefined
      ? `*Subtotal:* ${formatMoney(order.subtotal)}`
      : null,
    Number(order.delivery_fee || 0) > 0
      ? `*Entrega:* ${formatMoney(order.delivery_fee)}`
      : null,
    Number(order.discount || 0) > 0
      ? `*Desconto:* -${formatMoney(order.discount)}`
      : null,
    `*Total:* ${formatMoney(order.total)}`,
  ].filter(Boolean);

  return lines.join("\n");
}

function buildAcceptedOrderNextStepText() {
  return "_Você pode acompanhar o status pelo cardápio digital._\n\nTambém vamos avisar por aqui quando o pedido avançar para o próximo status.";
}

function buildAcceptedOrderDetails(order: OrderRow) {
  const itemsSummary = buildOrderItemsSummary(order);
  const totalsSummary = buildOrderTotalsSummary(order);
  const orderNotes = getCleanText(order.notes);

  const sections = [
    "*Resumo do pedido:*",
    itemsSummary,
    `*Tipo:* ${getOrderTypeLabel(order)}`,
    totalsSummary,
    orderNotes ? `*Observação do pedido:* _${orderNotes}_` : null,
  ].filter(Boolean);

  return sections.join("\n\n");
}

function getCustomerFirstName(order: OrderRow) {
  const name = order.customer_name?.trim();

  if (!name) return "";

  return name.split(" ")[0];
}

function getOrderLabel(order: OrderRow) {
  return order.order_number ? `#${order.order_number}` : "";
}

function getDeliveryAddress(order: OrderRow) {
  if (order.order_type !== "delivery") return "";

  const address = [
    order.delivery_address,
    order.delivery_number ? `nº ${order.delivery_number}` : null,
    order.delivery_neighborhood,
  ]
    .filter(Boolean)
    .join(", ");

  return address;
}

function applyTemplateVariables(params: {
  template: string;
  company: CompanyRow;
  order: OrderRow;
  reviewUrl?: string;
}) {
  const firstName = getCustomerFirstName(params.order);
  const customerName = params.order.customer_name || "cliente";
  const orderLabel = getOrderLabel(params.order);
  const companyName = params.company.name || "Restaurante";
  const total = formatMoney(params.order.total);
  const subtotal = formatMoney(params.order.subtotal);
  const deliveryFee = formatMoney(params.order.delivery_fee);
  const discount = formatMoney(params.order.discount);
  const deliveryAddress = getDeliveryAddress(params.order);
  const estimatedTime = params.order.delivery_estimated_time || "";
  const orderItemsSummary = buildOrderItemsSummary(params.order);
  const orderSummary = buildAcceptedOrderDetails(params.order);
  const orderType = getOrderTypeLabel(params.order);
  const nextStepText = buildAcceptedOrderNextStepText();
  const reviewUrl = params.reviewUrl || "";
  const reviewRequestText = getReviewRequestText(reviewUrl);

  return params.template
    .replaceAll("{{cliente}}", customerName)
    .replaceAll("{{primeiro_nome}}", firstName || customerName)
    .replaceAll("{{pedido}}", orderLabel)
    .replaceAll("{{restaurante}}", companyName)
    .replaceAll("{{total}}", total)
    .replaceAll("{{subtotal}}", subtotal)
    .replaceAll("{{entrega}}", deliveryFee)
    .replaceAll("{{desconto}}", discount)
    .replaceAll("{{tipo_pedido}}", orderType)
    .replaceAll("{{endereco}}", deliveryAddress)
    .replaceAll("{{tempo_estimado}}", estimatedTime)
    .replaceAll("{{itens_pedido}}", orderItemsSummary)
    .replaceAll("{{resumo_pedido}}", orderSummary)
    .replaceAll("{{proximo_passo}}", nextStepText)
    .replaceAll("{{link_avaliacao}}", reviewUrl)
    .replaceAll("{{avaliacao_link}}", reviewUrl)
    .replaceAll("{{pedido_avaliacao}}", reviewRequestText);
}

function getEventTemplate(params: {
  eventType: SupportedWhatsAppEventType;
  settings: WhatsAppAutomationSettingsRow;
}) {
  if (params.eventType === "order_accepted") {
    return params.settings.order_accepted_template;
  }

  if (params.eventType === "order_preparing") {
    return params.settings.order_preparing_template;
  }

  if (params.eventType === "order_ready") {
    return params.settings.order_ready_template;
  }

  if (params.eventType === "order_out_for_delivery") {
    return params.settings.order_out_for_delivery_template;
  }

  return params.settings.order_finished_template;
}

function getDefaultMessage({
  company,
  order,
  eventType,
  reviewUrl,
}: MessageBuildParams) {
  const firstName = getCustomerFirstName(order);
  const greeting = firstName ? `Olá, ${firstName}!` : "Olá!";
  const orderLabel = getOrderLabel(order);
  const companyName = company.name || "Restaurante";
  const total = formatMoney(order.total);
  const deliveryAddress = getDeliveryAddress(order);
  const estimatedTime = order.delivery_estimated_time;

  if (eventType === "order_accepted") {
    const orderDetails = buildAcceptedOrderDetails(order);
    const nextStepText = buildAcceptedOrderNextStepText();

    return `${greeting} ✅

*Seu pedido ${orderLabel} foi aceito!*

_Ele já entrou no fluxo de atendimento do ${companyName}._

${orderDetails}

${nextStepText}`;
  }

  if (eventType === "order_preparing") {
    return `${greeting} 👨‍🍳

Seu pedido ${orderLabel} já está sendo preparado pela nossa cozinha.

Assim que estiver pronto, avisaremos por aqui.`;
  }

  if (eventType === "order_ready") {
    return `${greeting} ✅

Seu pedido ${orderLabel} está pronto!${
      order.order_type === "delivery"
        ? " Em breve ele seguirá para entrega."
        : " Você já pode retirar no balcão."
    }`;
  }

  if (eventType === "order_finished") {
    const reviewRequestText = getReviewRequestText(reviewUrl || "");

    return `${greeting} ✅

Seu pedido ${orderLabel} foi finalizado. Obrigado por comprar no ${companyName}!${
      reviewRequestText ? `\n\n${reviewRequestText}` : ""
    }`;
  }

  const deliveryDetails = [
    deliveryAddress ? `Endereço: ${deliveryAddress}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  return `${greeting} 🛵

Seu pedido ${orderLabel} saiu para entrega e está indo até você.${
    deliveryDetails ? `\n\n${deliveryDetails}` : ""
  }`;
}

function buildMessage(params: MessageBuildParams) {
  const template = getEventTemplate({
    eventType: params.eventType,
    settings: params.settings,
  });

  if (template?.trim()) {
    const normalizedTemplate = template.trim();
    const message = applyTemplateVariables({
      template: normalizedTemplate,
      company: params.company,
      order: params.order,
      reviewUrl: params.reviewUrl,
    });

    if (params.eventType === "order_accepted") {
      const shouldAppendDetails =
        !normalizedTemplate.includes("{{resumo_pedido}}") &&
        !normalizedTemplate.includes("{{itens_pedido}}");

      const shouldAppendNextStep =
        !normalizedTemplate.includes("{{proximo_passo}}");

      return [
        message,
        shouldAppendDetails ? buildAcceptedOrderDetails(params.order) : null,
        shouldAppendNextStep ? buildAcceptedOrderNextStepText() : null,
      ]
        .filter(Boolean)
        .join("\n\n");
    }

    if (params.eventType === "order_finished" && params.reviewUrl) {
      const shouldAppendReviewLink =
        !normalizedTemplate.includes("{{link_avaliacao}}") &&
        !normalizedTemplate.includes("{{avaliacao_link}}") &&
        !normalizedTemplate.includes("{{pedido_avaliacao}}");

      return [
        message,
        shouldAppendReviewLink
          ? getReviewRequestText(params.reviewUrl)
          : null,
      ]
        .filter(Boolean)
        .join("\n\n");
    }

    return message;
  }

  return getDefaultMessage(params);
}

function isEventEnabled(params: {
  eventType: SupportedWhatsAppEventType;
  settings: WhatsAppAutomationSettingsRow;
}) {
  if (!params.settings.enabled) return false;

  if (params.eventType === "order_accepted") {
    return params.settings.send_on_order_accepted;
  }

  if (params.eventType === "order_preparing") {
    return params.settings.send_on_order_preparing;
  }

  if (params.eventType === "order_ready") {
    return params.settings.send_on_order_ready;
  }

  if (params.eventType === "order_out_for_delivery") {
    return params.settings.send_on_order_out_for_delivery;
  }

  return params.settings.send_on_order_finished;
}

function getMonthStartDate() {
  const date = new Date();

  date.setDate(1);
  date.setHours(0, 0, 0, 0);

  return date.toISOString();
}

async function createMessageLog(params: {
  companyId: string;
  instanceId: string | null;
  orderId: string;
  eventType: SupportedWhatsAppEventType;
  toPhone: string;
  message: string;
  status: "sent" | "failed" | "skipped";
  providerResponse?: unknown;
  errorMessage?: string | null;
}) {
  const supabaseAdmin = createAdminClient();

  await supabaseAdmin.from("whatsapp_message_logs").insert({
    company_id: params.companyId,
    whatsapp_instance_id: params.instanceId,
    order_id: params.orderId,
    event_type: params.eventType,
    to_phone: params.toPhone,
    message: params.message,
    status: params.status,
    provider_response: params.providerResponse || null,
    error_message: params.errorMessage || null,
    sent_at: params.status === "sent" ? new Date().toISOString() : null,
  });
}


async function getAlreadySentMessageLog(params: {
  companyId: string;
  orderId: string;
  eventType: SupportedWhatsAppEventType;
}) {
  const supabaseAdmin = createAdminClient();

  const { data, error } = await supabaseAdmin
    .from("whatsapp_message_logs")
    .select("id, sent_at, created_at")
    .eq("company_id", params.companyId)
    .eq("order_id", params.orderId)
    .eq("event_type", params.eventType)
    .eq("status", "sent")
    .order("sent_at", { ascending: false })
    .limit(1);

  if (error) {
    throw new Error(error.message);
  }

  return data?.[0] || null;
}

async function getSentMessagesCountThisMonth(companyId: string) {
  const supabaseAdmin = createAdminClient();

  const { count, error } = await supabaseAdmin
    .from("whatsapp_message_logs")
    .select("id", { count: "exact", head: true })
    .eq("company_id", companyId)
    .eq("status", "sent")
    .gte("created_at", getMonthStartDate());

  if (error) {
    throw new Error(error.message);
  }

  return count || 0;
}


function getWarmupBlockReason(status: string | null | undefined) {
  if (status === "paused") {
    return "Aquecimento do WhatsApp pausado. Revise a conexão antes de liberar automações.";
  }

  if (status === "restricted") {
    return "WhatsApp marcado como restrito. As automações estão bloqueadas.";
  }

  return "Aquecimento do WhatsApp ainda não concluído. As automações serão liberadas após concluir o checklist de segurança.";
}

export async function POST(request: Request) {
  try {
    if (!isWhatsAppIntegrationEnabled()) {
      return NextResponse.json(
        { error: "Integração WhatsApp desativada." },
        { status: 403 },
      );
    }

    const context = await getCompanyContext();

    if (!context) {
      return NextResponse.json(
        { error: "Usuário não autenticado." },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => null)) as
      | SendOrderNotificationBody
      | null;

    const orderId = String(body?.orderId || "").trim();
    const eventType = String(body?.eventType || "").trim();

    if (!orderId) {
      return NextResponse.json(
        { error: "Informe o pedido para envio da notificação." },
        { status: 400 },
      );
    }

    if (!isWhatsAppEventType(eventType)) {
      return NextResponse.json(
        { error: "Tipo de evento do WhatsApp inválido." },
        { status: 400 },
      );
    }

    if (!isSupportedWhatsAppEventType(eventType)) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "Automação desativada para este evento.",
      });
    }

    const supabaseAdmin = createAdminClient();

    const { data: orderData, error: orderError } = await supabaseAdmin
      .from("orders")
      .select(
        `
        id,
        company_id,
        order_number,
        status,
        order_type,
        customer_name,
        customer_phone,
        subtotal,
        delivery_fee,
        discount,
        total,
        notes,
        delivery_address,
        delivery_number,
        delivery_neighborhood,
        delivery_complement,
        delivery_reference,
        delivery_estimated_time,
        whatsapp_opt_in,
        whatsapp_opt_in_at,
        whatsapp_opt_in_source,
        order_items (
          id,
          product_id,
          product_name,
          quantity,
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
          )
        )
      `,
      )
      .eq("id", orderId)
      .eq("company_id", context.companyId)
      .limit(1);

    if (orderError) {
      return NextResponse.json({ error: orderError.message }, { status: 400 });
    }

    const order = (orderData?.[0] || null) as OrderRow | null;

    if (!order) {
      return NextResponse.json(
        { error: "Pedido não encontrado para esta empresa." },
        { status: 404 },
      );
    }

    const { data: companyData, error: companyError } = await supabaseAdmin
      .from("companies")
      .select(
        `
        id,
        name,
        plan_type,
        subscription_status,
        trial_starts_at,
        trial_ends_at,
        subscription_ends_at,
        blocked_at,
        blocked_reason
      `,
      )
      .eq("id", context.companyId)
      .limit(1);

    if (companyError) {
      return NextResponse.json({ error: companyError.message }, { status: 400 });
    }

    const company = (companyData?.[0] || null) as CompanyRow | null;

    if (!company) {
      return NextResponse.json(
        { error: "Empresa não encontrada." },
        { status: 404 },
      );
    }

    const planAccess = getCompanyPlanAccess(company);
    const whatsappAvailable = canUseWhatsAppAutomation(planAccess);
    const monthlyMessageLimit = getWhatsAppMonthlyMessageLimit(planAccess);

    if (!whatsappAvailable) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: WHATSAPP_PRO_REQUIRED_MESSAGE,
      });
    }

    const { data: instanceData, error: instanceError } = await supabaseAdmin
      .from("whatsapp_instances")
      .select("id, company_id, instance_name, phone, status, warmup_status, daily_message_limit")
      .eq("company_id", context.companyId)
      .limit(1);

    if (instanceError) {
      return NextResponse.json(
        { error: instanceError.message },
        { status: 400 },
      );
    }

    const instance = (instanceData?.[0] || null) as WhatsAppInstanceRow | null;

    if (!instance) {
      return NextResponse.json(
        {
          error:
            "Nenhuma instância WhatsApp vinculada. Configure em Configurações > WhatsApp.",
        },
        { status: 400 },
      );
    }

    const { data: settingsData, error: settingsError } = await supabaseAdmin
      .from("whatsapp_automation_settings")
      .select(
        `
        id,
        company_id,
        enabled,
        send_on_order_accepted,
        send_on_order_preparing,
        send_on_order_ready,
        send_on_order_out_for_delivery,
        send_on_order_finished,
        send_on_payment_confirmed,
        monthly_message_limit,
        order_accepted_template,
        order_preparing_template,
        order_ready_template,
        order_out_for_delivery_template,
        order_finished_template,
        payment_confirmed_template
      `,
      )
      .eq("company_id", context.companyId)
      .limit(1);

    if (settingsError) {
      return NextResponse.json(
        { error: settingsError.message },
        { status: 400 },
      );
    }

    const settings = (settingsData?.[0] ||
      null) as WhatsAppAutomationSettingsRow | null;

    if (!settings) {
      return NextResponse.json(
        { error: "Configurações de automação não encontradas." },
        { status: 400 },
      );
    }

    let message = buildMessage({
      company,
      order,
      eventType,
      settings,
    });

    if (!isEventEnabled({ eventType, settings })) {
      await createMessageLog({
        companyId: context.companyId,
        instanceId: instance.id,
        orderId: order.id,
        eventType,
        toPhone: order.customer_phone || "",
        message,
        status: "skipped",
        errorMessage: "Automação desativada para este evento.",
      });

      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "Automação desativada para este evento.",
      });
    }

    if (!order.whatsapp_opt_in) {
      await createMessageLog({
        companyId: context.companyId,
        instanceId: instance.id,
        orderId: order.id,
        eventType,
        toPhone: order.customer_phone || "",
        message,
        status: "skipped",
        errorMessage: "Cliente não autorizou receber atualizações deste pedido pelo WhatsApp.",
      });

      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "Cliente não autorizou receber atualizações deste pedido pelo WhatsApp.",
      });
    }

    if (instance.warmup_status !== "completed") {
      const reason = getWarmupBlockReason(instance.warmup_status);

      await createMessageLog({
        companyId: context.companyId,
        instanceId: instance.id,
        orderId: order.id,
        eventType,
        toPhone: order.customer_phone || "",
        message,
        status: "skipped",
        errorMessage: reason,
      });

      return NextResponse.json({
        success: true,
        skipped: true,
        reason,
      });
    }

    const number = normalizeWhatsAppNumber(order.customer_phone || "");

    if (!number || !isValidWhatsAppNumber(number)) {
      await createMessageLog({
        companyId: context.companyId,
        instanceId: instance.id,
        orderId: order.id,
        eventType,
        toPhone: order.customer_phone || "",
        message,
        status: "skipped",
        errorMessage: "Pedido sem telefone válido para WhatsApp.",
      });

      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "Pedido sem telefone válido para WhatsApp.",
      });
    }


    const alreadySentLog = await getAlreadySentMessageLog({
      companyId: context.companyId,
      orderId: order.id,
      eventType,
    });

    if (alreadySentLog) {
      return NextResponse.json({
        success: true,
        skipped: true,
        duplicated: true,
        reason: "Esta notificação já foi enviada para este pedido.",
      });
    }

    const sentCount = await getSentMessagesCountThisMonth(context.companyId);

    if (sentCount >= monthlyMessageLimit) {
      await createMessageLog({
        companyId: context.companyId,
        instanceId: instance.id,
        orderId: order.id,
        eventType,
        toPhone: number,
        message,
        status: "skipped",
        errorMessage: "Limite mensal de mensagens atingido.",
      });

      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "Limite mensal de mensagens atingido.",
      });
    }

    const evolutionState = await getEvolutionConnectionState(
      instance.instance_name,
    );

    const providerState = getEvolutionStateLabel(evolutionState);
    const status = mapEvolutionStateToMenuziStatus(providerState);

    await supabaseAdmin
      .from("whatsapp_instances")
      .update({
        status,
        connected_at: status === "connected" ? new Date().toISOString() : null,
        disconnected_at:
          status === "disconnected" ? new Date().toISOString() : null,
        last_error: status === "error" ? providerState : null,
      })
      .eq("id", instance.id);

    if (status !== "connected") {
      await createMessageLog({
        companyId: context.companyId,
        instanceId: instance.id,
        orderId: order.id,
        eventType,
        toPhone: number,
        message,
        status: "skipped",
        providerResponse: evolutionState,
        errorMessage: `Instância não conectada. Estado atual: ${providerState}`,
      });

      return NextResponse.json({
        success: true,
        skipped: true,
        reason: `Instância não conectada. Estado atual: ${providerState}`,
      });
    }

    const reviewUrl =
      eventType === "order_finished"
        ? await createOrderReviewUrl({ request, order })
        : "";

    message = buildMessage({
      company,
      order,
      eventType,
      settings,
      reviewUrl,
    });

    try {
      const providerResponse = await sendEvolutionTextMessage({
        instanceName: instance.instance_name,
        number,
        text: message,
      });

      await createMessageLog({
        companyId: context.companyId,
        instanceId: instance.id,
        orderId: order.id,
        eventType,
        toPhone: number,
        message,
        status: "sent",
        providerResponse,
      });

      return NextResponse.json({
        success: true,
        sent: true,
        event_type: eventType,
        to_phone: number,
      });
    } catch (sendError) {
      const errorMessage = getErrorMessage(sendError);

      await createMessageLog({
        companyId: context.companyId,
        instanceId: instance.id,
        orderId: order.id,
        eventType,
        toPhone: number,
        message,
        status: "failed",
        errorMessage,
      });

      return NextResponse.json(
        {
          error: errorMessage,
        },
        { status: 400 },
      );
    }
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 },
    );
  }
}