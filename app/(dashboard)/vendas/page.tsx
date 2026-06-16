"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  CircleDollarSign,
  ExternalLink,
  Filter,
  Minus,
  Plus,
  ReceiptText,
  Search,
  ShoppingCart,
  Tag,
  Trash2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { ContentCard } from "@/components/layout/content-card";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  active: boolean;
  categories:
    | {
        name: string;
      }
    | {
        name: string;
      }[]
    | null;
};

type CartItem = {
  product_id: string;
  name: string;
  description: string | null;
  price: number;
  quantity: number;
  notes: string;
};

type PaymentItem = {
  id: string;
  payment_method: string;
  amount: number;
};

type FinishedSale = {
  orderId: string;
  orderNumber: number;
  items: CartItem[];
  payments: PaymentItem[];
  subtotal: number;
  discount: number;
  total: number;
  totalPaid: number;
};

function getCategoryName(product: Product) {
  if (!product.categories) return "Sem categoria";

  if (Array.isArray(product.categories)) {
    return product.categories[0]?.name || "Sem categoria";
  }

  return product.categories.name || "Sem categoria";
}

function getPaymentMethodLabel(method: string) {
  const methods: Record<string, string> = {
    pix: "Pix",
    money: "Dinheiro",
    debit_card: "Cartão de débito",
    credit_card: "Cartão de crédito",
  };

  return methods[method] || method;
}

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function parseMoneyInput(value: string) {
  return Number(value.replace(",", ".") || 0);
}

export default function VendasPage() {
  const supabase = useMemo(() => createClient(), []);

  const [companyId, setCompanyId] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const [discount, setDiscount] = useState("");

  const [paymentMethod, setPaymentMethod] = useState("pix");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [payments, setPayments] = useState<PaymentItem[]>([]);

  const [loading, setLoading] = useState(false);
  const [confirmSaleModalOpen, setConfirmSaleModalOpen] = useState(false);

  const [saleSuccessModalOpen, setSaleSuccessModalOpen] = useState(false);
  const [finishedSale, setFinishedSale] = useState<FinishedSale | null>(null);

  const getProducts = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("products")
        .select(
          `
          id,
          name,
          description,
          price,
          active,
          categories (
            name
          )
        `
        )
        .eq("company_id", currentCompanyId)
        .eq("active", true)
        .order("name", { ascending: true });

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as Product[];
    },
    [supabase]
  );

  const getCompanyId = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    const { data, error } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (error) {
      toast.error(error.message);
      return;
    }

    const currentCompanyId = data?.[0]?.company_id;

    if (!currentCompanyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    const productsData = await getProducts(currentCompanyId);

    setCompanyId(currentCompanyId);
    setProducts(productsData);
  }, [getProducts, supabase]);

  function handleAddToCart(product: Product) {
    setCart((currentCart) => {
      const existingItem = currentCart.find(
        (item) => item.product_id === product.id
      );

      if (existingItem) {
        return currentCart.map((item) =>
          item.product_id === product.id
            ? {
                ...item,
                quantity: item.quantity + 1,
              }
            : item
        );
      }

      return [
        ...currentCart,
        {
          product_id: product.id,
          name: product.name,
          description: product.description,
          price: Number(product.price),
          quantity: 1,
          notes: "",
        },
      ];
    });
  }

  function handleUpdateQuantity(
    productId: string,
    action: "increase" | "decrease"
  ) {
    setCart((currentCart) =>
      currentCart
        .map((item) => {
          if (item.product_id !== productId) return item;

          const newQuantity =
            action === "increase" ? item.quantity + 1 : item.quantity - 1;

          return {
            ...item,
            quantity: newQuantity,
          };
        })
        .filter((item) => item.quantity > 0)
    );
  }

  function handleRemoveFromCart(productId: string) {
    setCart((currentCart) =>
      currentCart.filter((item) => item.product_id !== productId)
    );
  }

  function handleUpdateNotes(productId: string, notes: string) {
    setCart((currentCart) =>
      currentCart.map((item) =>
        item.product_id === productId
          ? {
              ...item,
              notes,
            }
          : item
      )
    );
  }

  function handleClearCart() {
    setCart([]);
    setPayments([]);
    setPaymentAmount("");
    setDiscount("");
  }

  const categories = Array.from(
    new Set(products.map((product) => getCategoryName(product)))
  ).sort((a, b) => a.localeCompare(b));

  const filteredProducts = products.filter((product) => {
    const normalizedSearch = search.trim().toLowerCase();
    const categoryName = getCategoryName(product);

    const matchesCategory =
      selectedCategory === "all" || categoryName === selectedCategory;

    const matchesSearch =
      !normalizedSearch ||
      product.name.toLowerCase().includes(normalizedSearch) ||
      product.description?.toLowerCase().includes(normalizedSearch) ||
      categoryName.toLowerCase().includes(normalizedSearch);

    return matchesCategory && matchesSearch;
  });

  const subtotal = cart.reduce((acc, item) => {
    return acc + Number(item.price) * Number(item.quantity);
  }, 0);

  const discountValue = parseMoneyInput(discount);

  const discountAmount =
    Number.isNaN(discountValue) || discountValue < 0 ? 0 : discountValue;

  const total = Math.max(subtotal - discountAmount, 0);

  const totalPaid = payments.reduce((acc, payment) => {
    return acc + Number(payment.amount);
  }, 0);

  const remainingAmount = Math.max(total - totalPaid, 0);

  const totalItems = cart.reduce((acc, item) => {
    return acc + item.quantity;
  }, 0);

  function handleFillRemainingAmount() {
    if (remainingAmount <= 0) return;

    setPaymentAmount(
      remainingAmount.toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  }

  function handleAddPayment() {
    if (cart.length === 0) {
      toast.warning("Adicione produtos ao carrinho antes de lançar pagamentos.");
      return;
    }

    if (total <= 0) {
      toast.warning("O total da venda precisa ser maior que zero.");
      return;
    }

    const amount = parseMoneyInput(paymentAmount);

    if (Number.isNaN(amount) || amount <= 0) {
      toast.warning("Informe um valor de pagamento válido.");
      return;
    }

    if (amount > remainingAmount) {
      toast.warning("O valor informado é maior que o restante da venda.");
      return;
    }

    const newPayment: PaymentItem = {
      id: crypto.randomUUID(),
      payment_method: paymentMethod,
      amount,
    };

    setPayments((currentPayments) => [...currentPayments, newPayment]);
    setPaymentAmount("");

    toast.success("Pagamento adicionado.");
  }

  function handleRemovePayment(paymentId: string) {
    setPayments((currentPayments) =>
      currentPayments.filter((payment) => payment.id !== paymentId)
    );
  }

  async function getOpenCashRegister(currentCompanyId: string) {
    const { data, error } = await supabase
      .from("cash_registers")
      .select("id")
      .eq("company_id", currentCompanyId)
      .eq("status", "open")
      .order("opened_at", { ascending: false })
      .limit(1);

    if (error) {
      toast.error(error.message);
      return null;
    }

    return data?.[0] || null;
  }

  function handleOpenConfirmSaleModal() {
    if (cart.length === 0) {
      toast.warning("Adicione pelo menos um produto ao carrinho.");
      return;
    }

    if (discountAmount > subtotal) {
      toast.warning("O desconto não pode ser maior que o subtotal.");
      return;
    }

    if (payments.length === 0) {
      toast.warning("Adicione pelo menos uma forma de pagamento.");
      return;
    }

    if (remainingAmount > 0) {
      toast.warning("Ainda existe valor restante para pagamento.");
      return;
    }

    setConfirmSaleModalOpen(true);
  }

  async function getNextOrderNumber(currentCompanyId: string) {
    const { data, error } = await supabase
      .from("orders")
      .select("order_number")
      .eq("company_id", currentCompanyId)
      .order("order_number", { ascending: false })
      .limit(1);

    if (error) {
      toast.error(error.message);
      return 1;
    }

    const lastOrderNumber = data?.[0]?.order_number || 0;

    return lastOrderNumber + 1;
  }

  async function deductOrderStock(orderId: string) {
    try {
      const response = await fetch("/api/stock/deduct-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        if (result?.insufficientItems?.length > 0) {
          const firstItem = result.insufficientItems[0];

          toast.warning(
            firstItem?.message ||
              "Venda finalizada, mas não foi possível baixar o estoque por falta de insumo."
          );

          return;
        }

        toast.warning(
          result?.error ||
            "Venda finalizada, mas não foi possível baixar o estoque automaticamente."
        );

        return;
      }

      if (result?.alreadyDeducted || result?.skipped) {
        return;
      }

      if (result?.success) {
        toast.success("Estoque baixado automaticamente.");
      }
    } catch {
      toast.warning(
        "Venda finalizada, mas ocorreu um erro ao baixar o estoque automaticamente."
      );
    }
  }

  async function handleFinishSale() {
    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    if (cart.length === 0) {
      toast.warning("Adicione pelo menos um produto ao carrinho.");
      return;
    }

    if (discountAmount > subtotal) {
      toast.warning("O desconto não pode ser maior que o subtotal.");
      return;
    }

    if (payments.length === 0) {
      toast.warning("Adicione pelo menos uma forma de pagamento.");
      return;
    }

    if (remainingAmount > 0) {
      toast.warning("Ainda existe valor restante para pagamento.");
      return;
    }

    const openCashRegister = await getOpenCashRegister(companyId);

    if (!openCashRegister) {
      toast.warning("Abra um caixa antes de finalizar a venda.");
      return;
    }

    setLoading(true);

    const orderNumber = await getNextOrderNumber(companyId);

    const saleSnapshot: FinishedSale = {
      orderId: "",
      orderNumber,
      items: [...cart],
      payments: [...payments],
      subtotal,
      discount: discountAmount,
      total,
      totalPaid,
    };

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        company_id: companyId,
        order_number: orderNumber,
        origin: "counter",
        status: "confirmed",
        kitchen_status: "pending",
        payment_status: "paid",
        order_type: "pickup",
        table_name: null,
        customer_name: null,
        customer_phone: null,
        subtotal,
        delivery_fee: 0,
        discount: discountAmount,
        total,
        notes: null,
        updated_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (orderError) {
      toast.error(orderError.message);
      setLoading(false);
      return;
    }

    const orderItemsPayload = cart.map((item) => ({
      order_id: order.id,
      company_id: companyId,
      product_id: item.product_id,
      price: item.price,
      product_name: item.name,
      quantity: item.quantity,
      unit_price: item.price,
      total: Number(item.price) * Number(item.quantity),
      notes: item.notes || null,
      send_to_kitchen: true,
      kitchen_status: "pending",
      canceled: false,
    }));

    const { error: itemsError } = await supabase
      .from("order_items")
      .insert(orderItemsPayload);

    if (itemsError) {
      toast.error(itemsError.message);
      setLoading(false);
      return;
    }

    const paymentsPayload = payments.map((payment) => ({
      company_id: companyId,
      order_id: order.id,
      payment_method: payment.payment_method,
      amount: payment.amount,
    }));

    const { error: paymentError } = await supabase
      .from("payments")
      .insert(paymentsPayload);

    if (paymentError) {
      toast.error(paymentError.message);
      setLoading(false);
      return;
    }

    const cashTransactionsPayload = payments.map((payment) => ({
      company_id: companyId,
      cash_register_id: openCashRegister.id,
      type: "sale",
      amount: payment.amount,
      payment_method: payment.payment_method,
      description: `Venda balcão / PDV - Pedido #${orderNumber}`,
    }));

    const { error: cashTransactionError } = await supabase
      .from("cash_transactions")
      .insert(cashTransactionsPayload);

    if (cashTransactionError) {
      toast.error(cashTransactionError.message);
      setLoading(false);
      return;
    }

    await deductOrderStock(order.id);

    setFinishedSale({
      ...saleSnapshot,
      orderId: order.id,
    });

    setCart([]);
    setPayments([]);
    setPaymentMethod("pix");
    setPaymentAmount("");
    setDiscount("");
    setConfirmSaleModalOpen(false);
    setSaleSuccessModalOpen(true);
    setLoading(false);

    toast.success(
      `Venda finalizada e enviada para a cozinha! Pedido #${orderNumber}`
    );
  }

  function handleStartNewSale() {
    setSaleSuccessModalOpen(false);
    setFinishedSale(null);
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void getCompanyId();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [getCompanyId]);

  return (
    <div>
      <PageHeader
        title="Vendas / PDV"
        description="Realize vendas rápidas no balcão, lance pagamentos, registre no caixa e envie para a cozinha."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
            Itens no carrinho
          </p>

          <h2 className="mt-3 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
            {totalItems}
          </h2>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
            Subtotal
          </p>

          <h2 className="mt-3 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
            {formatMoney(subtotal)}
          </h2>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
            Desconto
          </p>

          <h2 className="mt-3 text-2xl font-bold text-red-600 dark:text-red-400">
            {formatMoney(discountAmount)}
          </h2>
        </div>

        <div className="rounded-2xl border border-orange-200 bg-orange-50 p-5 dark:border-orange-500/20 dark:bg-orange-500/10">
          <p className="text-sm font-medium text-orange-700 dark:text-orange-400">
            Total
          </p>

          <h2 className="mt-3 text-2xl font-bold text-orange-700 dark:text-orange-400">
            {formatMoney(total)}
          </h2>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div className="space-y-6">
          <ContentCard
            title="Produtos"
            description="Busque, filtre por categoria e adicione produtos rapidamente ao carrinho."
          >
            <div className="mb-5 space-y-4">
              <div className="flex items-center gap-3 rounded-xl border border-neutral-300 bg-white px-3 py-2 dark:border-neutral-700 dark:bg-neutral-950">
                <Search className="h-4 w-4 text-neutral-400" />

                <input
                  type="text"
                  placeholder="Buscar por produto, descrição ou categoria..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className={`inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium transition ${
                    selectedCategory === "all"
                      ? "bg-orange-500 text-white"
                      : "border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-50"
                  }`}
                >
                  <Filter className="h-3.5 w-3.5" />
                  Todas
                </button>

                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={`inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium transition ${
                      selectedCategory === category
                        ? "bg-orange-500 text-white"
                        : "border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-50"
                    }`}
                  >
                    <Tag className="h-3.5 w-3.5" />
                    {category}
                  </button>
                ))}
              </div>

              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                {filteredProducts.length} de {products.length} produto(s)
              </p>
            </div>

            {filteredProducts.length === 0 ? (
              <EmptyState
                icon={ShoppingCart}
                title="Nenhum produto encontrado"
                description="Cadastre produtos no cardápio ou ajuste sua busca/filtro."
              />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {filteredProducts.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => handleAddToCart(product)}
                    className="group rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-left transition hover:-translate-y-0.5 hover:border-orange-300 hover:bg-orange-50 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-orange-500/40 dark:hover:bg-orange-500/10"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">
                          {product.name}
                        </h3>

                        <p className="mt-1 line-clamp-2 text-sm text-neutral-500 dark:text-neutral-400">
                          {product.description || "Sem descrição"}
                        </p>

                        <span className="mt-3 inline-flex rounded-full bg-white px-3 py-1 text-xs font-medium text-neutral-600 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-neutral-800">
                          {getCategoryName(product)}
                        </span>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="font-bold text-orange-600 dark:text-orange-400">
                          {formatMoney(product.price)}
                        </p>

                        <span className="mt-2 inline-flex h-8 items-center justify-center rounded-xl bg-orange-500 px-3 text-xs font-semibold text-white opacity-0 transition group-hover:opacity-100">
                          Adicionar
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </ContentCard>
        </div>

        <div className="xl:sticky xl:top-24 xl:self-start">
          <ContentCard
            title="Carrinho"
            description="Revise produtos, aplique desconto, informe pagamentos e finalize."
          >
            {cart.length === 0 ? (
              <EmptyState
                icon={ReceiptText}
                title="Carrinho vazio"
                description="Adicione produtos para iniciar uma venda balcão."
              />
            ) : (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    {totalItems} item(ns) na venda
                  </p>

                  <button
                    type="button"
                    onClick={handleClearCart}
                    className="text-sm font-medium text-red-600 transition hover:text-red-700 dark:text-red-400"
                  >
                    Limpar
                  </button>
                </div>

                <div className="max-h-[430px] divide-y divide-neutral-200 overflow-y-auto pr-1 dark:divide-neutral-800">
                  {cart.map((item) => (
                    <div key={item.product_id} className="py-4 first:pt-0">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">
                            {item.name}
                          </h3>

                          <p className="text-sm text-neutral-500 dark:text-neutral-400">
                            {formatMoney(item.price)} unidade
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveFromCart(item.product_id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-3 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateQuantity(item.product_id, "decrease")
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                        >
                          <Minus className="h-4 w-4" />
                        </button>

                        <span className="min-w-5 text-center text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          {item.quantity}
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateQuantity(item.product_id, "increase")
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                        >
                          <Plus className="h-4 w-4" />
                        </button>

                        <p className="ml-auto font-semibold text-orange-600 dark:text-orange-400">
                          {formatMoney(item.price * item.quantity)}
                        </p>
                      </div>

                      <input
                        type="text"
                        placeholder="Observação do item"
                        value={item.notes}
                        onChange={(e) =>
                          handleUpdateNotes(item.product_id, e.target.value)
                        }
                        className="mt-3 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid gap-3">
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                        Subtotal
                      </span>

                      <span className="font-bold text-neutral-950 dark:text-neutral-50">
                        {formatMoney(subtotal)}
                      </span>
                    </div>

                    <div className="mt-3">
                      <label className="mb-2 block text-xs font-medium text-neutral-500 dark:text-neutral-400">
                        Desconto
                      </label>

                      <input
                        type="text"
                        placeholder="Ex: 5,00"
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value)}
                        className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-4 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                      <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                        Total da venda
                      </span>

                      <span className="text-2xl font-bold text-orange-600 dark:text-orange-400">
                        {formatMoney(total)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        Pago
                      </p>

                      <p className="mt-1 font-semibold text-green-600 dark:text-green-400">
                        {formatMoney(totalPaid)}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        Restante
                      </p>

                      <p
                        className={`mt-1 font-semibold ${
                          remainingAmount > 0
                            ? "text-red-600 dark:text-red-400"
                            : "text-green-600 dark:text-green-400"
                        }`}
                      >
                        {formatMoney(remainingAmount)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                  <p className="mb-3 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    Adicionar pagamento
                  </p>

                  <div className="space-y-3">
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                    >
                      <option value="pix">Pix</option>
                      <option value="money">Dinheiro</option>
                      <option value="debit_card">Cartão de débito</option>
                      <option value="credit_card">Cartão de crédito</option>
                    </select>

                    <div className="grid grid-cols-[1fr_auto] gap-2">
                      <input
                        type="text"
                        placeholder="Valor pago"
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />

                      <button
                        type="button"
                        onClick={handleFillRemainingAmount}
                        className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                      >
                        Restante
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddPayment}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
                    >
                      <Plus className="h-4 w-4" />
                      Adicionar pagamento
                    </button>
                  </div>
                </div>

                {payments.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                      Pagamentos adicionados
                    </p>

                    <div className="space-y-2">
                      {payments.map((payment) => (
                        <div
                          key={payment.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-950"
                        >
                          <div>
                            <p className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
                              {getPaymentMethodLabel(payment.payment_method)}
                            </p>

                            <p className="text-xs text-neutral-500 dark:text-neutral-400">
                              {formatMoney(payment.amount)}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemovePayment(payment.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleOpenConfirmSaleModal}
                  disabled={
                    loading || remainingAmount > 0 || payments.length === 0
                  }
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CircleDollarSign className="h-4 w-4" />
                  Finalizar venda
                </button>
              </div>
            )}
          </ContentCard>
        </div>
      </div>

      <Dialog open={confirmSaleModalOpen} onOpenChange={setConfirmSaleModalOpen}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Confirmar venda</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Revise os itens, desconto, pagamentos e total antes de finalizar a
              venda.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="max-h-64 overflow-y-auto rounded-2xl border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900">
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {cart.map((item) => (
                  <div
                    key={item.product_id}
                    className="flex items-start justify-between gap-4 p-4"
                  >
                    <div>
                      <p className="font-medium text-neutral-950 dark:text-neutral-50">
                        {item.name}
                      </p>

                      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                        {item.quantity}x {formatMoney(item.price)}
                      </p>

                      {item.notes && (
                        <p className="mt-1 text-xs text-orange-600 dark:text-orange-400">
                          Obs: {item.notes}
                        </p>
                      )}
                    </div>

                    <p className="font-semibold text-orange-600 dark:text-orange-400">
                      {formatMoney(Number(item.price) * Number(item.quantity))}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  Subtotal
                </p>

                <p className="mt-1 text-lg font-bold text-neutral-950 dark:text-neutral-50">
                  {formatMoney(subtotal)}
                </p>
              </div>

              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-500/20 dark:bg-red-500/10">
                <p className="text-sm text-red-700 dark:text-red-400">
                  Desconto
                </p>

                <p className="mt-1 text-lg font-bold text-red-700 dark:text-red-400">
                  {formatMoney(discountAmount)}
                </p>
              </div>

              <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
                <p className="text-sm text-orange-700 dark:text-orange-400">
                  Total
                </p>

                <p className="mt-1 text-lg font-bold text-orange-700 dark:text-orange-400">
                  {formatMoney(total)}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="mb-3 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                Pagamentos
              </p>

              <div className="space-y-2">
                {payments.map((payment) => (
                  <div
                    key={payment.id}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-neutral-500 dark:text-neutral-400">
                      {getPaymentMethodLabel(payment.payment_method)}
                    </span>

                    <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                      {formatMoney(payment.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setConfirmSaleModalOpen(false)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            <button
              type="button"
              onClick={handleFinishSale}
              disabled={loading}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Finalizando..." : "Confirmar venda"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={saleSuccessModalOpen} onOpenChange={setSaleSuccessModalOpen}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
              Venda finalizada
            </DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              A venda foi registrada no caixa, enviada para a cozinha e
              vinculada ao pedido.
            </DialogDescription>
          </DialogHeader>

          {finishedSale && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-green-200 bg-green-50 p-4 dark:border-green-500/20 dark:bg-green-500/10">
                <p className="text-sm text-green-700 dark:text-green-400">
                  Pedido gerado
                </p>

                <p className="mt-1 text-2xl font-bold text-green-700 dark:text-green-400">
                  #{finishedSale.orderNumber}
                </p>
              </div>

              <div className="max-h-56 overflow-y-auto rounded-2xl border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900">
                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {finishedSale.items.map((item) => (
                    <div
                      key={item.product_id}
                      className="flex items-start justify-between gap-4 p-4"
                    >
                      <div>
                        <p className="font-medium text-neutral-950 dark:text-neutral-50">
                          {item.name}
                        </p>

                        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                          {item.quantity}x {formatMoney(item.price)}
                        </p>
                      </div>

                      <p className="font-semibold text-orange-600 dark:text-orange-400">
                        {formatMoney(item.price * item.quantity)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Subtotal
                  </p>

                  <p className="mt-1 font-bold text-neutral-950 dark:text-neutral-50">
                    {formatMoney(finishedSale.subtotal)}
                  </p>
                </div>

                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-500/20 dark:bg-red-500/10">
                  <p className="text-xs text-red-700 dark:text-red-400">
                    Desconto
                  </p>

                  <p className="mt-1 font-bold text-red-700 dark:text-red-400">
                    {formatMoney(finishedSale.discount)}
                  </p>
                </div>

                <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
                  <p className="text-xs text-orange-700 dark:text-orange-400">
                    Total
                  </p>

                  <p className="mt-1 font-bold text-orange-700 dark:text-orange-400">
                    {formatMoney(finishedSale.total)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                <p className="mb-3 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  Pagamentos
                </p>

                <div className="space-y-2">
                  {finishedSale.payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex items-center justify-between text-sm"
                    >
                      <span className="text-neutral-500 dark:text-neutral-400">
                        {getPaymentMethodLabel(payment.payment_method)}
                      </span>

                      <span className="font-semibold text-neutral-950 dark:text-neutral-50">
                        {formatMoney(payment.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <button
              type="button"
              onClick={handleStartNewSale}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Nova venda
            </button>

            {finishedSale && (
              <Link
                href={`/pedidos/${finishedSale.orderId}/recibo`}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                <ExternalLink className="h-4 w-4" />
                Abrir pedido/recibo
              </Link>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}