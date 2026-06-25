import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type CartPayloadOption = {
  optionGroupId?: string | null;
  groupId?: string | null;
  optionItemId?: string | null;
  itemId?: string | null;
  quantity?: number | null;
};

type CartPayloadItem = {
  productId: string;
  quantity: number;
  notes?: string | null;
  options?: CartPayloadOption[];
  selectedOptions?: CartPayloadOption[];
};

type OrderType = "pickup" | "delivery";
type RequestedPaymentMethod = "pix" | "credit_card" | "debit_card" | "money";

type ProductRow = {
  id: string;
  company_id: string;
  name: string;
  price: number;
  active: boolean;
  send_to_kitchen: boolean | null;
};

type ProductOptionGroupRow = {
  id: string;
  company_id: string;
  product_id: string;
  name: string;
  description: string | null;
  min_select: number;
  max_select: number;
  required: boolean;
  active: boolean;
  sort_order: number;
};

type ProductOptionItemRow = {
  id: string;
  company_id: string;
  group_id: string;
  name: string;
  description: string | null;
  price_delta: number;
  active: boolean;
  sort_order: number;
};

type NormalizedOption = {
  optionGroupId: string;
  optionItemId: string;
  groupName: string;
  optionName: string;
  priceDelta: number;
  quantity: number;
};

type NormalizedOrderItem = {
  itemIndex: number;
  product: ProductRow;
  quantity: number;
  baseUnitPrice: number;
  optionsUnitTotal: number;
  finalUnitPrice: number;
  total: number;
  notes: string | null;
  options: NormalizedOption[];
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

type OrderItemRow = {
  id: string;
  product_id: string | null;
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

function normalizeRequestedPaymentMethod(value: unknown) {
  const method = String(value || "");

  if (
    method === "pix" ||
    method === "credit_card" ||
    method === "debit_card" ||
    method === "money"
  ) {
    return method as RequestedPaymentMethod;
  }

  return null;
}

function parseCashChangeFor(value: unknown) {
  if (value === null || value === undefined) return null;

  const cleanedValue = String(value).replace(/[^\d.,]/g, "").trim();

  if (!cleanedValue) return null;

  const normalizedValue = cleanedValue.includes(",")
    ? cleanedValue.replace(/\./g, "").replace(",", ".")
    : cleanedValue;

  const parsedValue = Number(normalizedValue);

  if (Number.isNaN(parsedValue) || parsedValue < 0) {
    return null;
  }

  return parsedValue;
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
      "id, company_id, name, min_distance_km, max_distance_km, delivery_fee, minimum_order, estimated_time, active",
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

function getPayloadOptions(item: CartPayloadItem) {
  return item.options || item.selectedOptions || [];
}

function getPayloadOptionGroupId(option: CartPayloadOption) {
  return String(option.optionGroupId || option.groupId || "");
}

function getPayloadOptionItemId(option: CartPayloadOption) {
  return String(option.optionItemId || option.itemId || "");
}

function buildOptionsNotes(options: NormalizedOption[]) {
  if (options.length === 0) return null;

  const groupedOptions = options.reduce<Record<string, string[]>>(
    (acc, option) => {
      if (!acc[option.groupName]) {
        acc[option.groupName] = [];
      }

      acc[option.groupName].push(
        `${option.optionName}${
          option.priceDelta > 0 ? ` + ${formatMoney(option.priceDelta)}` : ""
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

function mergeItemNotes(notes: string | null, options: NormalizedOption[]) {
  const optionsNotes = buildOptionsNotes(options);

  if (notes && optionsNotes) {
    return `${notes}\n${optionsNotes}`;
  }

  if (optionsNotes) {
    return optionsNotes;
  }

  return notes;
}


function shouldSendProductToKitchen(product: ProductRow) {
  return product.send_to_kitchen !== false;
}


async function loadProducts(params: {
  supabase: SupabaseClient;
  companyId: string;
  productIds: string[];
}) {
  const uniqueProductIds = Array.from(new Set(params.productIds));

  const { data, error } = await params.supabase
    .from("products")
    .select("id, company_id, name, price, active, send_to_kitchen")
    .eq("company_id", params.companyId)
    .in("id", uniqueProductIds)
    .eq("active", true);

  if (error) {
    throw new Error(error.message);
  }

  const products = (data || []) as unknown as ProductRow[];

  if (products.length !== uniqueProductIds.length) {
    throw new Error("Algum produto do carrinho não está mais disponível.");
  }

  return products;
}

async function loadOptionGroupsAndItems(params: {
  supabase: SupabaseClient;
  companyId: string;
  productIds: string[];
}) {
  const uniqueProductIds = Array.from(new Set(params.productIds));

  const { data: groupsData, error: groupsError } = await params.supabase
    .from("product_option_groups")
    .select(
      "id, company_id, product_id, name, description, min_select, max_select, required, active, sort_order",
    )
    .eq("company_id", params.companyId)
    .in("product_id", uniqueProductIds)
    .eq("active", true)
    .order("sort_order", { ascending: true });

  if (groupsError) {
    throw new Error(groupsError.message);
  }

  const groups = (groupsData || []) as unknown as ProductOptionGroupRow[];
  const groupIds = groups.map((group) => group.id);

  if (groupIds.length === 0) {
    return {
      groups,
      items: [] as ProductOptionItemRow[],
    };
  }

  const { data: itemsData, error: itemsError } = await params.supabase
    .from("product_option_items")
    .select(
      "id, company_id, group_id, name, description, price_delta, active, sort_order",
    )
    .eq("company_id", params.companyId)
    .in("group_id", groupIds)
    .eq("active", true)
    .order("sort_order", { ascending: true });

  if (itemsError) {
    throw new Error(itemsError.message);
  }

  return {
    groups,
    items: (itemsData || []) as unknown as ProductOptionItemRow[],
  };
}

function validateAndNormalizeItemOptions(params: {
  payloadItem: CartPayloadItem;
  product: ProductRow;
  groups: ProductOptionGroupRow[];
  optionItems: ProductOptionItemRow[];
}) {
  const productGroups = params.groups.filter((group) => {
    return group.product_id === params.product.id;
  });

  const productGroupIds = new Set(productGroups.map((group) => group.id));

  const productOptionItems = params.optionItems.filter((optionItem) => {
    return productGroupIds.has(optionItem.group_id);
  });

  const groupMap = new Map(productGroups.map((group) => [group.id, group]));
  const optionItemMap = new Map(
    productOptionItems.map((optionItem) => [optionItem.id, optionItem]),
  );

  const payloadOptions = getPayloadOptions(params.payloadItem);

  const selectedOptions: NormalizedOption[] = [];

  for (const payloadOption of payloadOptions) {
    const optionGroupId = getPayloadOptionGroupId(payloadOption);
    const optionItemId = getPayloadOptionItemId(payloadOption);

    if (!optionGroupId || !optionItemId) {
      continue;
    }

    const group = groupMap.get(optionGroupId);
    const optionItem = optionItemMap.get(optionItemId);

    if (!group || !optionItem) {
      throw new Error(
        `Acréscimo inválido para o produto ${params.product.name}.`,
      );
    }

    if (optionItem.group_id !== group.id) {
      throw new Error(`Acréscimo inválido para o grupo ${group.name}.`);
    }

    const quantity = Math.max(Number(payloadOption.quantity || 1), 1);

    selectedOptions.push({
      optionGroupId: group.id,
      optionItemId: optionItem.id,
      groupName: group.name,
      optionName: optionItem.name,
      priceDelta: Number(optionItem.price_delta || 0),
      quantity,
    });
  }

  for (const group of productGroups) {
    const selectedCount = selectedOptions
      .filter((option) => option.optionGroupId === group.id)
      .reduce((acc, option) => acc + Number(option.quantity || 1), 0);

    const minSelect = Number(group.min_select || 0);
    const maxSelect = Number(group.max_select || 0);
    const requiredMinimum = group.required ? Math.max(minSelect, 1) : minSelect;

    if (requiredMinimum > 0 && selectedCount < requiredMinimum) {
      throw new Error(
        `Selecione pelo menos ${requiredMinimum} opção(ões) em "${group.name}" para ${params.product.name}.`,
      );
    }

    if (maxSelect > 0 && selectedCount > maxSelect) {
      throw new Error(
        `Selecione no máximo ${maxSelect} opção(ões) em "${group.name}" para ${params.product.name}.`,
      );
    }
  }

  return selectedOptions;
}

export async function POST(request: Request) {
  try {
    const supabase = getSupabaseAdmin();

    const body = await request.json();

    const companyId = String(body.companyId || "");
    const customerName = String(body.customerName || "").trim();
    const customerPhone = normalizePhone(String(body.customerPhone || ""));
    const orderNotes = String(body.orderNotes || "").trim();
    const whatsappOptIn = body.whatsappOptIn === true;
    const whatsappOptInText = "Quero receber atualizações deste pedido pelo WhatsApp.";

    const orderType = String(body.orderType || "pickup") as OrderType;
    const requestedPaymentMethod =
      orderType === "delivery"
        ? normalizeRequestedPaymentMethod(body.requestedPaymentMethod)
        : null;
    const cashChangeFor =
      requestedPaymentMethod === "money"
        ? parseCashChangeFor(body.cashChangeFor)
        : null;

    const deliveryZipCode = normalizeZipCode(
      String(body.deliveryZipCode || ""),
    );
    const deliveryAddress = String(body.deliveryAddress || "").trim();
    const deliveryNumber = String(body.deliveryNumber || "").trim();
    const deliveryNeighborhood = String(
      body.deliveryNeighborhood || "",
    ).trim();
    const deliveryComplement = String(body.deliveryComplement || "").trim();
    const deliveryReference = String(body.deliveryReference || "").trim();
    const deliveryDistanceKm = parseDistanceKm(body.deliveryDistanceKm);

    const items = (body.items || []) as CartPayloadItem[];

    if (!companyId) {
      return NextResponse.json(
        { error: "Empresa não encontrada." },
        { status: 400 },
      );
    }

    if (!customerName) {
      return NextResponse.json(
        { error: "Informe seu nome." },
        { status: 400 },
      );
    }

    if (!customerPhone || customerPhone.length < 10) {
      return NextResponse.json(
        { error: "Informe um telefone válido com DDD." },
        { status: 400 },
      );
    }

    if (!items.length) {
      return NextResponse.json(
        { error: "Adicione pelo menos um produto ao carrinho." },
        { status: 400 },
      );
    }

    if (orderType !== "pickup" && orderType !== "delivery") {
      return NextResponse.json(
        { error: "Tipo de pedido inválido." },
        { status: 400 },
      );
    }

    if (orderType === "delivery") {
      if (!deliveryAddress || !deliveryNumber || !deliveryNeighborhood) {
        return NextResponse.json(
          { error: "Informe endereço, número e bairro para entrega." },
          { status: 400 },
        );
      }

      if (deliveryDistanceKm === null) {
        return NextResponse.json(
          { error: "Informe uma distância de entrega válida." },
          { status: 400 },
        );
      }

      if (!requestedPaymentMethod) {
        return NextResponse.json(
          { error: "Selecione a forma de pagamento da entrega." },
          { status: 400 },
        );
      }

      if (requestedPaymentMethod === "money" && cashChangeFor === null) {
        return NextResponse.json(
          { error: "Informe para quanto será o troco." },
          { status: 400 },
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
        { status: 404 },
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
        { status: 403 },
      );
    }

    const productIds = items.map((item) => item.productId);

    const products = await loadProducts({
      supabase,
      companyId,
      productIds,
    });

    const { groups, items: optionItems } = await loadOptionGroupsAndItems({
      supabase,
      companyId,
      productIds,
    });

    const normalizedItems: NormalizedOrderItem[] = items.map(
      (item, itemIndex) => {
        const product = products.find((currentProduct) => {
          return currentProduct.id === item.productId;
        });

        if (!product) {
          throw new Error("Produto não encontrado.");
        }

        const quantity = Math.max(Number(item.quantity || 1), 1);
        const baseUnitPrice = Number(product.price || 0);

        const selectedOptions = validateAndNormalizeItemOptions({
          payloadItem: item,
          product,
          groups,
          optionItems,
        });

        const optionsUnitTotal = selectedOptions.reduce((acc, option) => {
          return (
            acc + Number(option.priceDelta || 0) * Number(option.quantity || 1)
          );
        }, 0);

        const finalUnitPrice = baseUnitPrice + optionsUnitTotal;
        const total = finalUnitPrice * quantity;

        return {
          itemIndex,
          product,
          quantity,
          baseUnitPrice,
          optionsUnitTotal,
          finalUnitPrice,
          total,
          notes: item.notes?.trim() || null,
          options: selectedOptions,
        };
      },
    );

    const subtotal = normalizedItems.reduce((acc, item) => {
      return acc + item.total;
    }, 0);

    const hasKitchenItems = normalizedItems.some((item) => {
      return shouldSendProductToKitchen(item.product);
    });

    let deliveryFee = 0;
    let deliveryRadiusRuleId: string | null = null;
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
          { status: 400 },
        );
      }

      const minimumOrder = Number(matchedRule.minimum_order || 0);

      if (subtotal < minimumOrder) {
        return NextResponse.json(
          {
            error: `Pedido mínimo para esta região é ${formatMoney(
              minimumOrder,
            )}.`,
          },
          { status: 400 },
        );
      }

      deliveryFee = Number(matchedRule.delivery_fee || 0);
      deliveryRadiusRuleId = matchedRule.id;
      deliveryEstimatedTime = matchedRule.estimated_time;
    }

    const discount = 0;
    const total = subtotal + deliveryFee - discount;

    if (
      orderType === "delivery" &&
      requestedPaymentMethod === "money" &&
      cashChangeFor !== null &&
      cashChangeFor < total
    ) {
      return NextResponse.json(
        { error: "O valor para troco não pode ser menor que o total." },
        { status: 400 },
      );
    }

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
        { status: 400 },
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
          { status: 400 },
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
          { status: 400 },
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
        /*
          Pedido criado pelo cardápio começa aguardando confirmação.
          Ele só entra no KDS depois de aceito no painel, e apenas se houver
          pelo menos um item com send_to_kitchen=true.
        */
        kitchen_status: null,
        payment_status: "pending",
        requested_payment_method:
          orderType === "delivery" ? requestedPaymentMethod : null,
        cash_change_for:
          orderType === "delivery" && requestedPaymentMethod === "money"
            ? cashChangeFor
            : null,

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

        /*
          Não salvamos o ID da delivery_radius_rules em orders.delivery_rule_id.
          Esse campo possui uma foreign key legada/incompatível no banco.
          A taxa, distância e tempo continuam salvos normalmente no pedido.
        */
        delivery_rule_id: null,

        table_id: null,
        table_name: null,
        customer_name: customerName,
        customer_phone: customerPhone,
        subtotal,
        delivery_fee: deliveryFee,
        discount,
        total,
        notes: orderNotes || null,
        whatsapp_opt_in: whatsappOptIn,
        whatsapp_opt_in_at: whatsappOptIn ? new Date().toISOString() : null,
        whatsapp_opt_in_source: whatsappOptIn ? "public_menu_checkout" : null,
        whatsapp_opt_in_text: whatsappOptIn ? whatsappOptInText : null,
        updated_at: new Date().toISOString(),
      })
      .select("id, order_number")
      .single();

    if (orderError) {
      return NextResponse.json({ error: orderError.message }, { status: 400 });
    }

    const order = orderData as unknown as OrderRow;

    const orderItemsPayload = normalizedItems.map((item) => {
      const notesWithOptions = mergeItemNotes(item.notes, item.options);
      const sendToKitchen = shouldSendProductToKitchen(item.product);

      return {
        order_id: order.id,
        company_id: companyId,
        product_id: item.product.id,
        product_name: item.product.name,
        quantity: item.quantity,
        price: item.finalUnitPrice,
        unit_price: item.finalUnitPrice,
        total: item.total,
        notes: notesWithOptions,
        send_to_kitchen: sendToKitchen,
        kitchen_status: sendToKitchen ? "pending" : "delivered",
        canceled: false,
      };
    });

    const { data: orderItemsData, error: orderItemsError } = await supabase
      .from("order_items")
      .insert(orderItemsPayload)
      .select("id, product_id");

    if (orderItemsError) {
      return NextResponse.json(
        { error: orderItemsError.message },
        { status: 400 },
      );
    }

    const createdOrderItems = (orderItemsData || []) as unknown as OrderItemRow[];

    if (createdOrderItems.length !== normalizedItems.length) {
      return NextResponse.json(
        { error: "Não foi possível criar todos os itens do pedido." },
        { status: 400 },
      );
    }

    const orderItemOptionsPayload = normalizedItems.flatMap((item, index) => {
      const createdOrderItem = createdOrderItems[index];

      if (!createdOrderItem) return [];

      return item.options.map((option) => ({
        company_id: companyId,
        order_id: order.id,
        order_item_id: createdOrderItem.id,
        option_group_id: option.optionGroupId,
        option_item_id: option.optionItemId,
        group_name: option.groupName,
        option_name: option.optionName,
        price_delta: option.priceDelta,
        quantity: item.quantity,
      }));
    });

    if (orderItemOptionsPayload.length > 0) {
      const { error: orderItemOptionsError } = await supabase
        .from("order_item_options")
        .insert(orderItemOptionsPayload);

      if (orderItemOptionsError) {
        return NextResponse.json(
          { error: orderItemOptionsError.message },
          { status: 400 },
        );
      }
    }

    const { error: notificationError } = await supabase.rpc(
      "create_order_notification",
      {
        p_company_id: companyId,
        p_order_id: order.id,
        p_order_number: order.order_number,
        p_customer_name: customerName,
      },
    );

    if (notificationError) {
      console.error("Erro ao criar notificação do pedido:", notificationError);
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
      delivery_rule_id: null,
      delivery_radius_rule_id:
        orderType === "delivery" ? deliveryRadiusRuleId : null,
      subtotal,
      total,
      has_kitchen_items: hasKitchenItems,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao criar pedido.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}