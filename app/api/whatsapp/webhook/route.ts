import { NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import {
  isValidWhatsAppNumber,
  isWhatsAppIntegrationEnabled,
  normalizeWhatsAppNumber,
  sendEvolutionTextMessage,
} from "@/lib/evolution";
import { getCompanyPlanAccess, type CompanyPlanData } from "@/lib/plan";
import { canUseWhatsAppAutomation } from "@/lib/plans";

type RecordValue = Record<string, unknown>;

type CompanyRow = CompanyPlanData & {
  id: string;
  name: string | null;
  slug: string | null;
};

type WhatsAppInstanceRow = {
  id: string;
  company_id: string;
  instance_name: string;
  status: string;
  warmup_status: string | null;
};

type WhatsAppAutomationSettingsRow = {
  id: string;
  company_id: string;
  greeting_enabled: boolean | null;
  greeting_message: string | null;
  greeting_send_menu_link: boolean | null;
};

const DEFAULT_GREETING_MESSAGE = `Olá! Seja bem-vindo ao {{restaurante}} 👋

Para fazer seu pedido, acesse nosso cardápio digital:
{{cardapio_link}}

Se precisar de ajuda, nossa equipe já te responde por aqui.`;

function isRecord(value: unknown): value is RecordValue {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function getRecord(value: unknown, key: string) {
  if (!isRecord(value)) return null;

  const child = value[key];

  return isRecord(child) ? child : null;
}

function getString(value: unknown) {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);

  return "";
}

function getBoolean(value: unknown) {
  if (typeof value === "boolean") return value;

  return false;
}

function getNestedString(value: unknown, path: string[]) {
  let current: unknown = value;

  for (const key of path) {
    if (!isRecord(current)) return "";

    current = current[key];
  }

  return getString(current).trim();
}

function getNestedBoolean(value: unknown, path: string[]) {
  let current: unknown = value;

  for (const key of path) {
    if (!isRecord(current)) return false;

    current = current[key];
  }

  return getBoolean(current);
}

function getWebhookSecret(request: Request) {
  const url = new URL(request.url);

  return (
    request.headers.get("x-menuzi-webhook-secret") ||
    request.headers.get("x-webhook-secret") ||
    request.headers.get("x-evolution-secret") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    url.searchParams.get("secret") ||
    ""
  );
}

function verifyWebhookSecret(request: Request) {
  const expectedSecret = process.env.WHATSAPP_WEBHOOK_SECRET;

  if (!expectedSecret) return true;

  return getWebhookSecret(request) === expectedSecret;
}

function getBaseUrl() {
  const configuredUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_VERCEL_URL ||
    process.env.VERCEL_URL ||
    "";

  if (!configuredUrl) return "https://menuzi.com.br";

  if (configuredUrl.startsWith("http://") || configuredUrl.startsWith("https://")) {
    return configuredUrl.replace(/\/+$/, "");
  }

  return `https://${configuredUrl.replace(/\/+$/, "")}`;
}

function getPayloadData(payload: unknown) {
  return getRecord(payload, "data") || getRecord(payload, "message") || payload;
}

function getInstanceName(payload: unknown) {
  return (
    getNestedString(payload, ["instance"]) ||
    getNestedString(payload, ["instanceName"]) ||
    getNestedString(payload, ["data", "instance"]) ||
    getNestedString(payload, ["data", "instanceName"]) ||
    getNestedString(payload, ["instance", "instanceName"])
  );
}

function getEventName(payload: unknown) {
  return (
    getNestedString(payload, ["event"]) ||
    getNestedString(payload, ["type"]) ||
    getNestedString(payload, ["data", "event"])
  ).toLowerCase();
}

function isMessageWebhook(payload: unknown) {
  const eventName = getEventName(payload);

  if (!eventName) return true;

  return eventName.includes("message");
}

function getRemoteJid(payload: unknown) {
  const data = getPayloadData(payload);

  return (
    getNestedString(data, ["key", "remoteJid"]) ||
    getNestedString(data, ["remoteJid"]) ||
    getNestedString(data, ["sender"]) ||
    getNestedString(data, ["from"]) ||
    getNestedString(payload, ["sender"]) ||
    getNestedString(payload, ["from"])
  );
}

function isFromMe(payload: unknown) {
  const data = getPayloadData(payload);

  return (
    getNestedBoolean(data, ["key", "fromMe"]) ||
    getNestedBoolean(data, ["fromMe"]) ||
    getNestedBoolean(payload, ["fromMe"])
  );
}

function getPushName(payload: unknown) {
  const data = getPayloadData(payload);

  return (
    getNestedString(data, ["pushName"]) ||
    getNestedString(data, ["senderName"]) ||
    getNestedString(payload, ["pushName"])
  );
}

function getIncomingText(payload: unknown) {
  const data = getPayloadData(payload);

  return (
    getNestedString(data, ["message", "conversation"]) ||
    getNestedString(data, ["message", "extendedTextMessage", "text"]) ||
    getNestedString(data, ["message", "text"]) ||
    getNestedString(data, ["text"]) ||
    getNestedString(data, ["body"]) ||
    getNestedString(payload, ["text"]) ||
    getNestedString(payload, ["body"])
  ).trim();
}

function isGroupOrBroadcast(remoteJid: string) {
  const normalizedJid = remoteJid.toLowerCase();

  return (
    normalizedJid.includes("@g.us") ||
    normalizedJid.includes("status@broadcast") ||
    normalizedJid.includes("broadcast")
  );
}

function normalizeBrazilianMobileNumberForSending(value: string) {
  const digits = normalizeWhatsAppNumber(value).replace(/\D/g, "");

  /*
    Em alguns eventos recebidos pelo WhatsApp/Evolution, números brasileiros
    podem chegar no JID sem o nono dígito após o DDD.
    Exemplo recebido: 553175433150
    Número usado para envio: 5531975433150

    Aplicamos a correção somente para Brasil com 12 dígitos totais
    e quando o número local parece celular. Assim evitamos alterar
    telefone fixo ou números internacionais.
  */
  if (digits.startsWith("55") && digits.length === 12) {
    const countryCode = digits.slice(0, 2);
    const areaCode = digits.slice(2, 4);
    const localNumber = digits.slice(4);
    const firstLocalDigit = localNumber[0] || "";

    if (["6", "7", "8", "9"].includes(firstLocalDigit)) {
      return `${countryCode}${areaCode}9${localNumber}`;
    }
  }

  return digits;
}

function getPhoneFromRemoteJid(remoteJid: string) {
  const jidStart = remoteJid.split("@")[0] || remoteJid;
  const digits = jidStart.replace(/\D/g, "");

  return normalizeBrazilianMobileNumberForSending(digits);
}

function getDayRangeSaoPaulo() {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const currentDate = formatter.format(new Date());
  const start = new Date(`${currentDate}T00:00:00-03:00`);
  const end = new Date(start);

  end.setUTCDate(end.getUTCDate() + 1);

  return {
    start: start.toISOString(),
    end: end.toISOString(),
  };
}

function getCustomerFirstName(customerName: string) {
  const trimmedName = customerName.trim();

  if (!trimmedName) return "cliente";

  return trimmedName.split(" ")[0] || trimmedName;
}

function applyGreetingVariables(params: {
  template: string;
  company: CompanyRow;
  cardapioLink: string;
  customerName: string;
}) {
  const restaurantName = params.company.name || "Restaurante";
  const customerName = params.customerName || "cliente";

  return params.template
    .replaceAll("{{restaurante}}", restaurantName)
    .replaceAll("{{cardapio_link}}", params.cardapioLink)
    .replaceAll("{{cliente}}", customerName)
    .replaceAll("{{primeiro_nome}}", getCustomerFirstName(customerName));
}

function buildGreetingMessage(params: {
  settings: WhatsAppAutomationSettingsRow;
  company: CompanyRow;
  customerName: string;
}) {
  const cardapioLink = `${getBaseUrl()}/cardapio/${params.company.slug || ""}`;
  const rawTemplate = params.settings.greeting_message?.trim() || DEFAULT_GREETING_MESSAGE;
  const template =
    params.settings.greeting_send_menu_link === false
      ? rawTemplate.replaceAll("{{cardapio_link}}", "")
      : rawTemplate;

  const message = applyGreetingVariables({
    template,
    company: params.company,
    cardapioLink,
    customerName: params.customerName,
  }).trim();

  if (
    params.settings.greeting_send_menu_link !== false &&
    !rawTemplate.includes("{{cardapio_link}}") &&
    !message.includes(cardapioLink)
  ) {
    return `${message}\n\nCardápio digital:\n${cardapioLink}`;
  }

  return message;
}

async function getAlreadySentGreeting(params: {
  companyId: string;
  contactPhone: string;
}) {
  const supabaseAdmin = createAdminClient();
  const { start, end } = getDayRangeSaoPaulo();

  const { data, error } = await supabaseAdmin
    .from("whatsapp_auto_reply_logs")
    .select("id")
    .eq("company_id", params.companyId)
    .eq("contact_phone", params.contactPhone)
    .eq("reply_type", "daily_greeting")
    .in("status", ["sent", "pending", "processing"])
    .gte("created_at", start)
    .lt("created_at", end)
    .limit(1);

  if (error) {
    throw new Error(error.message);
  }

  return data?.[0] || null;
}

async function createAutoReplyLog(params: {
  companyId: string;
  instanceId: string;
  contactPhone: string;
  inboundMessage: string;
  message: string;
  status: "sent" | "failed" | "skipped" | "pending" | "processing";
  providerResponse?: unknown;
  errorMessage?: string | null;
}) {
  const supabaseAdmin = createAdminClient();

  const { data, error } = await supabaseAdmin
    .from("whatsapp_auto_reply_logs")
    .insert({
      company_id: params.companyId,
      whatsapp_instance_id: params.instanceId,
      contact_phone: params.contactPhone,
      reply_type: "daily_greeting",
      inbound_message: params.inboundMessage,
      message: params.message,
      status: params.status,
      provider_response: params.providerResponse || null,
      error_message: params.errorMessage || null,
      sent_at: params.status === "sent" ? new Date().toISOString() : null,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return null;
    }

    throw new Error(error.message);
  }

  return data as { id: string };
}

async function cleanupStaleProcessingGreeting(params: {
  companyId: string;
  contactPhone: string;
}) {
  const supabaseAdmin = createAdminClient();
  const staleDate = new Date(Date.now() - 10 * 60 * 1000).toISOString();

  const { error } = await supabaseAdmin
    .from("whatsapp_auto_reply_logs")
    .update({
      status: "failed",
      error_message:
        "Processamento antigo liberado automaticamente para permitir novo teste.",
    })
    .eq("company_id", params.companyId)
    .eq("contact_phone", params.contactPhone)
    .eq("reply_type", "daily_greeting")
    .eq("status", "processing")
    .lt("created_at", staleDate);

  if (error) {
    throw new Error(error.message);
  }
}

async function createAutoReplyReservation(params: {
  companyId: string;
  instanceId: string;
  contactPhone: string;
  inboundMessage: string;
  message: string;
}) {
  return createAutoReplyLog({
    companyId: params.companyId,
    instanceId: params.instanceId,
    contactPhone: params.contactPhone,
    inboundMessage: params.inboundMessage,
    message: params.message,
    status: "processing",
    errorMessage: "Saudação em processamento.",
  });
}

async function updateAutoReplyLog(params: {
  logId: string;
  status: "sent" | "failed" | "skipped" | "pending";
  providerResponse?: unknown;
  errorMessage?: string | null;
}) {
  const supabaseAdmin = createAdminClient();

  const { error } = await supabaseAdmin
    .from("whatsapp_auto_reply_logs")
    .update({
      status: params.status,
      provider_response: params.providerResponse || null,
      error_message: params.errorMessage || null,
      sent_at: params.status === "sent" ? new Date().toISOString() : null,
    })
    .eq("id", params.logId);

  if (error) {
    throw new Error(error.message);
  }
}

function getProviderStatus(providerResponse: unknown) {
  const status =
    getNestedString(providerResponse, ["status"]) ||
    getNestedString(providerResponse, ["response", "status"]) ||
    getNestedString(providerResponse, ["data", "status"]) ||
    getNestedString(providerResponse, ["message", "status"]);

  return status.trim().toUpperCase();
}

function getProviderMessageId(providerResponse: unknown) {
  return (
    getNestedString(providerResponse, ["key", "id"]) ||
    getNestedString(providerResponse, ["response", "key", "id"]) ||
    getNestedString(providerResponse, ["data", "key", "id"])
  );
}

function isProviderConfirmedSent(providerResponse: unknown) {
  const providerStatus = getProviderStatus(providerResponse).toLowerCase();

  return [
    "sent",
    "success",
    "server_ack",
    "delivery_ack",
    "delivered",
    "read",
  ].includes(providerStatus);
}

function isProviderPending(providerResponse: unknown) {
  return getProviderStatus(providerResponse).toLowerCase() === "pending";
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Erro no webhook do WhatsApp.";
}

export async function POST(request: Request) {
  try {
    if (!isWhatsAppIntegrationEnabled()) {
      return NextResponse.json({ success: true, skipped: true });
    }

    if (!verifyWebhookSecret(request)) {
      return NextResponse.json({ error: "Webhook não autorizado." }, { status: 401 });
    }

    const payload = (await request.json().catch(() => null)) as unknown;

    if (!payload || !isMessageWebhook(payload)) {
      return NextResponse.json({ success: true, skipped: true });
    }

    const instanceName = getInstanceName(payload);

    if (!instanceName) {
      return NextResponse.json({ success: true, skipped: true, reason: "Instância não informada." });
    }

    const remoteJid = getRemoteJid(payload);
    const inboundMessage = getIncomingText(payload);

    if (!remoteJid || !inboundMessage) {
      return NextResponse.json({ success: true, skipped: true, reason: "Mensagem sem texto." });
    }

    if (isFromMe(payload) || isGroupOrBroadcast(remoteJid)) {
      return NextResponse.json({ success: true, skipped: true });
    }

    const contactPhone = getPhoneFromRemoteJid(remoteJid);

    if (!contactPhone || !isValidWhatsAppNumber(contactPhone)) {
      return NextResponse.json({ success: true, skipped: true, reason: "Telefone inválido." });
    }

    const supabaseAdmin = createAdminClient();

    const { data: instanceData, error: instanceError } = await supabaseAdmin
      .from("whatsapp_instances")
      .select("id, company_id, instance_name, status, warmup_status")
      .eq("instance_name", instanceName)
      .limit(1);

    if (instanceError) {
      throw new Error(instanceError.message);
    }

    const instance = (instanceData?.[0] || null) as WhatsAppInstanceRow | null;

    if (!instance) {
      return NextResponse.json({ success: true, skipped: true, reason: "Instância não vinculada." });
    }

    if (instance.status !== "connected" || instance.warmup_status !== "completed") {
      return NextResponse.json({ success: true, skipped: true, reason: "Instância sem automação liberada." });
    }

    const { data: companyData, error: companyError } = await supabaseAdmin
      .from("companies")
      .select(
        `
        id,
        name,
        slug,
        plan_type,
        subscription_status,
        trial_starts_at,
        trial_ends_at,
        subscription_ends_at,
        blocked_at,
        blocked_reason
      `,
      )
      .eq("id", instance.company_id)
      .limit(1);

    if (companyError) {
      throw new Error(companyError.message);
    }

    const company = (companyData?.[0] || null) as CompanyRow | null;

    if (!company || !company.slug) {
      return NextResponse.json({ success: true, skipped: true, reason: "Empresa sem cardápio público." });
    }

    const planAccess = getCompanyPlanAccess(company);

    if (!canUseWhatsAppAutomation(planAccess)) {
      return NextResponse.json({ success: true, skipped: true, reason: "Plano sem WhatsApp." });
    }

    const { data: settingsData, error: settingsError } = await supabaseAdmin
      .from("whatsapp_automation_settings")
      .select("id, company_id, greeting_enabled, greeting_message, greeting_send_menu_link")
      .eq("company_id", instance.company_id)
      .limit(1);

    if (settingsError) {
      throw new Error(settingsError.message);
    }

    const settings = (settingsData?.[0] || null) as WhatsAppAutomationSettingsRow | null;

    if (!settings?.greeting_enabled) {
      return NextResponse.json({ success: true, skipped: true, reason: "Saudação desativada." });
    }

    const alreadySent = await getAlreadySentGreeting({
      companyId: instance.company_id,
      contactPhone,
    });

    if (alreadySent) {
      return NextResponse.json({ success: true, skipped: true, reason: "Saudação já enviada hoje." });
    }

    const message = buildGreetingMessage({
      settings,
      company,
      customerName: getPushName(payload),
    });

    await cleanupStaleProcessingGreeting({
      companyId: instance.company_id,
      contactPhone,
    });

    const reservation = await createAutoReplyReservation({
      companyId: instance.company_id,
      instanceId: instance.id,
      contactPhone,
      inboundMessage,
      message,
    });

    if (!reservation) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "Saudação já enviada ou em processamento hoje.",
      });
    }

    try {
      const providerResponse = await sendEvolutionTextMessage({
        instanceName: instance.instance_name,
        number: contactPhone,
        text: message,
      });

      if (isProviderConfirmedSent(providerResponse)) {
        await updateAutoReplyLog({
          logId: reservation.id,
          status: "sent",
          providerResponse,
        });

        return NextResponse.json({
          success: true,
          sent: true,
          provider_status: getProviderStatus(providerResponse),
          reply_type: "daily_greeting",
          to_phone: contactPhone,
        });
      }

      if (isProviderPending(providerResponse) || getProviderMessageId(providerResponse)) {
        const providerStatus = getProviderStatus(providerResponse) || "PENDING";
        const errorMessage =
          "Evolution retornou PENDING. A mensagem foi aceita pela API, mas a entrega não foi confirmada.";

        await updateAutoReplyLog({
          logId: reservation.id,
          status: "pending",
          providerResponse,
          errorMessage,
        });

        return NextResponse.json({
          success: true,
          pending: true,
          provider_status: providerStatus,
          reason: errorMessage,
          reply_type: "daily_greeting",
          to_phone: contactPhone,
        });
      }

      const providerStatus = getProviderStatus(providerResponse) || "UNKNOWN";
      const errorMessage = `Evolution retornou status ${providerStatus}. A entrega não foi confirmada.`;

      await updateAutoReplyLog({
        logId: reservation.id,
        status: "failed",
        providerResponse,
        errorMessage,
      });

      return NextResponse.json({
        success: true,
        failed: true,
        provider_status: providerStatus,
        reason: errorMessage,
        to_phone: contactPhone,
      });
    } catch (sendError) {
      const errorMessage = getErrorMessage(sendError);

      await updateAutoReplyLog({
        logId: reservation.id,
        status: "failed",
        errorMessage,
      });

      return NextResponse.json({ success: true, failed: true, error: errorMessage });
    }
  } catch (error) {
    return NextResponse.json(
      { success: false, error: getErrorMessage(error) },
      { status: 500 },
    );
  }
}
