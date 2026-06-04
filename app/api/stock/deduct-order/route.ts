import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type OrderRow = {
  id: string;
  company_id: string;
  order_number: number | null;
  stock_deducted_at: string | null;
};

type OrderItemRow = {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string | null;
  quantity: number;
  canceled: boolean | null;
};

type ProductStockRecipeRow = {
  id: string;
  company_id: string;
  product_id: string;
  stock_item_id: string;
  quantity: number;
  active: boolean;
};

type StockItemRow = {
  id: string;
  company_id: string;
  name: string;
  unit: string;
  current_quantity: number;
  active: boolean;
};

type DeductionItem = {
  stockItemId: string;
  stockItemName: string;
  unit: string;
  quantityToDeduct: number;
  currentQuantity: number;
};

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

function formatQuantity(value: number) {
  return Number(value || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
}

export async function POST(request: Request) {
  try {
    const supabase = getSupabaseAdmin();

    const body = await request.json();

    const orderId = String(body.orderId || "").trim();

    if (!orderId) {
      return NextResponse.json(
        { error: "Pedido não informado." },
        { status: 400 }
      );
    }

    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .select("id, company_id, order_number, stock_deducted_at")
      .eq("id", orderId)
      .single();

    if (orderError || !orderData) {
      return NextResponse.json(
        { error: "Pedido não encontrado." },
        { status: 404 }
      );
    }

    const order = orderData as OrderRow;

    if (order.stock_deducted_at) {
      return NextResponse.json({
        success: true,
        alreadyDeducted: true,
        message: "O estoque deste pedido já foi baixado anteriormente.",
      });
    }

    const { data: orderItemsData, error: orderItemsError } = await supabase
      .from("order_items")
      .select("id, order_id, product_id, product_name, quantity, canceled")
      .eq("order_id", order.id)
      .eq("canceled", false);

    if (orderItemsError) {
      return NextResponse.json(
        { error: orderItemsError.message },
        { status: 400 }
      );
    }

    const orderItems = (orderItemsData || []) as OrderItemRow[];

    if (orderItems.length === 0) {
      return NextResponse.json(
        { error: "Este pedido não possui itens ativos para baixar estoque." },
        { status: 400 }
      );
    }

    const productIds = Array.from(
      new Set(
        orderItems
          .map((item) => item.product_id)
          .filter((productId): productId is string => Boolean(productId))
      )
    );

    if (productIds.length === 0) {
      return NextResponse.json({
        success: true,
        skipped: true,
        message:
          "Nenhum item do pedido possui product_id vinculado. Estoque não foi baixado.",
      });
    }

    const { data: recipesData, error: recipesError } = await supabase
      .from("product_stock_recipes")
      .select("id, company_id, product_id, stock_item_id, quantity, active")
      .eq("company_id", order.company_id)
      .eq("active", true)
      .in("product_id", productIds);

    if (recipesError) {
      return NextResponse.json(
        { error: recipesError.message },
        { status: 400 }
      );
    }

    const recipes = (recipesData || []) as ProductStockRecipeRow[];

    if (recipes.length === 0) {
      return NextResponse.json({
        success: true,
        skipped: true,
        message:
          "Nenhum produto deste pedido possui ficha técnica cadastrada. Estoque não foi baixado.",
      });
    }

    const stockItemIds = Array.from(
      new Set(recipes.map((recipe) => recipe.stock_item_id))
    );

    const { data: stockItemsData, error: stockItemsError } = await supabase
      .from("stock_items")
      .select("id, company_id, name, unit, current_quantity, active")
      .eq("company_id", order.company_id)
      .eq("active", true)
      .in("id", stockItemIds);

    if (stockItemsError) {
      return NextResponse.json(
        { error: stockItemsError.message },
        { status: 400 }
      );
    }

    const stockItems = (stockItemsData || []) as StockItemRow[];

    const stockItemsMap = new Map<string, StockItemRow>();

    stockItems.forEach((item) => {
      stockItemsMap.set(item.id, item);
    });

    const deductionMap = new Map<string, DeductionItem>();

    orderItems.forEach((orderItem) => {
      if (!orderItem.product_id) return;

      const itemRecipes = recipes.filter((recipe) => {
        return recipe.product_id === orderItem.product_id;
      });

      itemRecipes.forEach((recipe) => {
        const stockItem = stockItemsMap.get(recipe.stock_item_id);

        if (!stockItem) return;

        const quantityToDeduct =
          Number(recipe.quantity || 0) * Number(orderItem.quantity || 0);

        if (quantityToDeduct <= 0) return;

        const current = deductionMap.get(recipe.stock_item_id);

        if (current) {
          deductionMap.set(recipe.stock_item_id, {
            ...current,
            quantityToDeduct: current.quantityToDeduct + quantityToDeduct,
          });

          return;
        }

        deductionMap.set(recipe.stock_item_id, {
          stockItemId: stockItem.id,
          stockItemName: stockItem.name,
          unit: stockItem.unit,
          quantityToDeduct,
          currentQuantity: Number(stockItem.current_quantity || 0),
        });
      });
    });

    const deductions = Array.from(deductionMap.values());

    if (deductions.length === 0) {
      return NextResponse.json({
        success: true,
        skipped: true,
        message:
          "Nenhum insumo válido foi encontrado para baixa deste pedido.",
      });
    }

    const insufficientItems = deductions.filter((deduction) => {
      return deduction.quantityToDeduct > deduction.currentQuantity;
    });

    if (insufficientItems.length > 0) {
      return NextResponse.json(
        {
          error: "Estoque insuficiente para baixar este pedido.",
          insufficientItems: insufficientItems.map((item) => ({
            name: item.stockItemName,
            currentQuantity: item.currentQuantity,
            quantityToDeduct: item.quantityToDeduct,
            unit: item.unit,
            message: `${item.stockItemName}: atual ${formatQuantity(
              item.currentQuantity
            )} ${item.unit}, necessário ${formatQuantity(
              item.quantityToDeduct
            )} ${item.unit}.`,
          })),
        },
        { status: 400 }
      );
    }

    for (const deduction of deductions) {
      const newQuantity =
        Number(deduction.currentQuantity || 0) -
        Number(deduction.quantityToDeduct || 0);

      const { error: updateStockError } = await supabase
        .from("stock_items")
        .update({
          current_quantity: newQuantity,
        })
        .eq("id", deduction.stockItemId)
        .eq("company_id", order.company_id);

      if (updateStockError) {
        return NextResponse.json(
          { error: updateStockError.message },
          { status: 400 }
        );
      }

      const { error: movementError } = await supabase
        .from("stock_movements")
        .insert({
          company_id: order.company_id,
          stock_item_id: deduction.stockItemId,
          type: "exit",
          quantity: deduction.quantityToDeduct,
          description: order.order_number
            ? `Baixa automática do pedido #${order.order_number}`
            : `Baixa automática do pedido ${order.id}`,
        });

      if (movementError) {
        return NextResponse.json(
          { error: movementError.message },
          { status: 400 }
        );
      }
    }

    const { error: orderUpdateError } = await supabase
      .from("orders")
      .update({
        stock_deducted_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (orderUpdateError) {
      return NextResponse.json(
        { error: orderUpdateError.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      alreadyDeducted: false,
      deductedItems: deductions.map((item) => ({
        stockItemId: item.stockItemId,
        name: item.stockItemName,
        quantity: item.quantityToDeduct,
        unit: item.unit,
      })),
      message: "Estoque baixado com sucesso.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao baixar estoque.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}