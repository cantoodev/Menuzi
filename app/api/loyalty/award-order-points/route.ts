import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

type AwardOrderPointsRequest = {
  orderId?: unknown;
};

type ProfileRow = {
  company_id: string | null;
};

type OrderRow = {
  id: string;
  company_id: string;
  order_number: number | null;
  origin: string | null;
  status: string | null;
  payment_status: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  total: number | null;
};

type LoyaltySettingsRow = {
  active: boolean | null;
  money_per_point: number | null;
};

type CustomerRow = {
  id: string;
  name: string;
  whatsapp: string | null;
  active: boolean | null;
};

type LoyaltyMovementRow = {
  id: string;
  points: number;
};

export const dynamic = "force-dynamic";

function getStringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");

  if (digits.startsWith("55") && digits.length > 11) {
    return digits.slice(2);
  }

  return digits;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Erro ao gerar pontos de fidelidade.";
}

function errorResponse(message: string, status = 400) {
  return NextResponse.json(
    {
      success: false,
      error: message,
    },
    {
      status,
    },
  );
}

function isEligibleOrder(order: OrderRow) {
  if (order.status === "canceled") return false;
  if (order.payment_status === "canceled") return false;
  if (order.payment_status === "refunded") return false;

  return (
    order.payment_status === "paid" ||
    order.status === "closed" ||
    order.status === "finished" ||
    order.status === "delivered"
  );
}

function calculatePoints({
  orderTotal,
  moneyPerPoint,
}: {
  orderTotal: number;
  moneyPerPoint: number;
}) {
  if (orderTotal <= 0 || moneyPerPoint <= 0) return 0;

  return Math.floor(orderTotal / moneyPerPoint);
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as
      | AwardOrderPointsRequest
      | null;

    const orderId = getStringValue(body?.orderId);

    if (!orderId) {
      return errorResponse("Pedido inválido.");
    }

    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return errorResponse("Usuário não autenticado.", 401);
    }

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (profileError) {
      return errorResponse(profileError.message, 400);
    }

    const profile = (profileData?.[0] || null) as ProfileRow | null;
    const companyId = profile?.company_id;

    if (!companyId) {
      return errorResponse("Empresa não encontrada.", 404);
    }

    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .select(
        "id, company_id, order_number, origin, status, payment_status, customer_name, customer_phone, total",
      )
      .eq("id", orderId)
      .eq("company_id", companyId)
      .maybeSingle();

    if (orderError) {
      return errorResponse(orderError.message, 400);
    }

    const order = orderData as OrderRow | null;

    if (!order) {
      return errorResponse("Pedido não encontrado.", 404);
    }

    if (order.origin !== "qr_code") {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "only_public_menu_orders",
      });
    }

    if (!isEligibleOrder(order)) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "order_not_eligible",
      });
    }

    const normalizedPhone = normalizePhone(order.customer_phone || "");

    if (normalizedPhone.length < 10 || normalizedPhone.length > 11) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "customer_phone_missing",
      });
    }

    const { data: settingsData, error: settingsError } = await supabase
      .from("loyalty_settings")
      .select("active, money_per_point")
      .eq("company_id", companyId)
      .maybeSingle();

    if (settingsError) {
      return errorResponse(settingsError.message, 400);
    }

    const settings = settingsData as LoyaltySettingsRow | null;

    if (!settings?.active) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "loyalty_disabled",
      });
    }

    const moneyPerPoint = Number(settings.money_per_point || 0);
    const points = calculatePoints({
      orderTotal: Number(order.total || 0),
      moneyPerPoint,
    });

    if (points <= 0) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: "points_zero",
      });
    }

    const { data: existingMovements, error: existingMovementError } =
      await supabase
        .from("loyalty_movements")
        .select("id, points")
        .eq("company_id", companyId)
        .eq("order_id", order.id)
        .eq("type", "add")
        .limit(1);

    if (existingMovementError) {
      return errorResponse(existingMovementError.message, 400);
    }

    const existingMovement = (existingMovements?.[0] ||
      null) as LoyaltyMovementRow | null;

    if (existingMovement) {
      return NextResponse.json({
        success: true,
        alreadyAwarded: true,
        points: existingMovement.points,
      });
    }

    const { data: customerData, error: customerError } = await supabase
      .from("customers")
      .select("id, name, whatsapp, active")
      .eq("company_id", companyId)
      .eq("whatsapp", normalizedPhone)
      .limit(1);

    if (customerError) {
      return errorResponse(customerError.message, 400);
    }

    let customer = (customerData?.[0] || null) as CustomerRow | null;
    const customerName = order.customer_name?.trim() || "Cliente";

    if (!customer) {
      const { data: createdCustomer, error: createCustomerError } =
        await supabase
          .from("customers")
          .insert({
            company_id: companyId,
            name: customerName,
            whatsapp: normalizedPhone,
            email: null,
            active: true,
          })
          .select("id, name, whatsapp, active")
          .single();

      if (createCustomerError) {
        return errorResponse(createCustomerError.message, 400);
      }

      customer = createdCustomer as CustomerRow;
    } else if (!customer.active) {
      const { error: updateCustomerError } = await supabase
        .from("customers")
        .update({
          active: true,
          name: customer.name?.trim() ? customer.name : customerName,
        })
        .eq("id", customer.id)
        .eq("company_id", companyId);

      if (updateCustomerError) {
        return errorResponse(updateCustomerError.message, 400);
      }
    }

    const { data: createdMovement, error: movementError } = await supabase
      .from("loyalty_movements")
      .insert({
        company_id: companyId,
        customer_id: customer.id,
        order_id: order.id,
        type: "add",
        points,
        description: `Pontos do pedido #${order.order_number || "-"}`,
        metadata: {
          source: "order",
          order_id: order.id,
          order_number: order.order_number,
          order_total: Number(order.total || 0),
          money_per_point: moneyPerPoint,
          customer_phone: normalizedPhone,
        },
      })
      .select("id, points")
      .single();

    if (movementError) {
      if (movementError.code === "23505") {
        return NextResponse.json({
          success: true,
          alreadyAwarded: true,
          points,
        });
      }

      return errorResponse(movementError.message, 400);
    }

    const movement = createdMovement as LoyaltyMovementRow;

    return NextResponse.json({
      success: true,
      awarded: true,
      points: movement.points,
      customer_id: customer.id,
      movement_id: movement.id,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: getErrorMessage(error),
      },
      {
        status: 500,
      },
    );
  }
}
