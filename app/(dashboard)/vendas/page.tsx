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
  image_url: string | null;
  price: number;
  active: boolean;
  send_to_kitchen: boolean | null;
  categories:
    | {
        name: string;
      }
    | {
        name: string;
      }[]
    | null;
};

type ProductOptionItem = {
  id: string;
  group_id: string;
  name: string;
  description: string | null;
  price_delta: number | null;
  active: boolean;
  sort_order: number | null;
};

type ProductOptionGroup = {
  id: string;
  product_id: string;
  name: string;
  description: string | null;
  min_select: number | null;
  max_select: number | null;
  required: boolean | null;
  active: boolean;
  sort_order: number | null;
  product_option_items: ProductOptionItem[] | null;
};

type SelectedOption = {
  groupId: string;
  groupName: string;
  optionItemId: string;
  optionName: string;
  priceDelta: number;
  quantity: number;
};

type CartItem = {
  cart_id: string;
  product_id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  base_price: number;
  price: number;
  quantity: number;
  notes: string;
  send_to_kitchen: boolean;
  selected_options: SelectedOption[];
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

function getProductImageUrl(product: Pick<Product, "image_url">) {
  const imageUrl = product.image_url?.trim();

  return imageUrl && imageUrl.length > 0 ? imageUrl : null;
}

function getProductKitchenLabel(product: Pick<Product, "send_to_kitchen">) {
  return product.send_to_kitchen === false ? "Sem KDS" : "Cozinha";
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

function getOptionsTotal(options: SelectedOption[]) {
  return options.reduce((acc, option) => {
    return acc + Number(option.priceDelta || 0) * Number(option.quantity || 1);
  }, 0);
}

function getSelectionKey(productId: string, options: SelectedOption[]) {
  const optionKey = [...options]
    .sort((a, b) => a.optionItemId.localeCompare(b.optionItemId))
    .map((option) => `${option.optionItemId}:${option.quantity}`)
    .join("|");

  return `${productId}__${optionKey || "sem-opcoes"}`;
}

function getProductOptionGroups(
  optionGroups: ProductOptionGroup[],
  productId: string,
) {
  return optionGroups
    .filter((group) => group.product_id === productId && group.active !== false)
    .map((group) => ({
      ...group,
      product_option_items: (group.product_option_items || [])
        .filter((item) => item.active !== false)
        .sort(
          (a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0),
        ),
    }))
    .filter((group) => (group.product_option_items || []).length > 0)
    .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
}

function renderCartItemOptions(options: SelectedOption[]) {
  if (options.length === 0) return [];

  return options.map((option) => {
    const quantity = Number(option.quantity || 1);
    const quantityText = quantity > 1 ? `${quantity}x ` : "";
    const priceText =
      option.priceDelta > 0 ? ` + ${formatMoney(option.priceDelta)}` : "";

    return `${option.groupName}: ${quantityText}${option.optionName}${priceText}`;
  });
}

export default function VendasPage() {
  const supabase = useMemo(() => createClient(), []);

  const [companyId, setCompanyId] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [optionGroups, setOptionGroups] = useState<ProductOptionGroup[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [selectedOptions, setSelectedOptions] = useState<SelectedOption[]>([]);
  const [selectedNotes, setSelectedNotes] = useState("");
  const [configureProductModalOpen, setConfigureProductModalOpen] = useState(false);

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
          image_url,
          price,
          active,
          send_to_kitchen,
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

  const getOptionGroups = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("product_option_groups")
        .select(
          `
          id,
          product_id,
          name,
          description,
          min_select,
          max_select,
          required,
          active,
          sort_order,
          product_option_items (
            id,
            group_id,
            name,
            description,
            price_delta,
            active,
            sort_order
          )
        `
        )
        .eq("company_id", currentCompanyId)
        .eq("active", true)
        .order("sort_order", { ascending: true });

      if (error) {
        toast.error(error.message);
        return [];
      }

      return (data || []) as unknown as ProductOptionGroup[];
    },
    [supabase],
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

    const [productsData, optionGroupsData] = await Promise.all([
      getProducts(currentCompanyId),
      getOptionGroups(currentCompanyId),
    ]);

    setCompanyId(currentCompanyId);
    setProducts(productsData);
    setOptionGroups(optionGroupsData);
  }, [getOptionGroups, getProducts, supabase]);

  function getSelectedProductGroups() {
    if (!selectedProduct) return [];

    return getProductOptionGroups(optionGroups, selectedProduct.id);
  }

  function clearSelectedProduct() {
    setSelectedProduct(null);
    setSelectedQuantity(1);
    setSelectedOptions([]);
    setSelectedNotes("");
    setConfigureProductModalOpen(false);
  }

  function openConfigureProductModal(product: Product) {
    setSelectedProduct(product);
    setSelectedQuantity(1);
    setSelectedOptions([]);
    setSelectedNotes("");
    setConfigureProductModalOpen(true);
  }

  function isOptionSelected(optionItemId: string) {
    return selectedOptions.some((option) => option.optionItemId === optionItemId);
  }

  function toggleSelectedOption(
    group: ProductOptionGroup,
    optionItem: ProductOptionItem,
  ) {
    const groupOptions = selectedOptions.filter(
      (option) => option.groupId === group.id,
    );

    const alreadySelected = groupOptions.some(
      (option) => option.optionItemId === optionItem.id,
    );

    if (alreadySelected) {
      setSelectedOptions((currentOptions) =>
        currentOptions.filter((option) => option.optionItemId !== optionItem.id),
      );
      return;
    }

    const maxSelect = Number(group.max_select || 1);

    if (maxSelect <= 1) {
      setSelectedOptions((currentOptions) => [
        ...currentOptions.filter((option) => option.groupId !== group.id),
        {
          groupId: group.id,
          groupName: group.name,
          optionItemId: optionItem.id,
          optionName: optionItem.name,
          priceDelta: Number(optionItem.price_delta || 0),
          quantity: 1,
        },
      ]);
      return;
    }

    if (groupOptions.length >= maxSelect) {
      toast.warning(`Você pode selecionar até ${maxSelect} opção(ões) em ${group.name}.`);
      return;
    }

    setSelectedOptions((currentOptions) => [
      ...currentOptions,
      {
        groupId: group.id,
        groupName: group.name,
        optionItemId: optionItem.id,
        optionName: optionItem.name,
        priceDelta: Number(optionItem.price_delta || 0),
        quantity: 1,
      },
    ]);
  }

  function validateSelectedOptions() {
    if (!selectedProduct) return false;

    const groups = getSelectedProductGroups();

    for (const group of groups) {
      const selectedCount = selectedOptions.filter(
        (option) => option.groupId === group.id,
      ).length;

      const minSelect = Number(group.min_select || 0);
      const requiredMinimum = group.required ? Math.max(minSelect, 1) : minSelect;

      if (requiredMinimum > 0 && selectedCount < requiredMinimum) {
        toast.warning(
          `Selecione pelo menos ${requiredMinimum} opção(ões) em ${group.name}.`,
        );
        return false;
      }
    }

    return true;
  }

  function handleProductClick(product: Product) {
    const groups = getProductOptionGroups(optionGroups, product.id);

    if (groups.length > 0) {
      openConfigureProductModal(product);
      return;
    }

    handleAddConfiguredProduct(product, [], 1, "");
  }

  function handleAddConfiguredProduct(
    product: Product,
    options: SelectedOption[],
    quantity: number,
    notes: string,
  ) {
    const finalUnitPrice = Number(product.price) + getOptionsTotal(options);
    const cartId = getSelectionKey(product.id, options);

    setCart((currentCart) => {
      const existingItem = currentCart.find((item) => item.cart_id === cartId);

      if (existingItem) {
        return currentCart.map((item) =>
          item.cart_id === cartId
            ? {
                ...item,
                quantity: item.quantity + quantity,
                notes: notes || item.notes,
              }
            : item,
        );
      }

      return [
        ...currentCart,
        {
          cart_id: cartId,
          product_id: product.id,
          name: product.name,
          description: product.description,
          image_url: product.image_url,
          base_price: Number(product.price),
          price: finalUnitPrice,
          quantity,
          notes,
          send_to_kitchen: product.send_to_kitchen ?? true,
          selected_options: options,
        },
      ];
    });
  }

  function handleConfirmConfiguredProduct() {
    if (!selectedProduct) return;
    if (!validateSelectedOptions()) return;

    handleAddConfiguredProduct(
      selectedProduct,
      selectedOptions,
      selectedQuantity,
      selectedNotes,
    );

    clearSelectedProduct();
    toast.success("Produto adicionado ao carrinho.");
  }

  function handleUpdateQuantity(
    cartId: string,
    action: "increase" | "decrease"
  ) {
    setCart((currentCart) =>
      currentCart
        .map((item) => {
          if (item.cart_id !== cartId) return item;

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

  function handleRemoveFromCart(cartId: string) {
    setCart((currentCart) =>
      currentCart.filter((item) => item.cart_id !== cartId)
    );
  }

  function handleUpdateNotes(cartId: string, notes: string) {
    setCart((currentCart) =>
      currentCart.map((item) =>
        item.cart_id === cartId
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
    const hasKitchenItems = cart.some((item) => item.send_to_kitchen);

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
        kitchen_status: hasKitchenItems ? "pending" : "delivered",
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
      send_to_kitchen: item.send_to_kitchen,
      kitchen_status: item.send_to_kitchen ? "pending" : "delivered",
      canceled: false,
    }));

    const { data: createdItems, error: itemsError } = await supabase
      .from("order_items")
      .insert(orderItemsPayload)
      .select("id");

    if (itemsError) {
      toast.error(itemsError.message);
      setLoading(false);
      return;
    }

    const orderItemOptionsPayload = cart.flatMap((item, index) => {
      const createdItem = createdItems?.[index];

      if (!createdItem?.id || item.selected_options.length === 0) return [];

      return item.selected_options.map((option) => ({
        company_id: companyId,
        order_id: order.id,
        order_item_id: createdItem.id,
        option_group_id: option.groupId,
        option_item_id: option.optionItemId,
        group_name: option.groupName,
        option_name: option.optionName,
        price_delta: option.priceDelta,
        quantity: option.quantity,
      }));
    });

    if (orderItemOptionsPayload.length > 0) {
      const { error: optionsError } = await supabase
        .from("order_item_options")
        .insert(orderItemOptionsPayload);

      if (optionsError) {
        toast.error(optionsError.message);
        setLoading(false);
        return;
      }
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
      hasKitchenItems
        ? `Venda finalizada e enviada para a cozinha! Pedido #${orderNumber}`
        : `Venda finalizada sem envio ao KDS! Pedido #${orderNumber}`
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

  const selectedProductGroups = getSelectedProductGroups();
  const selectedProductOptionsTotal = getOptionsTotal(selectedOptions);
  const selectedProductUnitTotal = selectedProduct
    ? Number(selectedProduct.price || 0) + selectedProductOptionsTotal
    : 0;
  const selectedProductTotal = selectedProductUnitTotal * selectedQuantity;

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
              <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                {filteredProducts.map((product) => {
                  const imageUrl = getProductImageUrl(product);
                  const categoryName = getCategoryName(product);
                  const kitchenLabel = getProductKitchenLabel(product);

                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => handleProductClick(product)}
                      className="group overflow-hidden rounded-2xl border border-neutral-200 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-lg dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-orange-500/40"
                    >
                      <div className="relative aspect-[4/3] overflow-hidden bg-neutral-100 dark:bg-neutral-900">
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={product.name}
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-neutral-400 dark:text-neutral-600">
                            <ShoppingCart className="h-9 w-9" />
                          </div>
                        )}

                        <div className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-neutral-700 shadow-sm ring-1 ring-neutral-200 dark:bg-neutral-950/90 dark:text-neutral-300 dark:ring-neutral-800">
                          {categoryName}
                        </div>

                        <div className="absolute right-3 top-3 rounded-full bg-orange-500 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
                          {formatMoney(product.price)}
                        </div>
                      </div>

                      <div className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="line-clamp-1 font-semibold text-neutral-950 dark:text-neutral-50">
                              {product.name}
                            </h3>

                            <p className="mt-1 line-clamp-2 min-h-9 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                              {product.description || "Sem descrição"}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                              product.send_to_kitchen === false
                                ? "bg-neutral-100 text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400"
                                : "bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400"
                            }`}
                          >
                            {kitchenLabel}
                          </span>

                          <span className="inline-flex h-8 items-center justify-center rounded-xl bg-orange-500 px-3 text-xs font-semibold text-white transition group-hover:bg-orange-600">
                            Adicionar
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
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
                    <div key={item.cart_id} className="py-4 first:pt-0">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex min-w-0 gap-3">
                          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-neutral-100 dark:bg-neutral-900">
                            {item.image_url ? (
                              <img
                                src={item.image_url}
                                alt={item.name}
                                className="h-full w-full object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-neutral-400 dark:text-neutral-600">
                                <ShoppingCart className="h-5 w-5" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0">
                            <h3 className="line-clamp-1 font-semibold text-neutral-950 dark:text-neutral-50">
                              {item.name}
                            </h3>

                            <p className="text-sm text-neutral-500 dark:text-neutral-400">
                              {formatMoney(item.price)} unidade
                            </p>

                            <span
                              className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                item.send_to_kitchen
                                  ? "bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400"
                                  : "bg-neutral-100 text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400"
                              }`}
                            >
                              {item.send_to_kitchen ? "Vai para cozinha" : "Não vai ao KDS"}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveFromCart(item.cart_id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-3 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateQuantity(item.cart_id, "decrease")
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
                            handleUpdateQuantity(item.cart_id, "increase")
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
                          handleUpdateNotes(item.cart_id, e.target.value)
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


      <Dialog
        open={configureProductModalOpen}
        onOpenChange={(open) => {
          if (!open) {
            clearSelectedProduct();
            return;
          }

          setConfigureProductModalOpen(open);
        }}
      >
        <DialogContent className="max-h-[92vh] overflow-y-auto border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Configurar produto</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Marque observações rápidas, adicionais e ajuste quantidade antes de adicionar ao carrinho.
            </DialogDescription>
          </DialogHeader>

          {selectedProduct && (
            <div className="space-y-4">
              <div className="flex items-start gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-white dark:bg-neutral-950">
                  {selectedProduct.image_url ? (
                    <img
                      src={selectedProduct.image_url}
                      alt={selectedProduct.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-orange-400">
                      <ShoppingCart className="h-7 w-7" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                    {selectedProduct.name}
                  </p>

                  <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                    {formatMoney(selectedProductUnitTotal)} unidade · {getProductKitchenLabel(selectedProduct)}
                  </p>

                  {selectedProduct.description && (
                    <p className="mt-2 line-clamp-2 text-sm text-neutral-500 dark:text-neutral-400">
                      {selectedProduct.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedQuantity((currentValue) =>
                      Math.max(currentValue - 1, 1),
                    )
                  }
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-300 bg-white text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  <Minus className="h-4 w-4" />
                </button>

                <div className="flex h-10 min-w-14 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-bold text-neutral-950 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50">
                  {selectedQuantity}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setSelectedQuantity((currentValue) => currentValue + 1)
                  }
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-300 bg-white text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  <Plus className="h-4 w-4" />
                </button>

                <p className="ml-auto text-sm font-bold text-orange-600 dark:text-orange-400">
                  {formatMoney(selectedProductTotal)}
                </p>
              </div>

              {selectedProductGroups.length > 0 && (
                <div className="space-y-3">
                  {selectedProductGroups.map((group) => (
                    <div
                      key={group.id}
                      className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900"
                    >
                      <div className="mb-3">
                        <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                          {group.name}
                        </p>

                        {group.description && (
                          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                            {group.description}
                          </p>
                        )}
                      </div>

                      <div className="grid gap-2">
                        {(group.product_option_items || []).map((optionItem) => {
                          const selected = isOptionSelected(optionItem.id);
                          const priceDelta = Number(optionItem.price_delta || 0);

                          return (
                            <button
                              key={optionItem.id}
                              type="button"
                              onClick={() => toggleSelectedOption(group, optionItem)}
                              className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm transition ${
                                selected
                                  ? "border-orange-300 bg-orange-50 text-orange-700 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-300"
                                  : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-900"
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                <span
                                  className={`flex h-4 w-4 items-center justify-center rounded border ${
                                    selected
                                      ? "border-orange-500 bg-orange-500"
                                      : "border-neutral-300 dark:border-neutral-700"
                                  }`}
                                >
                                  {selected && (
                                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                                  )}
                                </span>

                                <span>{optionItem.name}</span>
                              </span>

                              {priceDelta > 0 && (
                                <span className="text-xs font-semibold">
                                  + {formatMoney(priceDelta)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <input
                type="text"
                placeholder="Observação manual. Ex: sem cebola"
                value={selectedNotes}
                onChange={(event) => setSelectedNotes(event.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
            </div>
          )}

          <DialogFooter>
            <button
              type="button"
              onClick={clearSelectedProduct}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleConfirmConfiguredProduct}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              Adicionar ao carrinho
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
                    key={item.cart_id}
                    className="flex items-start justify-between gap-4 p-4"
                  >
                    <div>
                      <p className="font-medium text-neutral-950 dark:text-neutral-50">
                        {item.name}
                      </p>

                      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                        {item.quantity}x {formatMoney(item.price)}
                      </p>

                      {renderCartItemOptions(item.selected_options).length > 0 && (
                        <div className="mt-2 space-y-1">
                          {renderCartItemOptions(item.selected_options).map(
                            (optionText) => (
                              <p
                                key={optionText}
                                className="text-xs text-neutral-500 dark:text-neutral-400"
                              >
                                {optionText}
                              </p>
                            ),
                          )}
                        </div>
                      )}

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
                      key={item.cart_id}
                      className="flex items-start justify-between gap-4 p-4"
                    >
                      <div>
                        <p className="font-medium text-neutral-950 dark:text-neutral-50">
                          {item.name}
                        </p>

                        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                          {item.quantity}x {formatMoney(item.price)}
                        </p>

                        {renderCartItemOptions(item.selected_options).length > 0 && (
                          <div className="mt-2 space-y-1">
                            {renderCartItemOptions(item.selected_options).map(
                              (optionText) => (
                                <p
                                  key={optionText}
                                  className="text-xs text-neutral-500 dark:text-neutral-400"
                                >
                                  {optionText}
                                </p>
                              ),
                            )}
                          </div>
                        )}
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