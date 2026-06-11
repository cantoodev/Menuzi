import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { getNextSubscriptionEndDate } from "@/lib/asaas";

type AsaasPayment = {
  id?: string;
  customer?: string;
  subscription?: string;
  paymentLink?: string;
  status?: string;
  value?: number;
  dueDate?: string;
  externalReference?: string;
};

type AsaasWebhookPayload = {
  id?: string;
  event?: string;
  payment?: AsaasPayment;
};

const PAID_EVENTS = new Set(["PAYMENT_RECEIVED", "PAYMENT_CONFIRMED"]);
const OVERDUE_EVENTS = new Set(["PAYMENT_OVERDUE"]);
const CANCELED_EVENTS = new Set([
  "PAYMENT_DELETED",
  "PAYMENT_REFUNDED",
  "PAYMENT_CHARGEBACK_REQUESTED",
  "PAYMENT_CHARGEBACK_DISPUTE",
  "PAYMENT_CHARGEBACK_DISPUTE_LOST",
]);

function isAuthorizedWebhook(request: Request) {
  const expectedToken = process.env.ASAAS_WEBHOOK_TOKEN;

  if (!expectedToken) return true;

  const authorization = request.headers.get("authorization") || "";
  const bearerToken = authorization.startsWith("Bearer ")
    ? authorization.replace("Bearer ", "").trim()
    : "";

  const receivedToken =
    request.headers.get("asaas-access-token") ||
    request.headers.get("x-asaas-token") ||
    request.headers.get("access_token") ||
    bearerToken ||
    new URL(request.url).searchParams.get("token");

  return receivedToken === expectedToken;
}

async function findBillingIntegration(payment: AsaasPayment | undefined) {
  if (!payment) return null;

  const supabase = await createClient();

  const filters = [
    payment.subscription
      ? { column: "asaas_subscription_id", value: payment.subscription }
      : null,
    payment.paymentLink
      ? { column: "asaas_payment_link_id", value: payment.paymentLink }
      : null,
    payment.customer ? { column: "asaas_customer_id", value: payment.customer } : null,
  ].filter(Boolean) as { column: string; value: string }[];

  for (const filter of filters) {
    const { data, error } = await supabase
      .from("company_billing_integrations")
      .select("id, company_id, plan_type, status, current_period_ends_at")
      .eq("provider", "asaas")
      .eq(filter.column, filter.value)
      .limit(1);

    if (error) {
      throw new Error(error.message);
    }

    if (data?.[0]) return data[0];
  }

  return null;
}

async function registerBillingEvent({
  payload,
  integration,
}: {
  payload: AsaasWebhookPayload;
  integration: {
    id: string;
    company_id: string;
  } | null;
}) {
  const supabase = await createClient();
  const payment = payload.payment;

  const { error } = await supabase.from("billing_events").insert({
    company_id: integration?.company_id || null,
    billing_integration_id: integration?.id || null,
    provider: "asaas",
    event_type: payload.event || "UNKNOWN_EVENT",
    external_payment_id: payment?.id || null,
    external_subscription_id: payment?.subscription || null,
    external_customer_id: payment?.customer || null,
    payload,
    processed_at: new Date().toISOString(),
  });

  if (error) {
    throw new Error(error.message);
  }
}

async function activateCompanySubscription({
  integration,
  payment,
  eventType,
}: {
  integration: {
    id: string;
    company_id: string;
    plan_type: string;
    current_period_ends_at: string | null;
  };
  payment: AsaasPayment;
  eventType: string;
}) {
  const supabase = await createClient();

  const { data: companyData, error: companyError } = await supabase
    .from("companies")
    .select("subscription_ends_at")
    .eq("id", integration.company_id)
    .limit(1);

  if (companyError) {
    throw new Error(companyError.message);
  }

  const currentSubscriptionEndsAt = companyData?.[0]?.subscription_ends_at || null;
  const nextEndDate = getNextSubscriptionEndDate(currentSubscriptionEndsAt);
  const nextEndDateIso = nextEndDate.toISOString();

  const { error: integrationError } = await supabase
    .from("company_billing_integrations")
    .update({
      status: "active",
      asaas_customer_id: payment.customer || null,
      asaas_subscription_id: payment.subscription || null,
      asaas_last_payment_id: payment.id || null,
      current_period_starts_at: new Date().toISOString(),
      current_period_ends_at: nextEndDateIso,
      last_event_type: eventType,
      last_event_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", integration.id);

  if (integrationError) {
    throw new Error(integrationError.message);
  }

  const { error: companyUpdateError } = await supabase
    .from("companies")
    .update({
      plan_type: integration.plan_type === "pro" ? "pro" : "basic",
      subscription_status: "active",
      subscription_ends_at: nextEndDateIso,
      blocked_at: null,
      blocked_reason: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", integration.company_id);

  if (companyUpdateError) {
    throw new Error(companyUpdateError.message);
  }
}

async function updateIntegrationStatus({
  integration,
  payment,
  status,
  eventType,
}: {
  integration: {
    id: string;
    company_id: string;
  };
  payment: AsaasPayment;
  status: string;
  eventType: string;
}) {
  const supabase = await createClient();

  const { error } = await supabase
    .from("company_billing_integrations")
    .update({
      status,
      asaas_customer_id: payment.customer || null,
      asaas_subscription_id: payment.subscription || null,
      asaas_last_payment_id: payment.id || null,
      last_event_type: eventType,
      last_event_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", integration.id);

  if (error) {
    throw new Error(error.message);
  }
}

export async function POST(request: Request) {
  try {
    if (!isAuthorizedWebhook(request)) {
      return NextResponse.json({ error: "Webhook não autorizado." }, { status: 401 });
    }

    const payload = (await request.json()) as AsaasWebhookPayload;
    const eventType = payload.event || "UNKNOWN_EVENT";
    const payment = payload.payment;
    const integration = await findBillingIntegration(payment);

    await registerBillingEvent({ payload, integration });

    if (!integration || !payment) {
      return NextResponse.json({ received: true, ignored: true });
    }

    if (payment.customer || payment.subscription) {
      await updateIntegrationStatus({
        integration,
        payment,
        status: integration.status || "pending",
        eventType,
      });
    }

    if (PAID_EVENTS.has(eventType)) {
      await activateCompanySubscription({
        integration,
        payment,
        eventType,
      });
    } else if (OVERDUE_EVENTS.has(eventType)) {
      await updateIntegrationStatus({
        integration,
        payment,
        status: "overdue",
        eventType,
      });
    } else if (CANCELED_EVENTS.has(eventType)) {
      await updateIntegrationStatus({
        integration,
        payment,
        status: "attention_required",
        eventType,
      });
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro no webhook Asaas.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
