import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type CartPayloadItem = {
  productId: string;
  quantity: number;
  notes?: string | null;
};

type OrderType = "pickup" | "delivery";

type ProductRow = {
  id: string;
  company_id: string;
  name: string;
  price: number;
  active: boolean;
};

type DeliveryRadiusRuleRow = {
  id: string;
  company_id: string;
  name: string;
  min_distance_km: number;
  max_distance_km: number;
  delivery_fee: number;
  minimum_order: number;
  estimated_time: string | null;
  active: boolean;
};

type OrderRow = {
  id: string;
  order_number: number;
};

type CustomerRow = {
  id: string;
};

function normalizePhone(value: string) {
  return value.replace(/\D/g, "");
}

function normalizeZipCode(value: string) {
  return value.replace(/\D/g, "");
}

function parseDistanceKm(value: unknown) {
  if (value === null || value === undefined) return null;

  const normalizedValue = String(value).replace(",", ".").trim();
  const distance = Number(normalizedValue);

  if (Number.isNaN(distance) || distance < 0) {
    return null;
  }

  return distance;
}

function formatMoney(value: number) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function getSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Variáveis do Supabase Admin não configuradas.");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function getNextOrderNumber(supabase: SupabaseClient, companyId: string) {
  const { data, error } = await supabase
    .from("orders")
    .select("order_number")
    .eq("company_id", companyId)
    .order("order_number", { ascending: false })
    .limit(1);

  if (error) {
    throw new Error(error.message);
  }

  const rows = (data || []) as unknown as { order_number: number | null }[];
  const lastOrderNumber = Number(rows[0]?.order_number || 0);

  return lastOrderNumber + 1;
}

async function getDeliveryRuleByDistance(params: {
  supabase: SupabaseClient;
  companyId: string;
  distanceKm: number;
}) {
  const { data, error } = await params.supabase
    .from("delivery_radius_rules")
    .select(
      "id, company_id, name, min_distance_km, max_distance_km, delivery_fee, minimum_order, estimated_time, active"
    )
    .eq("company_id", params.companyId)
    .eq("active", true)
    .order("min_distance_km", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  const rules = (data || []) as unknown as DeliveryRadiusRuleRow[];

  if (rules.length === 0) {
    throw new Error("Nenhuma faixa de entrega cadastrada.");
  }

  const matchedRule = rules.find((rule) => {
    const minDistance = Number(rule.min_distance_km);
    const maxDistance = Number(rule.max_distance_km);

    return params.distanceKm >= minDistance && params.distanceKm <= maxDistance;
  });

  return matchedRule || null;
}

export async function POST(request: Request) {
  try {
    const supabase = getSupabaseAdmin();

    const body = await request.json();

    const companyId = String(body.companyId || "");
    const customerName = String(body.customerName || "").trim();
    const customerPhone = normalizePhone(String(body.customerPhone || ""));
    const orderNotes = String(body.orderNotes || "").trim();

    const orderType = String(body.orderType || "pickup") as OrderType;

    const deliveryZipCode = normalizeZipCode(
      String(body.deliveryZipCode || "")
    );
    const deliveryAddress = String(body.deliveryAddress || "").trim();
    const deliveryNumber = String(body.deliveryNumber || "").trim();
    const deliveryNeighborhood = String(
      body.deliveryNeighborhood || ""
    ).trim();
    const deliveryComplement = String(body.deliveryComplement || "").trim();
    const deliveryReference = String(body.deliveryReference || "").trim();
    const deliveryDistanceKm = parseDistanceKm(body.deliveryDistanceKm);

    const items = (body.items || []) as CartPayloadItem[];

    if (!companyId) {
      return NextResponse.json(
        { error: "Empresa não encontrada." },
        { status: 400 }
      );
    }

    if (!customerName) {
      return NextResponse.json(
        { error: "Informe seu nome." },
        { status: 400 }
      );
    }

    if (!customerPhone || customerPhone.length < 10) {
      return NextResponse.json(
        { error: "Informe um telefone válido com DDD." },
        { status: 400 }
      );
    }

    if (!items.length) {
      return NextResponse.json(
        { error: "Adicione pelo menos um produto ao carrinho." },
        { status: 400 }
      );
    }

    if (orderType !== "pickup" && orderType !== "delivery") {
      return NextResponse.json(
        { error: "Tipo de pedido inválido." },
        { status: 400 }
      );
    }

    if (orderType === "delivery") {
      if (!deliveryAddress || !deliveryNumber || !deliveryNeighborhood) {
        return NextResponse.json(
          { error: "Informe endereço, número e bairro para entrega." },
          { status: 400 }
        );
      }

      if (deliveryDistanceKm === null) {
        return NextResponse.json(
          { error: "Informe uma distância de entrega válida." },
          { status: 400 }
        );
      }
    }

    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select("id, name, plan_type")
      .eq("id", companyId)
      .single();

    if (companyError || !company) {
      return NextResponse.json(
        { error: "Empresa não encontrada." },
        { status: 404 }
      );
    }

    const currentCompany = company as unknown as {
      id: string;
      name: string;
      plan_type: string | null;
    };

    if (currentCompany.plan_type !== "pro") {
      return NextResponse.json(
        {
          error:
            "Pedidos automáticos pelo cardápio digital estão disponíveis apenas no plano Pro.",
        },
        { status: 403 }
      );
    }

    const productIds = items.map((item) => item.productId);

    const { data: productsData, error: productsError } = await supabase
      .from("products")
      .select("id, company_id, name, price, active")
      .eq("company_id", companyId)
      .in("id", productIds)
      .eq("active", true);

    if (productsError) {
      return NextResponse.json(
        { error: productsError.message },
        { status: 400 }
      );
    }

    const products = (productsData || []) as unknown as ProductRow[];

    if (products.length !== productIds.length) {
      return NextResponse.json(
        { error: "Algum produto do carrinho não está mais disponível." },
        { status: 400 }
      );
    }

    const normalizedItems = items.map((item) => {
      const product = products.find((currentProduct) => {
        return currentProduct.id === item.productId;
      });

      if (!product) {
        throw new Error("Produto não encontrado.");
      }

      const quantity = Math.max(Number(item.quantity || 1), 1);
      const unitPrice = Number(product.price || 0);

      return {
        product,
        quantity,
        unitPrice,
        total: unitPrice * quantity,
        notes: item.notes?.trim() || null,
      };
    });

    const subtotal = normalizedItems.reduce((acc, item) => {
      return acc + item.total;
    }, 0);

    let deliveryFee = 0;
    let deliveryRuleId: string | null = null;
    let deliveryEstimatedTime: string | null = null;

    if (orderType === "delivery") {
      const matchedRule = await getDeliveryRuleByDistance({
        supabase,
        companyId,
        distanceKm: Number(deliveryDistanceKm),
      });

      if (!matchedRule) {
        return NextResponse.json(
          {
            error: "Endereço fora da área de entrega.",
          },
          { status: 400 }
        );
      }

      const minimumOrder = Number(matchedRule.minimum_order || 0);

      if (subtotal < minimumOrder) {
        return NextResponse.json(
          {
            error: `Pedido mínimo para esta região é ${formatMoney(
              minimumOrder
            )}.`,
          },
          { status: 400 }
        );
      }

      deliveryFee = Number(matchedRule.delivery_fee || 0);
      deliveryRuleId = matchedRule.id;
      deliveryEstimatedTime = matchedRule.estimated_time;
    }

    const discount = 0;
    const total = subtotal + deliveryFee - discount;
    const orderNumber = await getNextOrderNumber(supabase, companyId);

    const { data: existingCustomerData, error: customerSearchError } =
      await supabase
        .from("customers")
        .select("id")
        .eq("company_id", companyId)
        .eq("phone", customerPhone)
        .limit(1);

    if (customerSearchError) {
      return NextResponse.json(
        { error: customerSearchError.message },
        { status: 400 }
      );
    }

    const existingCustomers = (existingCustomerData ||
      []) as unknown as CustomerRow[];

    let customerId = existingCustomers[0]?.id || null;

    if (customerId) {
      const { error: customerUpdateError } = await supabase
        .from("customers")
        .update({
          name: customerName,
          phone: customerPhone,
          whatsapp: customerPhone,
        })
        .eq("id", customerId)
        .eq("company_id", companyId);

      if (customerUpdateError) {
        return NextResponse.json(
          { error: customerUpdateError.message },
          { status: 400 }
        );
      }
    } else {
      const { data: newCustomerData, error: customerCreateError } =
        await supabase
          .from("customers")
          .insert({
            company_id: companyId,
            name: customerName,
            phone: customerPhone,
            whatsapp: customerPhone,
          })
          .select("id")
          .single();

      if (customerCreateError) {
        return NextResponse.json(
          { error: customerCreateError.message },
          { status: 400 }
        );
      }

      const newCustomer = newCustomerData as unknown as CustomerRow;
      customerId = newCustomer.id;
    }

    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .insert({
        company_id: companyId,
        customer_id: customerId,
        order_number: orderNumber,
        origin: "qr_code",
        status: "pending",
        kitchen_status: null,
        payment_status: "pending",

        order_type: orderType,
        delivery_zip_code:
          orderType === "delivery" ? deliveryZipCode || null : null,
        delivery_address:
          orderType === "delivery" ? deliveryAddress || null : null,
        delivery_number:
          orderType === "delivery" ? deliveryNumber || null : null,
        delivery_neighborhood:
          orderType === "delivery" ? deliveryNeighborhood || null : null,
        delivery_complement:
          orderType === "delivery" ? deliveryComplement || null : null,
        delivery_reference:
          orderType === "delivery" ? deliveryReference || null : null,
        delivery_distance_km:
          orderType === "delivery" ? deliveryDistanceKm : null,
        delivery_estimated_time:
          orderType === "delivery" ? deliveryEstimatedTime : null,
        delivery_rule_id: orderType === "delivery" ? deliveryRuleId : null,

        table_id: null,
        table_name: null,
        customer_name: customerName,
        customer_phone: customerPhone,
        subtotal,
        delivery_fee: deliveryFee,
        discount,
        total,
        notes: orderNotes || null,
        updated_at: new Date().toISOString(),
      })
      .select("id, order_number")
      .single();

    if (orderError) {
      return NextResponse.json({ error: orderError.message }, { status: 400 });
    }

    const order = orderData as unknown as OrderRow;

    const orderItemsPayload = normalizedItems.map((item) => ({
      order_id: order.id,
      company_id: companyId,
      product_id: item.product.id,
      product_name: item.product.name,
      quantity: item.quantity,
      price: item.unitPrice,
      unit_price: item.unitPrice,
      total: item.total,
      notes: item.notes,
      send_to_kitchen: false,
      kitchen_status: "pending",
      canceled: false,
    }));

    const { error: orderItemsError } = await supabase
      .from("order_items")
      .insert(orderItemsPayload);

    if (orderItemsError) {
      return NextResponse.json(
        { error: orderItemsError.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      order_id: order.id,
      order_number: order.order_number,
      customer_id: customerId,
      delivery_fee: deliveryFee,
      delivery_distance_km:
        orderType === "delivery" ? deliveryDistanceKm : null,
      delivery_estimated_time:
        orderType === "delivery" ? deliveryEstimatedTime : null,
      delivery_rule_id: orderType === "delivery" ? deliveryRuleId : null,
      total,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao criar pedido.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}