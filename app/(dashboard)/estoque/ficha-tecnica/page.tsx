"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChefHat,
  CircleDollarSign,
  ClipboardList,
  Package,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/layout/page-header";
import { ContentCard } from "@/components/layout/content-card";
import { EmptyState } from "@/components/layout/empty-state";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Product = {
  id: string;
  company_id: string;
  name: string;
  price: number;
  active: boolean | null;
  created_at: string;
};

type StockItem = {
  id: string;
  company_id: string;
  name: string;
  unit: string;
  current_quantity: number;
  minimum_quantity: number;
  cost_price: number | null;
  active: boolean;
  created_at: string;
};

type ProductStockRecipe = {
  id: string;
  company_id: string;
  product_id: string;
  stock_item_id: string;
  quantity: number;
  active: boolean;
  created_at: string;
  stock_items:
    | {
        id: string;
        name: string;
        unit: string;
        cost_price: number | null;
        current_quantity: number;
      }
    | {
        id: string;
        name: string;
        unit: string;
        cost_price: number | null;
        current_quantity: number;
      }[]
    | null;
};

function getRecipeStockItem(recipe: ProductStockRecipe) {
  if (!recipe.stock_items) return null;

  if (Array.isArray(recipe.stock_items)) {
    return recipe.stock_items[0] || null;
  }

  return recipe.stock_items;
}

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatNumber(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
}

function getRecipeItemCost(recipe: ProductStockRecipe) {
  const stockItem = getRecipeStockItem(recipe);

  if (!stockItem) return 0;

  return Number(recipe.quantity || 0) * Number(stockItem.cost_price || 0);
}

export default function FichaTecnicaPage() {
  const supabase = useMemo(() => createClient(), []);

  const [companyId, setCompanyId] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [recipes, setRecipes] = useState<ProductStockRecipe[]>([]);

  const [selectedProductId, setSelectedProductId] = useState("");
  const [searchProduct, setSearchProduct] = useState("");

  const [recipeModalOpen, setRecipeModalOpen] = useState(false);
  const [selectedStockItemId, setSelectedStockItemId] = useState("");
  const [recipeQuantity, setRecipeQuantity] = useState("");

  const [recipeToDelete, setRecipeToDelete] =
    useState<ProductStockRecipe | null>(null);

  const [loading, setLoading] = useState(true);

  const getProducts = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("products")
        .select("id, company_id, name, price, active, created_at")
        .eq("company_id", currentCompanyId)
        .eq("active", true)
        .order("name", { ascending: true });

      if (error) {
        toast.error(error.message);
        return;
      }

      setProducts((data || []) as Product[]);
    },
    [supabase]
  );

  const getStockItems = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("stock_items")
        .select(
          "id, company_id, name, unit, current_quantity, minimum_quantity, cost_price, active, created_at"
        )
        .eq("company_id", currentCompanyId)
        .eq("active", true)
        .order("name", { ascending: true });

      if (error) {
        toast.error(error.message);
        return;
      }

      setStockItems((data || []) as StockItem[]);
    },
    [supabase]
  );

  const getRecipes = useCallback(
    async (currentCompanyId: string, productId: string) => {
      const { data, error } = await supabase
        .from("product_stock_recipes")
        .select(
          `
          id,
          company_id,
          product_id,
          stock_item_id,
          quantity,
          active,
          created_at,
          stock_items:stock_item_id (
            id,
            name,
            unit,
            cost_price,
            current_quantity
          )
        `
        )
        .eq("company_id", currentCompanyId)
        .eq("product_id", productId)
        .eq("active", true)
        .order("created_at", { ascending: true });

      if (error) {
        toast.error(error.message);
        return;
      }

      setRecipes((data || []) as unknown as ProductStockRecipe[]);
    },
    [supabase]
  );

  const getCompanyData = useCallback(async () => {
    setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      return;
    }

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (profileError) {
      toast.error(profileError.message);
      setLoading(false);
      return;
    }

    const currentCompanyId = profileData?.[0]?.company_id;

    if (!currentCompanyId) {
      toast.error("Empresa não encontrada.");
      setLoading(false);
      return;
    }

    setCompanyId(currentCompanyId);

    await Promise.all([
      getProducts(currentCompanyId),
      getStockItems(currentCompanyId),
    ]);

    setLoading(false);
  }, [getProducts, getStockItems, supabase]);

  function handleSelectProduct(productId: string) {
    setSelectedProductId(productId);

    if (companyId && productId) {
      void getRecipes(companyId, productId);
    } else {
      setRecipes([]);
    }
  }

  function openRecipeModal() {
    if (!selectedProductId) {
      toast.warning("Selecione um produto primeiro.");
      return;
    }

    if (stockItems.length === 0) {
      toast.warning("Cadastre pelo menos um insumo no estoque.");
      return;
    }

    setSelectedStockItemId("");
    setRecipeQuantity("");
    setRecipeModalOpen(true);
  }

  async function handleCreateRecipeItem() {
    if (!companyId || !selectedProductId) {
      toast.error("Produto ou empresa não encontrado.");
      return;
    }

    if (!selectedStockItemId) {
      toast.warning("Selecione um insumo.");
      return;
    }

    const quantity = Number(recipeQuantity.replace(",", "."));

    if (Number.isNaN(quantity) || quantity <= 0) {
      toast.warning("Informe uma quantidade válida.");
      return;
    }

    const alreadyExists = recipes.some((recipe) => {
      return recipe.stock_item_id === selectedStockItemId && recipe.active;
    });

    if (alreadyExists) {
      toast.warning("Este insumo já está vinculado à ficha técnica.");
      return;
    }

    const { error } = await supabase.from("product_stock_recipes").insert({
      company_id: companyId,
      product_id: selectedProductId,
      stock_item_id: selectedStockItemId,
      quantity,
      active: true,
    });

    if (error) {
      toast.error(error.message);
      return;
    }

    setRecipeModalOpen(false);
    setSelectedStockItemId("");
    setRecipeQuantity("");

    toast.success("Insumo adicionado à ficha técnica!");

    await getRecipes(companyId, selectedProductId);
  }

  async function handleDeleteRecipeItem() {
    if (!companyId || !selectedProductId || !recipeToDelete) return;

    const { error } = await supabase
      .from("product_stock_recipes")
      .update({ active: false })
      .eq("id", recipeToDelete.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    setRecipeToDelete(null);

    toast.success("Insumo removido da ficha técnica!");

    await getRecipes(companyId, selectedProductId);
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void getCompanyData();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [getCompanyData]);

  useEffect(() => {
    if (selectedProductId || products.length === 0) return;

    const timeoutId = window.setTimeout(() => {
      const firstProductId = products[0]?.id;

      if (!firstProductId) return;

      setSelectedProductId(firstProductId);

      if (companyId) {
        void getRecipes(companyId, firstProductId);
      }
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [products, selectedProductId, companyId, getRecipes]);

  const selectedProduct = useMemo(() => {
    return products.find((product) => product.id === selectedProductId) || null;
  }, [products, selectedProductId]);

  const filteredProducts = useMemo(() => {
    const normalizedSearch = searchProduct.trim().toLowerCase();

    if (!normalizedSearch) return products;

    return products.filter((product) => {
      return product.name.toLowerCase().includes(normalizedSearch);
    });
  }, [products, searchProduct]);

  const availableStockItems = useMemo(() => {
    const recipeStockItemIds = recipes.map((recipe) => recipe.stock_item_id);

    return stockItems.filter((item) => {
      return !recipeStockItemIds.includes(item.id);
    });
  }, [stockItems, recipes]);

  const recipeCost = useMemo(() => {
    return recipes.reduce((acc, recipe) => {
      return acc + getRecipeItemCost(recipe);
    }, 0);
  }, [recipes]);

  const productPrice = Number(selectedProduct?.price || 0);

  const estimatedProfit = productPrice - recipeCost;

  const estimatedMargin =
    productPrice > 0 ? (estimatedProfit / productPrice) * 100 : 0;

  const stats = [
    {
      title: "Produtos",
      value: String(products.length),
      icon: ChefHat,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      title: "Insumos",
      value: String(stockItems.length),
      icon: Package,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-500/10",
    },
    {
      title: "Custo estimado",
      value: formatMoney(recipeCost),
      icon: CircleDollarSign,
      color: "text-red-600 dark:text-red-400",
      bg: "bg-red-50 dark:bg-red-500/10",
    },
    {
      title: "Margem estimada",
      value: `${formatNumber(estimatedMargin)}%`,
      icon: ClipboardList,
      color:
        estimatedProfit >= 0
          ? "text-green-600 dark:text-green-400"
          : "text-red-600 dark:text-red-400",
      bg:
        estimatedProfit >= 0
          ? "bg-green-50 dark:bg-green-500/10"
          : "bg-red-50 dark:bg-red-500/10",
    },
  ];

  return (
    <div>
      <PageHeader
        title="Ficha técnica"
        description="Vincule produtos do cardápio aos insumos do estoque para calcular custo de produção e preparar a baixa automática."
      />

      <div className="mb-6">
        <Link
          href="/estoque"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para estoque
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                    {stat.title}
                  </p>

                  <h2 className="mt-3 text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50 sm:text-3xl">
                    {loading ? "..." : stat.value}
                  </h2>
                </div>

                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.bg}`}
                >
                  <Icon className={`h-5 w-5 ${stat.color}`} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[380px_1fr]">
        <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <ContentCard
            title="Produtos do cardápio"
            description="Selecione um produto para configurar sua ficha técnica."
          >
            {products.length > 0 && (
              <div className="mb-4 flex items-center gap-3 rounded-xl border border-neutral-300 bg-white px-3 py-2 dark:border-neutral-700 dark:bg-neutral-950">
                <Search className="h-4 w-4 text-neutral-400" />

                <input
                  type="text"
                  placeholder="Buscar produto..."
                  value={searchProduct}
                  onChange={(e) => setSearchProduct(e.target.value)}
                  className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>
            )}

            {products.length === 0 ? (
              <EmptyState
                icon={ChefHat}
                title="Nenhum produto encontrado"
                description="Cadastre produtos no cardápio antes de criar fichas técnicas."
              />
            ) : filteredProducts.length === 0 ? (
              <EmptyState
                icon={Search}
                title="Nenhum produto encontrado"
                description="Tente buscar por outro nome."
              />
            ) : (
              <div className="space-y-2">
                {filteredProducts.map((product) => {
                  const isSelected = product.id === selectedProductId;

                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => handleSelectProduct(product.id)}
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        isSelected
                          ? "border-orange-300 bg-orange-50 dark:border-orange-500/30 dark:bg-orange-500/10"
                          : "border-neutral-200 bg-neutral-50 hover:border-orange-200 hover:bg-orange-50 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-orange-500/20 dark:hover:bg-orange-500/10"
                      }`}
                    >
                      <p
                        className={`font-semibold ${
                          isSelected
                            ? "text-orange-700 dark:text-orange-400"
                            : "text-neutral-950 dark:text-neutral-50"
                        }`}
                      >
                        {product.name}
                      </p>

                      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                        Preço: {formatMoney(product.price)}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </ContentCard>

          <ContentCard
            title="Resumo do produto"
            description="Custo estimado calculado com base nos insumos vinculados."
          >
            {!selectedProduct ? (
              <EmptyState
                icon={ClipboardList}
                title="Nenhum produto selecionado"
                description="Selecione um produto para visualizar o resumo."
              />
            ) : (
              <div className="space-y-3">
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    Produto
                  </p>

                  <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
                    {selectedProduct.name}
                  </p>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    Preço de venda
                  </p>

                  <p className="mt-1 text-lg font-bold text-orange-600 dark:text-orange-400">
                    {formatMoney(productPrice)}
                  </p>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    Custo estimado
                  </p>

                  <p className="mt-1 text-lg font-bold text-red-600 dark:text-red-400">
                    {formatMoney(recipeCost)}
                  </p>
                </div>

                <div
                  className={`rounded-2xl border p-4 ${
                    estimatedProfit >= 0
                      ? "border-green-200 bg-green-50 dark:border-green-500/20 dark:bg-green-500/10"
                      : "border-red-200 bg-red-50 dark:border-red-500/20 dark:bg-red-500/10"
                  }`}
                >
                  <p
                    className={`text-sm ${
                      estimatedProfit >= 0
                        ? "text-green-700 dark:text-green-400"
                        : "text-red-700 dark:text-red-400"
                    }`}
                  >
                    Lucro estimado
                  </p>

                  <p
                    className={`mt-1 text-lg font-bold ${
                      estimatedProfit >= 0
                        ? "text-green-700 dark:text-green-400"
                        : "text-red-700 dark:text-red-400"
                    }`}
                  >
                    {formatMoney(estimatedProfit)}
                  </p>

                  <p
                    className={`mt-1 text-xs ${
                      estimatedProfit >= 0
                        ? "text-green-700/80 dark:text-green-300"
                        : "text-red-700/80 dark:text-red-300"
                    }`}
                  >
                    Margem estimada: {formatNumber(estimatedMargin)}%
                  </p>
                </div>
              </div>
            )}
          </ContentCard>
        </div>

        <div className="space-y-6">
          <ContentCard
            title="Insumos da ficha técnica"
            description="Defina quais insumos são consumidos quando este produto é vendido."
          >
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
                  {selectedProduct
                    ? selectedProduct.name
                    : "Nenhum produto selecionado"}
                </p>

                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  {recipes.length} insumo(s) vinculado(s)
                </p>
              </div>

              <button
                type="button"
                onClick={openRecipeModal}
                disabled={!selectedProduct}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                Adicionar insumo
              </button>
            </div>

            {!selectedProduct ? (
              <EmptyState
                icon={ChefHat}
                title="Selecione um produto"
                description="Escolha um produto do cardápio para configurar a ficha técnica."
              />
            ) : recipes.length === 0 ? (
              <EmptyState
                icon={Package}
                title="Ficha técnica vazia"
                description="Adicione os insumos usados na produção deste produto."
              />
            ) : (
              <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <div className="hidden grid-cols-[1.2fr_120px_120px_120px_70px] gap-4 border-b border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 md:grid">
                  <span>Insumo</span>
                  <span>Consumo</span>
                  <span>Custo unit.</span>
                  <span className="text-right">Custo</span>
                  <span className="text-right">Ações</span>
                </div>

                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {recipes.map((recipe) => {
                    const stockItem = getRecipeStockItem(recipe);
                    const itemCost = getRecipeItemCost(recipe);

                    return (
                      <div
                        key={recipe.id}
                        className="grid gap-4 p-4 md:grid-cols-[1.2fr_120px_120px_120px_70px] md:items-center"
                      >
                        <div>
                          <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                            {stockItem?.name || "Insumo não encontrado"}
                          </p>

                          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                            Estoque atual:{" "}
                            {formatNumber(stockItem?.current_quantity)}{" "}
                            {stockItem?.unit || ""}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                            Consumo
                          </p>

                          <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                            {formatNumber(recipe.quantity)}{" "}
                            {stockItem?.unit || ""}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                            Custo unitário
                          </p>

                          <p className="text-sm text-neutral-600 dark:text-neutral-300">
                            {formatMoney(stockItem?.cost_price)}
                          </p>
                        </div>

                        <div className="md:text-right">
                          <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                            Custo
                          </p>

                          <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                            {formatMoney(itemCost)}
                          </p>
                        </div>

                        <div className="md:text-right">
                          <button
                            type="button"
                            onClick={() => setRecipeToDelete(recipe)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                            title="Remover insumo"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </ContentCard>

          <ContentCard
            title="Como usar"
            description="A ficha técnica prepara o sistema para baixa automática de estoque."
          >
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  1. Escolha o produto
                </p>

                <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                  Selecione um produto do cardápio na lista lateral.
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  2. Vincule insumos
                </p>

                <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                  Informe quanto cada produto consome de cada insumo.
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  3. Baixa automática
                </p>

                <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                  Depois vamos usar essa ficha para baixar estoque ao vender.
                </p>
              </div>
            </div>
          </ContentCard>
        </div>
      </div>

      <Dialog open={recipeModalOpen} onOpenChange={setRecipeModalOpen}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Adicionar insumo</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Selecione o insumo e informe a quantidade consumida por venda do
              produto.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Produto
              </p>

              <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
                {selectedProduct?.name}
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Insumo
              </label>

              <select
                value={selectedStockItemId}
                onChange={(e) => setSelectedStockItemId(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
              >
                <option value="">Selecione um insumo</option>

                {availableStockItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} — {item.unit} — {formatMoney(item.cost_price)}
                  </option>
                ))}
              </select>

              {availableStockItems.length === 0 && (
                <p className="mt-2 text-xs text-orange-600 dark:text-orange-400">
                  Todos os insumos disponíveis já estão vinculados a este
                  produto.
                </p>
              )}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Quantidade consumida
              </label>

              <input
                type="text"
                placeholder="Ex: 1, 0,250, 30..."
                value={recipeQuantity}
                onChange={(e) => setRecipeQuantity(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />

              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                Use a mesma unidade do insumo. Ex: se o insumo está em kg,
                informe 0,250 para 250g.
              </p>
            </div>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setRecipeModalOpen(false)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleCreateRecipeItem}
              disabled={availableStockItems.length === 0}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Adicionar insumo
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!recipeToDelete}
        onOpenChange={(open) => {
          if (!open) setRecipeToDelete(null);
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Remover insumo da ficha</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Tem certeza que deseja remover este insumo da ficha técnica do
              produto?
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              Insumo
            </p>

            <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
              {recipeToDelete
                ? getRecipeStockItem(recipeToDelete)?.name ||
                  "Insumo não encontrado"
                : "Insumo"}
            </p>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setRecipeToDelete(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            <button
              type="button"
              onClick={handleDeleteRecipeItem}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Remover insumo
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}