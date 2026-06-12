import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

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

type BillingIntegration = {
  id: string;
  company_id: string;
  plan_type: string;
  status: string | null;
  current_period_ends_at: string | null;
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

  const { data, error } = await supabase.rpc(
    "find_company_billing_integration_from_webhook",
    {
      p_subscription_id: payment.subscription || null,
      p_payment_link_id: payment.paymentLink || null,
      p_customer_id: payment.customer || null,
    }
  );

  if (error) {
    throw new Error(error.message);
  }

  return ((data || [])[0] || null) as BillingIntegration | null;
}

async function registerBillingEvent({
  payload,
  integration,
}: {
  payload: AsaasWebhookPayload;
  integration: BillingIntegration | null;
}) {
  const supabase = await createClient();
  const payment = payload.payment;

  const { error } = await supabase.rpc("save_billing_event_from_webhook", {
    p_company_id: integration?.company_id || null,
    p_billing_integration_id: integration?.id || null,
    p_provider: "asaas",
    p_event_type: payload.event || "UNKNOWN_EVENT",
    p_external_payment_id: payment?.id || null,
    p_external_subscription_id: payment?.subscription || null,
    p_external_customer_id: payment?.customer || null,
    p_payload: payload,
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
  integration: BillingIntegration;
  payment: AsaasPayment;
  eventType: string;
}) {
  const supabase = await createClient();

  const { error } = await supabase.rpc(
    "activate_company_subscription_from_webhook",
    {
      p_integration_id: integration.id,
      p_event_type: eventType,
      p_customer_id: payment.customer || null,
      p_subscription_id: payment.subscription || null,
      p_payment_id: payment.id || null,
    }
  );

  if (error) {
    throw new Error(error.message);
  }
}

async function updateIntegrationStatus({
  integration,
  payment,
  status,
  eventType,
}: {
  integration: BillingIntegration;
  payment: AsaasPayment;
  status: string;
  eventType: string;
}) {
  const supabase = await createClient();

  const { error } = await supabase.rpc(
    "update_company_billing_status_from_webhook",
    {
      p_integration_id: integration.id,
      p_status: status,
      p_event_type: eventType,
      p_customer_id: payment.customer || null,
      p_subscription_id: payment.subscription || null,
      p_payment_id: payment.id || null,
    }
  );

  if (error) {
    throw new Error(error.message);
  }
}

export async function POST(request: Request) {
  try {
    if (!isAuthorizedWebhook(request)) {
      return NextResponse.json(
        { error: "Webhook não autorizado." },
        { status: 401 }
      );
    }

    const payload = (await request.json()) as AsaasWebhookPayload;
    const eventType = payload.event || "UNKNOWN_EVENT";
    const payment = payload.payment;
    const integration = await findBillingIntegration(payment);

    await registerBillingEvent({ payload, integration });

    if (!integration || !payment) {
      return NextResponse.json({
        received: true,
        ignored: true,
        reason: "Evento sem pagamento ou sem integração vinculada.",
      });
    }

    if (PAID_EVENTS.has(eventType)) {
      await activateCompanySubscription({
        integration,
        payment,
        eventType,
      });

      return NextResponse.json({
        received: true,
        processed: true,
        action: "subscription_activated",
      });
    }

    if (OVERDUE_EVENTS.has(eventType)) {
      await updateIntegrationStatus({
        integration,
        payment,
        status: "overdue",
        eventType,
      });

      return NextResponse.json({
        received: true,
        processed: true,
        action: "subscription_overdue",
      });
    }

    if (CANCELED_EVENTS.has(eventType)) {
      await updateIntegrationStatus({
        integration,
        payment,
        status: "attention_required",
        eventType,
      });

      return NextResponse.json({
        received: true,
        processed: true,
        action: "attention_required",
      });
    }

    if (payment.customer || payment.subscription || payment.id) {
      await updateIntegrationStatus({
        integration,
        payment,
        status: integration.status || "pending",
        eventType,
      });
    }

    return NextResponse.json({
      received: true,
      ignored: true,
      eventType,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro no webhook Asaas.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}