"use client";

import { toast } from "sonner";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  ExternalLink,
  Minus,
  Plus,
  ReceiptText,
  RefreshCw,
  Table2,
  Trash2,
} from "lucide-react";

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

import { Textarea } from "@/components/ui/textarea";

type Product = {
  id: string;
  name: string;
  price: number;
  send_to_kitchen: boolean | null;
};

type TableStatus = "available" | "occupied" | "payment";

type TableData = {
  id: string;
  company_id: string;
  number: string;
  status: TableStatus;
};

type OrderItem = {
  id: string;
  quantity: number;
  price: number;
  unit_price: number | null;
  total: number | null;
  notes: string | null;
  canceled: boolean;
  cancel_reason: string | null;
  canceled_at: string | null;
  product_name: string | null;
  kitchen_status: "pending" | "preparing" | "ready" | "delivered" | "canceled";
  send_to_kitchen: boolean;
  products:
    | {
        name: string;
        description: string | null;
      }
    | {
        name: string;
        description: string | null;
      }[]
    | null;
};

type PaymentItem = {
  id: string;
  payment_method: string;
  amount: number;
};

type FinishedOrder = {
  orderId: string;
  orderNumber: number | null;
  tableNumber: string;
  total: number;
  totalPaid: number;
  returnTo: string;
};

function getPaymentMethodLabel(method: string) {
  const methods: Record<string, string> = {
    pix: "Pix",
    money: "Dinheiro",
    debit_card: "Cartão de débito",
    credit_card: "Cartão de crédito",
  };

  return methods[method] || method;
}

function getProductName(item: OrderItem) {
  if (item.product_name) return item.product_name;

  if (!item.products) return "Produto não encontrado";

  if (Array.isArray(item.products)) {
    return item.products[0]?.name || "Produto não encontrado";
  }

  return item.products.name || "Produto não encontrado";
}

function getProductDescription(item: OrderItem) {
  if (!item.products) return "Sem descrição";

  if (Array.isArray(item.products)) {
    return item.products[0]?.description || "Sem descrição";
  }

  return item.products.description || "Sem descrição";
}

function getKitchenStatusLabel(status: OrderItem["kitchen_status"]) {
  if (status === "pending") return "Enviado para cozinha";
  if (status === "preparing") return "Em preparo";
  if (status === "ready") return "Pronto";
  if (status === "delivered") return "Entregue";
  if (status === "canceled") return "Cancelado";

  return "Cozinha";
}

function getKitchenStatusClass(status: OrderItem["kitchen_status"]) {
  if (status === "pending") {
    return "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400";
  }

  if (status === "preparing") {
    return "bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400";
  }

  if (status === "ready") {
    return "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "delivered") {
    return "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300";
  }

  return "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400";
}

function getTableStatusLabel(status: TableStatus | undefined) {
  if (status === "available") return "Livre";
  if (status === "occupied") return "Ocupada";
  if (status === "payment") return "Aguardando pagamento";

  return "Mesa";
}

function getTableStatusClass(status: TableStatus | undefined) {
  if (status === "available") {
    return "border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "occupied") {
    return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
  }

  if (status === "payment") {
    return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400";
  }

  return "border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300";
}

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export default function MesaDetalhesPage() {
  const supabase = useMemo(() => createClient(), []);
  const params = useParams<{ id: string }>();
  const tableId = params.id;

  const searchParams = useSearchParams();
  const returnTo = searchParams.get("from") === "garcom" ? "/garcom" : "/mesas";

  const [companyId, setCompanyId] = useState<string | null>(null);
  const [tableData, setTableData] = useState<TableData | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderNumber, setOrderNumber] = useState<number | null>(null);

  const [selectedProduct, setSelectedProduct] = useState("");
  const [itemNotes, setItemNotes] = useState("");

  const [paymentMethod, setPaymentMethod] = useState("pix");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [payments, setPayments] = useState<PaymentItem[]>([]);

  const [splitCount, setSplitCount] = useState(1);

  const [editingItem, setEditingItem] = useState<OrderItem | null>(null);
  const [editNotesValue, setEditNotesValue] = useState("");

  const [cancelingItem, setCancelingItem] = useState<OrderItem | null>(null);
  const [closeOrderModalOpen, setCloseOrderModalOpen] = useState(false);
  const [finishedOrder, setFinishedOrder] = useState<FinishedOrder | null>(null);
  const [successModalOpen, setSuccessModalOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [addingItem, setAddingItem] = useState(false);
  const [closingOrder, setClosingOrder] = useState(false);
  const [markingPayment, setMarkingPayment] = useState(false);

  const total = items.reduce((acc, item) => {
    if (item.canceled) return acc;

    const itemPrice = Number(item.unit_price ?? item.price ?? 0);

    return acc + itemPrice * Number(item.quantity);
  }, 0);

  const activeItems = items.filter((item) => !item.canceled);
  const canceledItems = items.filter((item) => item.canceled);

  const totalPaid = payments.reduce((acc, payment) => {
    return acc + Number(payment.amount);
  }, 0);

  const remainingAmount = Math.max(total - totalPaid, 0);
  const splitValue = total / Math.max(splitCount, 1);

  const getTableData = useCallback(async () => {
    const { data, error } = await supabase
      .from("tables")
      .select("id, company_id, number, status")
      .eq("id", tableId)
      .limit(1);

    if (error) {
      toast.error(error.message);
      return null;
    }

    const currentTable = data?.[0] as TableData | undefined;

    if (!currentTable) {
      toast.error("Mesa não encontrada.");
      return null;
    }

    setTableData(currentTable);
    setCompanyId(currentTable.company_id);

    return currentTable;
  }, [supabase, tableId]);

  const getNextOrderNumber = useCallback(
    async (currentCompanyId: string) => {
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
    },
    [supabase]
  );

  const getItems = useCallback(
    async (currentOrderId: string) => {
      const { data, error } = await supabase
        .from("order_items")
        .select(
          `
          id,
          quantity,
          price,
          unit_price,
          total,
          notes,
          canceled,
          cancel_reason,
          canceled_at,
          product_name,
          kitchen_status,
          send_to_kitchen,
          products:product_id (
            name,
            description
          )
        `
        )
        .eq("order_id", currentOrderId)
        .order("created_at", { ascending: true });

      if (error) {
        toast.error(error.message);
        return;
      }

      setItems((data || []) as unknown as OrderItem[]);
    },
    [supabase]
  );

  const initializeOrder = useCallback(
    async (currentTable?: TableData | null) => {
      const selectedTable = currentTable || (await getTableData());

      if (!selectedTable) return;

      const { data: orders, error } = await supabase
        .from("orders")
        .select("id, order_number")
        .eq("company_id", selectedTable.company_id)
        .eq("table_id", tableId)
        .eq("origin", "table")
        .in("status", ["confirmed", "in_progress", "ready"])
        .neq("payment_status", "paid")
        .order("created_at", { ascending: false })
        .limit(1);

      if (error) {
        toast.error(error.message);
        return;
      }

      const order = orders?.[0];

      if (!order) {
        setOrderId(null);
        setOrderNumber(null);
        setItems([]);
        setPayments([]);
        return;
      }

      setOrderId(order.id);
      setOrderNumber(order.order_number);

      await getItems(order.id);
    },
    [getItems, getTableData, supabase, tableId]
  );

  const getProducts = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("products")
        .select("id, name, price, send_to_kitchen")
        .eq("active", true)
        .eq("company_id", currentCompanyId)
        .order("name");

      if (error) {
        toast.error(error.message);
        return;
      }

      setProducts(data || []);
    },
    [supabase]
  );

  const loadInitialData = useCallback(async () => {
    setLoading(true);

    const currentTable = await getTableData();

    if (currentTable?.company_id) {
      await Promise.all([
        initializeOrder(currentTable),
        getProducts(currentTable.company_id),
      ]);
    }

    setLoading(false);
  }, [getProducts, getTableData, initializeOrder]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);

    const currentTable = await getTableData();

    if (currentTable?.company_id) {
      await Promise.all([
        initializeOrder(currentTable),
        getProducts(currentTable.company_id),
      ]);
    }

    setRefreshing(false);
    toast.success("Comanda atualizada.");
  }, [getProducts, getTableData, initializeOrder]);

  async function updateOrderTotal(currentOrderId: string) {
    const { data, error } = await supabase
      .from("order_items")
      .select("quantity, price, unit_price, canceled")
      .eq("order_id", currentOrderId);

    if (error) {
      toast.error(error.message);
      return;
    }

    const newTotal = (data || []).reduce((acc, item) => {
      if (item.canceled) return acc;

      const itemPrice = Number(item.unit_price ?? item.price ?? 0);

      return acc + itemPrice * Number(item.quantity);
    }, 0);

    const { error: updateError } = await supabase
      .from("orders")
      .update({
        subtotal: newTotal,
        total: newTotal,
        updated_at: new Date().toISOString(),
      })
      .eq("id", currentOrderId);

    if (updateError) {
      toast.error(updateError.message);
    }
  }

  async function syncOrderKitchenStatus(currentOrderId: string) {
    const { data, error } = await supabase
      .from("order_items")
      .select("id, canceled, send_to_kitchen, kitchen_status")
      .eq("order_id", currentOrderId);

    if (error) {
      toast.error(error.message);
      return;
    }

    const activeKitchenItems = (data || []).filter((item) => {
      return (
        item.send_to_kitchen &&
        !item.canceled &&
        item.kitchen_status !== "canceled"
      );
    });

    if (activeKitchenItems.length === 0) {
      const { error: orderError } = await supabase
        .from("orders")
        .update({
          kitchen_status: "canceled",
          updated_at: new Date().toISOString(),
        })
        .eq("id", currentOrderId);

      if (orderError) {
        toast.error(orderError.message);
      }
    }
  }

  async function deductOrderStock(currentOrderId: string) {
    try {
      const response = await fetch("/api/stock/deduct-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId: currentOrderId,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        if (result?.insufficientItems?.length > 0) {
          const firstItem = result.insufficientItems[0];

          toast.warning(
            firstItem?.message ||
              "Conta fechada, mas não foi possível baixar o estoque por falta de insumo."
          );

          return;
        }

        toast.warning(
          result?.error ||
            "Conta fechada, mas não foi possível baixar o estoque automaticamente."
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
        "Conta fechada, mas ocorreu um erro ao baixar o estoque automaticamente."
      );
    }
  }

  async function handleCreateOrder() {
    const currentTable = tableData || (await getTableData());

    if (!currentTable?.company_id) {
      toast.warning("Empresa da mesa não encontrada.");
      return;
    }

    setCreatingOrder(true);

    const currentOrderNumber = await getNextOrderNumber(currentTable.company_id);

    const { data: newOrder, error: createOrderError } = await supabase
      .from("orders")
      .insert({
        company_id: currentTable.company_id,
        customer_id: null,
        order_number: currentOrderNumber,
        origin: "table",
        status: "confirmed",
        kitchen_status: "pending",
        payment_status: "pending",
        order_type: "pickup",
        table_id: tableId,
        table_name: `Mesa ${currentTable.number}`,
        customer_name: null,
        customer_phone: null,
        subtotal: 0,
        delivery_fee: 0,
        discount: 0,
        total: 0,
        notes: null,
        updated_at: new Date().toISOString(),
      })
      .select("id, order_number")
      .single();

    if (createOrderError) {
      toast.error(createOrderError.message);
      setCreatingOrder(false);
      return;
    }

    const { error: tableError } = await supabase
      .from("tables")
      .update({ status: "occupied" })
      .eq("id", tableId);

    if (tableError) {
      toast.error(tableError.message);
      setCreatingOrder(false);
      return;
    }

    setOrderId(newOrder.id);
    setOrderNumber(newOrder.order_number);

    await getTableData();
    await getItems(newOrder.id);

    setCreatingOrder(false);

    toast.success(`Comanda aberta! Pedido #${currentOrderNumber}`);
  }

  async function handleAddItem() {
    if (!orderId) {
      toast.warning("Comanda não encontrada.");
      return;
    }

    if (!selectedProduct) {
      toast.warning("Selecione um produto.");
      return;
    }

    const product = products.find((currentProduct) => {
      return currentProduct.id === selectedProduct;
    });

    if (!product) {
      toast.warning("Produto não encontrado.");
      return;
    }

    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .select("company_id")
      .eq("id", orderId)
      .single();

    if (orderError) {
      toast.error(orderError.message);
      return;
    }

    const currentCompanyId = orderData?.company_id;

    if (!currentCompanyId) {
      toast.error("Empresa do pedido não encontrada.");
      return;
    }

    setAddingItem(true);

    const shouldSendToKitchen = product.send_to_kitchen ?? true;
    const itemTotal = Number(product.price);

    const { error } = await supabase.from("order_items").insert({
      order_id: orderId,
      company_id: currentCompanyId,
      product_id: product.id,
      price: product.price,
      product_name: product.name,
      quantity: 1,
      unit_price: product.price,
      total: itemTotal,
      notes: itemNotes || null,
      send_to_kitchen: shouldSendToKitchen,
      kitchen_status: "pending",
      canceled: false,
    });

    if (error) {
      toast.error(error.message);
      setAddingItem(false);
      return;
    }

    const orderUpdatePayload = {
      status: "confirmed",
      updated_at: new Date().toISOString(),
      ...(shouldSendToKitchen ? { kitchen_status: "pending" } : {}),
    };

    const { error: orderUpdateError } = await supabase
      .from("orders")
      .update(orderUpdatePayload)
      .eq("id", orderId);

    if (orderUpdateError) {
      toast.error(orderUpdateError.message);
      setAddingItem(false);
      return;
    }

    const { error: tableUpdateError } = await supabase
      .from("tables")
      .update({ status: "occupied" })
      .eq("id", tableId);

    if (tableUpdateError) {
      toast.error(tableUpdateError.message);
      setAddingItem(false);
      return;
    }

    setSelectedProduct("");
    setItemNotes("");

    await getItems(orderId);
    await updateOrderTotal(orderId);
    await getTableData();

    setAddingItem(false);

    toast.success(
      shouldSendToKitchen
        ? "Item adicionado e enviado para a cozinha!"
        : "Item adicionado à comanda sem enviar para o KDS.",
    );
  }

  async function handleMarkPaymentRequested() {
    if (!tableData) return;

    if (!orderId || activeItems.length === 0) {
      toast.warning("Abra uma comanda com itens antes de solicitar pagamento.");
      return;
    }

    setMarkingPayment(true);

    const { error } = await supabase
      .from("tables")
      .update({ status: "payment" })
      .eq("id", tableId);

    if (error) {
      toast.error(error.message);
      setMarkingPayment(false);
      return;
    }

    await getTableData();

    setMarkingPayment(false);

    toast.success("Mesa marcada como aguardando pagamento.");
  }

  async function handleRemoveItem(itemId: string) {
    if (!orderId) return;

    const { error } = await supabase
      .from("order_items")
      .delete()
      .eq("id", itemId);

    if (error) {
      toast.error(error.message);
      return;
    }

    await getItems(orderId);
    await updateOrderTotal(orderId);
    await syncOrderKitchenStatus(orderId);
  }

  async function handleUpdateQuantity(
    itemId: string,
    currentQuantity: number,
    action: "increase" | "decrease"
  ) {
    if (!orderId) return;

    const newQuantity =
      action === "increase" ? currentQuantity + 1 : currentQuantity - 1;

    if (newQuantity <= 0) {
      await handleRemoveItem(itemId);
      return;
    }

    const currentItem = items.find((item) => item.id === itemId);
    const itemPrice = Number(currentItem?.unit_price ?? currentItem?.price ?? 0);

    const { error } = await supabase
      .from("order_items")
      .update({
        quantity: newQuantity,
        total: itemPrice * newQuantity,
      })
      .eq("id", itemId);

    if (error) {
      toast.error(error.message);
      return;
    }

    await getItems(orderId);
    await updateOrderTotal(orderId);
  }

  function openEditNotesModal(item: OrderItem) {
    setEditingItem(item);
    setEditNotesValue(item.notes || "");
  }

  async function handleSaveNotes() {
    if (!orderId || !editingItem) return;

    const { error } = await supabase
      .from("order_items")
      .update({
        notes: editNotesValue || null,
      })
      .eq("id", editingItem.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    await getItems(orderId);

    setEditingItem(null);
    setEditNotesValue("");

    toast.success("Observação atualizada.");
  }

  function openCancelItemModal(item: OrderItem) {
    setCancelingItem(item);
  }

  async function handleConfirmCancelItem() {
    if (!orderId || !cancelingItem) return;

    const { error } = await supabase
      .from("order_items")
      .update({
        canceled: true,
        cancel_reason: null,
        canceled_at: new Date().toISOString(),
        kitchen_status: "canceled",
      })
      .eq("id", cancelingItem.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    await getItems(orderId);
    await updateOrderTotal(orderId);
    await syncOrderKitchenStatus(orderId);

    setCancelingItem(null);

    toast.success("Item cancelado e removido da cozinha.");
  }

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
    if (activeItems.length === 0) {
      toast.warning(
        "Adicione pelo menos um item ativo antes de lançar pagamentos."
      );
      return;
    }

    const amount = Number(paymentAmount.replace(",", "."));

    if (Number.isNaN(amount) || amount <= 0) {
      toast.warning("Informe um valor de pagamento válido.");
      return;
    }

    if (amount > remainingAmount) {
      toast.warning("O valor informado é maior que o restante da conta.");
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

  async function handleCloseOrder() {
    if (!orderId || closingOrder) return;

    if (activeItems.length === 0) {
      toast.warning("Adicione pelo menos um item ativo antes de fechar a conta.");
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

    const currentTable = tableData || (await getTableData());

    if (!currentTable?.company_id) {
      toast.error("Empresa da mesa não encontrada.");
      return;
    }

    setClosingOrder(true);

    const { data: cashRegisters, error: cashError } = await supabase
      .from("cash_registers")
      .select("id")
      .eq("company_id", currentTable.company_id)
      .eq("status", "open")
      .order("opened_at", { ascending: false })
      .limit(1);

    if (cashError) {
      toast.error(cashError.message);
      setClosingOrder(false);
      return;
    }

    const openCashRegister = cashRegisters?.[0];

    if (!openCashRegister) {
      toast.warning("Abra um caixa antes de fechar a conta.");
      setClosingOrder(false);
      return;
    }

    const paymentsPayload = payments.map((payment) => ({
      company_id: currentTable.company_id,
      order_id: orderId,
      payment_method: payment.payment_method,
      amount: payment.amount,
    }));

    const { error: paymentError } = await supabase
      .from("payments")
      .insert(paymentsPayload);

    if (paymentError) {
      toast.error(paymentError.message);
      setClosingOrder(false);
      return;
    }

    const cashTransactionsPayload = payments.map((payment) => ({
      company_id: currentTable.company_id,
      cash_register_id: openCashRegister.id,
      type: "sale",
      amount: payment.amount,
      payment_method: payment.payment_method,
      description: `Pagamento de comanda - Mesa ${currentTable.number}`,
    }));

    const { error: cashTransactionError } = await supabase
      .from("cash_transactions")
      .insert(cashTransactionsPayload);

    if (cashTransactionError) {
      toast.error(cashTransactionError.message);
      setClosingOrder(false);
      return;
    }

    const { error: orderError } = await supabase
      .from("orders")
      .update({
        status: "finished",
        payment_status: "paid",
        subtotal: total,
        total,
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);

    if (orderError) {
      toast.error(orderError.message);
      setClosingOrder(false);
      return;
    }

    await deductOrderStock(orderId);

    const { error: updateTableError } = await supabase
      .from("tables")
      .update({ status: "available" })
      .eq("id", tableId);

    if (updateTableError) {
      toast.error(updateTableError.message);
      setClosingOrder(false);
      return;
    }

    setFinishedOrder({
      orderId,
      orderNumber,
      tableNumber: currentTable.number,
      total,
      totalPaid,
      returnTo,
    });

    setCloseOrderModalOpen(false);
    setSuccessModalOpen(true);
    setPayments([]);
    setPaymentAmount("");
    setOrderId(null);
    setOrderNumber(null);
    setItems([]);

    await getTableData();

    setClosingOrder(false);

    toast.success("Conta fechada e registrada no caixa!");
  }

  function handleOpenCloseOrderModal() {
    if (activeItems.length === 0) {
      toast.warning("Adicione pelo menos um item ativo antes de fechar a conta.");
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

    setCloseOrderModalOpen(true);
  }

  function handleReturnAfterClose() {
    window.location.href = finishedOrder?.returnTo || returnTo;
  }

  useEffect(() => {
    if (!tableId) return;

    const timeoutId = window.setTimeout(() => {
      void loadInitialData();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadInitialData, tableId]);

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href={returnTo}
          className="inline-flex h-10 w-fit items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Link>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex h-10 w-fit items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            Atualizar
          </button>

          {orderId && (
            <Link
              href={`/pedidos/${orderId}/recibo`}
              className="inline-flex h-10 w-fit items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <ReceiptText className="h-4 w-4" />
              Recibo
            </Link>
          )}
        </div>
      </div>

      <PageHeader
        title={`Comanda da Mesa${
          tableData?.number ? ` ${tableData.number}` : ""
        }`}
        description="Gerencie itens, acompanhe cozinha, lance pagamentos, divida a conta e finalize com baixa automática de estoque."
      />

      {loading ? (
        <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400">
          Carregando comanda...
        </div>
      ) : (
        <>
          {tableData && (
            <div className="mb-6 rounded-3xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    Status da mesa
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${getTableStatusClass(
                        tableData.status
                      )}`}
                    >
                      {getTableStatusLabel(tableData.status)}
                    </span>

                    {orderNumber && (
                      <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-semibold text-neutral-700 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300">
                        Pedido #{orderNumber}
                      </span>
                    )}
                  </div>
                </div>

                {orderId && tableData.status !== "payment" && (
                  <button
                    type="button"
                    onClick={handleMarkPaymentRequested}
                    disabled={markingPayment}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400 dark:hover:bg-blue-500/20"
                  >
                    <CircleDollarSign className="h-4 w-4" />
                    {markingPayment ? "Marcando..." : "Marcar pagamento"}
                  </button>
                )}
              </div>
            </div>
          )}

          {!orderId && (
            <EmptyState
              icon={Table2}
              title="Nenhuma comanda aberta"
              description="Esta mesa ainda não possui uma comanda ativa. Abra uma comanda para começar o atendimento."
            />
          )}

          {!orderId && (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={handleCreateOrder}
                disabled={creatingOrder}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <ClipboardList className="h-4 w-4" />
                {creatingOrder ? "Abrindo..." : "Abrir comanda"}
              </button>
            </div>
          )}

          {orderId && (
            <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
              <div className="space-y-6">
                <ContentCard
                  title="Adicionar produto"
                  description="Selecione um item do cardápio. O envio ao KDS respeita a configuração do produto."
                >
                  <div className="grid gap-4 lg:grid-cols-[1fr_1fr_auto]">
                    <select
                      value={selectedProduct}
                      onChange={(e) => setSelectedProduct(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                    >
                      <option value="">Selecione um produto</option>

                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name} - {formatMoney(product.price)}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      placeholder="Observação. Ex: sem cebola"
                      value={itemNotes}
                      onChange={(e) => setItemNotes(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />

                    <button
                      type="button"
                      onClick={handleAddItem}
                      disabled={addingItem}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Plus className="h-4 w-4" />
                      {addingItem ? "Adicionando..." : "Adicionar"}
                    </button>
                  </div>
                </ContentCard>

                <ContentCard
                  title="Itens da comanda"
                  description="Itens ativos entram no total. Somente produtos configurados para cozinha aparecem no KDS."
                >
                  {items.length === 0 ? (
                    <EmptyState
                      icon={ReceiptText}
                      title="Nenhum item adicionado"
                      description="Adicione produtos para iniciar a comanda desta mesa."
                    />
                  ) : (
                    <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                      {items.map((item) => {
                        const itemPrice = Number(
                          item.unit_price ?? item.price ?? 0
                        );

                        return (
                          <div
                            key={item.id}
                            className={`flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between ${
                              item.canceled ? "opacity-60" : ""
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3
                                  className={`font-medium text-neutral-950 dark:text-neutral-50 ${
                                    item.canceled ? "line-through" : ""
                                  }`}
                                >
                                  {getProductName(item)}
                                </h3>

                                {item.canceled ? (
                                  <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700 dark:bg-red-500/10 dark:text-red-400">
                                    Cancelado
                                  </span>
                                ) : item.send_to_kitchen ? (
                                  <span
                                    className={`rounded-full px-3 py-1 text-xs font-medium ${getKitchenStatusClass(
                                      item.kitchen_status
                                    )}`}
                                  >
                                    {getKitchenStatusLabel(item.kitchen_status)}
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                                    Fora do KDS
                                  </span>
                                )}
                              </div>

                              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                                {getProductDescription(item)}
                              </p>

                              {item.notes && (
                                <p className="mt-1 text-xs text-orange-600 dark:text-orange-400">
                                  Obs: {item.notes}
                                </p>
                              )}

                              {item.canceled && (
                                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                                  Item cancelado
                                </p>
                              )}

                              {!item.canceled && (
                                <div className="mt-3 flex flex-wrap items-center gap-3">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateQuantity(
                                        item.id,
                                        item.quantity,
                                        "decrease"
                                      )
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
                                      handleUpdateQuantity(
                                        item.id,
                                        item.quantity,
                                        "increase"
                                      )
                                    }
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                                  >
                                    <Plus className="h-4 w-4" />
                                  </button>

                                  <span className="text-xs text-neutral-500 dark:text-neutral-400">
                                    Valor unitário: {formatMoney(itemPrice)}
                                  </span>
                                </div>
                              )}

                              {!item.canceled && (
                                <div className="mt-3 flex flex-wrap gap-3">
                                  <button
                                    type="button"
                                    onClick={() => openEditNotesModal(item)}
                                    className="text-xs font-medium text-neutral-500 transition hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-50"
                                  >
                                    Editar observação
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => openCancelItemModal(item)}
                                    className="text-xs font-medium text-red-600 transition hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                                  >
                                    Cancelar item
                                  </button>
                                </div>
                              )}
                            </div>

                            <div className="sm:text-right">
                              <p
                                className={`font-semibold ${
                                  item.canceled
                                    ? "text-neutral-400 line-through dark:text-neutral-600"
                                    : "text-orange-600 dark:text-orange-400"
                                }`}
                              >
                                {formatMoney(itemPrice * Number(item.quantity))}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </ContentCard>
              </div>

              <div className="xl:sticky xl:top-24 xl:self-start">
                <ContentCard
                  title="Resumo da conta"
                  description={
                    orderNumber
                      ? `Pedido central #${orderNumber}`
                      : "Revise o total, pagamentos e divisão da conta."
                  }
                >
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          Itens ativos
                        </p>

                        <p className="mt-1 text-xl font-bold text-neutral-950 dark:text-neutral-50">
                          {activeItems.length}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          Cancelados
                        </p>

                        <p className="mt-1 text-xl font-bold text-neutral-950 dark:text-neutral-50">
                          {canceledItems.length}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                          Total da conta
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
                                  {getPaymentMethodLabel(
                                    payment.payment_method
                                  )}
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

                    <div>
                      <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                        Dividir conta por
                      </label>

                      <input
                        type="number"
                        min={1}
                        value={splitCount}
                        onChange={(e) =>
                          setSplitCount(Math.max(Number(e.target.value), 1))
                        }
                        className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                      />

                      <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                        Cada pessoa paga:{" "}
                        <span className="font-semibold text-orange-600 dark:text-orange-400">
                          {formatMoney(splitValue)}
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleOpenCloseOrderModal}
                      disabled={
                        activeItems.length === 0 ||
                        payments.length === 0 ||
                        remainingAmount > 0 ||
                        closingOrder
                      }
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <CircleDollarSign className="h-4 w-4" />
                      {closingOrder ? "Fechando..." : "Fechar conta"}
                    </button>
                  </div>
                </ContentCard>
              </div>
            </div>
          )}
        </>
      )}

      <Dialog open={closeOrderModalOpen} onOpenChange={setCloseOrderModalOpen}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Fechar conta</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Confira os dados antes de finalizar a comanda. O pagamento será
              registrado no caixa e o estoque será baixado automaticamente.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
              <p className="text-sm text-orange-700 dark:text-orange-400">
                Total da conta
              </p>

              <p className="mt-1 text-3xl font-bold text-orange-700 dark:text-orange-400">
                {formatMoney(total)}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  Total pago
                </p>

                <p className="mt-1 text-2xl font-bold text-green-600 dark:text-green-400">
                  {formatMoney(totalPaid)}
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  Divisão
                </p>

                <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
                  {splitCount} pessoa(s)
                </p>

                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  {formatMoney(splitValue)} por pessoa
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

            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Itens ativos
              </p>

              <p className="mt-1 font-semibold text-neutral-950 dark:text-neutral-50">
                {activeItems.length} item(ns)
              </p>
            </div>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setCloseOrderModalOpen(false)}
              disabled={closingOrder}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            <button
              type="button"
              onClick={handleCloseOrder}
              disabled={closingOrder}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {closingOrder ? "Fechando..." : "Confirmar fechamento"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={successModalOpen} onOpenChange={setSuccessModalOpen}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
              Conta fechada
            </DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              A comanda foi fechada, o pagamento entrou no caixa e a mesa foi
              liberada.
            </DialogDescription>
          </DialogHeader>

          {finishedOrder && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-green-200 bg-green-50 p-4 dark:border-green-500/20 dark:bg-green-500/10">
                <p className="text-sm text-green-700 dark:text-green-400">
                  Mesa {finishedOrder.tableNumber}
                </p>

                <p className="mt-1 text-2xl font-bold text-green-700 dark:text-green-400">
                  Pedido #{finishedOrder.orderNumber || "-"}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    Total
                  </p>

                  <p className="mt-1 text-xl font-bold text-neutral-950 dark:text-neutral-50">
                    {formatMoney(finishedOrder.total)}
                  </p>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    Recebido
                  </p>

                  <p className="mt-1 text-xl font-bold text-green-600 dark:text-green-400">
                    {formatMoney(finishedOrder.totalPaid)}
                  </p>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <button
              type="button"
              onClick={handleReturnAfterClose}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            {finishedOrder && (
              <Link
                href={`/pedidos/${finishedOrder.orderId}/recibo`}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                <ExternalLink className="h-4 w-4" />
                Abrir recibo
              </Link>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!editingItem}
        onOpenChange={(open) => {
          if (!open) {
            setEditingItem(null);
            setEditNotesValue("");
          }
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Editar observação</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Atualize a observação deste item da comanda.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <label className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
              Observação
            </label>

            <Textarea
              value={editNotesValue}
              onChange={(e) => setEditNotesValue(e.target.value)}
              placeholder="Ex: sem cebola, ponto da carne, retirar molho..."
              className="min-h-28 resize-none border-neutral-300 bg-white text-neutral-950 placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
            />
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setEditNotesValue("");
              }}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleSaveNotes}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              Salvar observação
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!cancelingItem}
        onOpenChange={(open) => {
          if (!open) {
            setCancelingItem(null);
          }
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Cancelar item</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Tem certeza que deseja cancelar este item? Ele será removido do
              total, mas continuará no histórico da comanda.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setCancelingItem(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            <button
              type="button"
              onClick={handleConfirmCancelItem}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Confirmar cancelamento
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}