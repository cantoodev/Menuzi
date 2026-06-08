import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Ban,
  BarChart3,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  FileText,
  Globe2,
  History,
  Lock,
  MessageCircle,
  NotebookPen,
  Package,
  Plus,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Store,
  Table2,
  Timer,
  Truck,
  Unlock,
  Users,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { MenuziLogo } from "@/components/brand/menuzi-logo";
import { createClient } from "@/lib/supabase/server";

type PlanType = "basic" | "pro";

type SubscriptionStatus =
  | "trialing"
  | "active"
  | "expired"
  | "canceled"
  | "blocked";

type EffectiveStatus = SubscriptionStatus;

type Company = {
  id: string;
  name: string;
  slug: string | null;
  whatsapp: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  trial_starts_at: string | null;
  trial_ends_at: string | null;
  subscription_ends_at: string | null;
  subscription_status: SubscriptionStatus | null;
  plan_type: PlanType | null;
  blocked_at: string | null;
  blocked_reason: string | null;
  onboarding_completed: boolean | null;
  onboarding_completed_at: string | null;
};

type AdminCompanyNote = {
  id: string;
  note: string;
  created_by: string | null;
  created_at: string;
  updated_at: string | null;
};

type AdminCompanyEvent = {
  id: string;
  event_type: string;
  title: string;
  description: string | null;
  metadata: Record<string, unknown> | null;
  actor_id: string | null;
  created_at: string;
};

type AdminCompanyInvoice = {
  id: string;
  plan_type: PlanType | string;
  status: string;
  amount: number;
  due_date: string | null;
  paid_at: string | null;
  payment_method: string | null;
  external_reference: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string | null;
};

type Order = {
  id: string;
  order_number: number | null;
  status: string | null;
  payment_status: string | null;
  order_type: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  total: number | null;
  created_at: string;
};

const BASIC_PRICE = 49.9;
const PRO_PRICE = 79.9;

async function requireAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/admin");
  }

  const { data: profileData, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .limit(1);

  if (profileError) {
    redirect("/dashboard");
  }

  const role = profileData?.[0]?.role;

  if (role !== "admin") {
    redirect("/dashboard");
  }

  return { supabase, userId: user.id };
}

type AdminSupabaseClient = Awaited<ReturnType<typeof createClient>>;

async function recordAdminCompanyEvent(
  supabase: AdminSupabaseClient,
  params: {
    companyId: string;
    actorId: string | null;
    eventType: string;
    title: string;
    description?: string | null;
    metadata?: Record<string, unknown>;
  },
) {
  await supabase.rpc("create_admin_company_event", {
    p_company_id: params.companyId,
    p_actor_id: params.actorId,
    p_event_type: params.eventType,
    p_title: params.title,
    p_description: params.description || null,
    p_metadata: params.metadata || {},
  });
}

async function addCompanyNote(formData: FormData) {
  "use server";

  const { supabase, userId } = await requireAdmin();

  const companyId = String(formData.get("companyId") || "");
  const note = String(formData.get("note") || "").trim();

  if (!companyId || !note) return;

  await supabase.from("admin_company_notes").insert({
    company_id: companyId,
    note,
    created_by: userId,
  });

  await recordAdminCompanyEvent(supabase, {
    companyId,
    actorId: userId,
    eventType: "note_created",
    title: "Nota interna adicionada",
    description: note,
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/empresas/${companyId}`);
}

async function deleteCompanyNote(formData: FormData) {
  "use server";

  const { supabase, userId } = await requireAdmin();

  const companyId = String(formData.get("companyId") || "");
  const noteId = String(formData.get("noteId") || "");

  if (!companyId || !noteId) return;

  await supabase
    .from("admin_company_notes")
    .delete()
    .eq("id", noteId)
    .eq("company_id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    actorId: userId,
    eventType: "note_deleted",
    title: "Nota interna removida",
    description: "Uma nota interna foi removida do histórico da empresa.",
  });

  revalidatePath(`/admin/empresas/${companyId}`);
}

async function createCompanyInvoice(formData: FormData) {
  "use server";

  const { supabase, userId } = await requireAdmin();

  const companyId = String(formData.get("companyId") || "");
  const planType = String(formData.get("planType") || "pro") as PlanType;
  const amount = Number(String(formData.get("amount") || "0").replace(",", "."));
  const dueDate = String(formData.get("dueDate") || "") || null;
  const notes = String(formData.get("notes") || "").trim() || null;

  if (!companyId || Number.isNaN(amount) || amount < 0) return;

  await supabase.from("admin_company_invoices").insert({
    company_id: companyId,
    plan_type: planType,
    status: "pending",
    amount,
    due_date: dueDate,
    notes,
  });

  await recordAdminCompanyEvent(supabase, {
    companyId,
    actorId: userId,
    eventType: "invoice_created",
    title: "Fatura manual criada",
    description: `Fatura de ${formatMoney(amount)} para o plano ${getPlanLabel(planType)}.`,
    metadata: { amount, plan_type: planType, due_date: dueDate },
  });

  revalidatePath(`/admin/empresas/${companyId}`);
}

async function markInvoiceAsPaid(formData: FormData) {
  "use server";

  const { supabase, userId } = await requireAdmin();

  const companyId = String(formData.get("companyId") || "");
  const invoiceId = String(formData.get("invoiceId") || "");
  const paymentMethod = String(formData.get("paymentMethod") || "manual");

  if (!companyId || !invoiceId) return;

  await supabase
    .from("admin_company_invoices")
    .update({
      status: "paid",
      paid_at: new Date().toISOString(),
      payment_method: paymentMethod,
      updated_at: new Date().toISOString(),
    })
    .eq("id", invoiceId)
    .eq("company_id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    actorId: userId,
    eventType: "invoice_paid",
    title: "Fatura marcada como paga",
    description: "Pagamento registrado manualmente no painel administrativo.",
    metadata: { invoice_id: invoiceId, payment_method: paymentMethod },
  });

  revalidatePath(`/admin/empresas/${companyId}`);
}

async function cancelInvoice(formData: FormData) {
  "use server";

  const { supabase, userId } = await requireAdmin();

  const companyId = String(formData.get("companyId") || "");
  const invoiceId = String(formData.get("invoiceId") || "");

  if (!companyId || !invoiceId) return;

  await supabase
    .from("admin_company_invoices")
    .update({
      status: "canceled",
      updated_at: new Date().toISOString(),
    })
    .eq("id", invoiceId)
    .eq("company_id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    actorId: userId,
    eventType: "invoice_canceled",
    title: "Fatura cancelada",
    description: "Fatura marcada como cancelada manualmente.",
    metadata: { invoice_id: invoiceId },
  });

  revalidatePath(`/admin/empresas/${companyId}`);
}

async function extendTrial(formData: FormData) {
  "use server";

  const { supabase, userId } = await requireAdmin();

  const companyId = String(formData.get("companyId"));
  const days = Number(formData.get("days") || 10);

  if (!companyId || Number.isNaN(days)) return;

  const { data: companyData } = await supabase
    .from("companies")
    .select("trial_ends_at")
    .eq("id", companyId)
    .single();

  const now = new Date();
  const currentEnd = companyData?.trial_ends_at
    ? new Date(companyData.trial_ends_at)
    : now;
  const baseDate = currentEnd > now ? currentEnd : now;

  baseDate.setDate(baseDate.getDate() + days);

  await supabase
    .from("companies")
    .update({
      plan_type: "pro",
      subscription_status: "trialing",
      trial_ends_at: baseDate.toISOString(),
      blocked_at: null,
      blocked_reason: null,
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    actorId: userId,
    eventType: "trial_extended",
    title: `Trial prorrogado por ${days} dia(s)`,
    description: `Novo vencimento: ${formatDate(baseDate.toISOString())}.`,
    metadata: { days, trial_ends_at: baseDate.toISOString() },
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/empresas/${companyId}`);
}

async function activateCompanyPlan(formData: FormData) {
  "use server";

  const { supabase, userId } = await requireAdmin();

  const companyId = String(formData.get("companyId"));
  const planType = String(formData.get("planType") || "pro") as PlanType;

  if (!companyId) return;
  if (planType !== "basic" && planType !== "pro") return;

  const subscriptionEndsAt = new Date();
  subscriptionEndsAt.setDate(subscriptionEndsAt.getDate() + 30);

  await supabase
    .from("companies")
    .update({
      plan_type: planType,
      subscription_status: "active",
      subscription_ends_at: subscriptionEndsAt.toISOString(),
      blocked_at: null,
      blocked_reason: null,
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    actorId: userId,
    eventType: "plan_activated",
    title: `Plano ${getPlanLabel(planType)} ativado por 30 dias`,
    description: `Assinatura ativa até ${formatDate(subscriptionEndsAt.toISOString())}.`,
    metadata: { plan_type: planType, subscription_ends_at: subscriptionEndsAt.toISOString() },
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/empresas/${companyId}`);
}

async function renewSubscription(formData: FormData) {
  "use server";

  const { supabase, userId } = await requireAdmin();

  const companyId = String(formData.get("companyId"));
  const days = Number(formData.get("days") || 30);
  const planType = String(formData.get("planType") || "pro") as PlanType;

  if (!companyId || Number.isNaN(days)) return;
  if (planType !== "basic" && planType !== "pro") return;

  const { data: companyData } = await supabase
    .from("companies")
    .select("subscription_ends_at")
    .eq("id", companyId)
    .single();

  const now = new Date();
  const currentEnd = companyData?.subscription_ends_at
    ? new Date(companyData.subscription_ends_at)
    : now;
  const baseDate = currentEnd > now ? currentEnd : now;

  baseDate.setDate(baseDate.getDate() + days);

  await supabase
    .from("companies")
    .update({
      plan_type: planType,
      subscription_status: "active",
      subscription_ends_at: baseDate.toISOString(),
      blocked_at: null,
      blocked_reason: null,
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    actorId: userId,
    eventType: "subscription_renewed",
    title: `Plano ${getPlanLabel(planType)} renovado por ${days} dia(s)`,
    description: `Novo vencimento: ${formatDate(baseDate.toISOString())}.`,
    metadata: { plan_type: planType, days, subscription_ends_at: baseDate.toISOString() },
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/empresas/${companyId}`);
}

async function expireCompany(formData: FormData) {
  "use server";

  const { supabase, userId } = await requireAdmin();
  const companyId = String(formData.get("companyId"));

  if (!companyId) return;

  const now = new Date().toISOString();

  await supabase
    .from("companies")
    .update({
      subscription_status: "expired",
      trial_ends_at: now,
      subscription_ends_at: now,
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    actorId: userId,
    eventType: "company_expired",
    title: "Empresa expirada manualmente",
    description: "Trial e assinatura foram encerrados manualmente.",
    metadata: { expired_at: now },
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/empresas/${companyId}`);
}

async function cancelCompany(formData: FormData) {
  "use server";

  const { supabase, userId } = await requireAdmin();
  const companyId = String(formData.get("companyId"));

  if (!companyId) return;

  await supabase
    .from("companies")
    .update({
      subscription_status: "canceled",
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    actorId: userId,
    eventType: "company_canceled",
    title: "Empresa cancelada",
    description: "Empresa marcada como cancelada manualmente.",
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/empresas/${companyId}`);
}

async function blockCompany(formData: FormData) {
  "use server";

  const { supabase, userId } = await requireAdmin();

  const companyId = String(formData.get("companyId"));
  const blockedReason = String(formData.get("blockedReason") || "").trim();

  if (!companyId) return;

  const blockedAt = new Date().toISOString();
  const reason =
    blockedReason ||
    "Empresa bloqueada manualmente pelo administrador do Menuzi.";

  await supabase
    .from("companies")
    .update({
      subscription_status: "blocked",
      blocked_at: blockedAt,
      blocked_reason: reason,
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    actorId: userId,
    eventType: "company_blocked",
    title: "Empresa bloqueada",
    description: reason,
    metadata: { blocked_at: blockedAt },
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/empresas/${companyId}`);
}

async function unblockCompany(formData: FormData) {
  "use server";

  const { supabase, userId } = await requireAdmin();
  const companyId = String(formData.get("companyId"));

  if (!companyId) return;

  await supabase
    .from("companies")
    .update({
      subscription_status: "active",
      blocked_at: null,
      blocked_reason: null,
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    actorId: userId,
    eventType: "company_unblocked",
    title: "Empresa desbloqueada",
    description: "Bloqueio removido manualmente pelo administrador.",
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/empresas/${companyId}`);
}

function getDaysRemaining(value: string | null) {
  if (!value) return null;

  const now = new Date();
  const endDate = new Date(value);

  now.setHours(0, 0, 0, 0);
  endDate.setHours(0, 0, 0, 0);

  return Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function formatDate(date: string | null) {
  if (!date) return "-";

  return new Date(date).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(date: string | null) {
  if (!date) return "-";

  return new Date(date).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function normalizePhone(value: string | null | undefined) {
  return String(value || "").replace(/\D/g, "");
}

function getWhatsAppUrl(phone: string | null) {
  const digits = normalizePhone(phone);

  if (!digits) return null;

  const normalizedPhone = digits.length <= 11 ? `55${digits}` : digits;

  return `https://wa.me/${normalizedPhone}`;
}

function getEffectiveStatus(company: Company): EffectiveStatus {
  const status = company.subscription_status;

  if (status === "blocked" || company.blocked_at) return "blocked";

  if (status === "active") {
    const subscriptionDaysRemaining = getDaysRemaining(
      company.subscription_ends_at,
    );

    if (subscriptionDaysRemaining !== null && subscriptionDaysRemaining < 0) {
      return "expired";
    }

    return "active";
  }

  if (status === "trialing") {
    const trialDaysRemaining = getDaysRemaining(company.trial_ends_at);

    if (trialDaysRemaining !== null && trialDaysRemaining < 0) {
      return "expired";
    }

    return "trialing";
  }

  return status || "expired";
}

function getStatusLabel(company: Company) {
  const status = getEffectiveStatus(company);

  if (status === "active") return "Ativa";
  if (status === "blocked") return "Bloqueada";
  if (status === "canceled") return "Cancelada";
  if (status === "expired") return "Expirada";
  if (status === "trialing") return "Teste ativo";

  return "Sem status";
}

function getStatusClass(company: Company) {
  const status = getEffectiveStatus(company);
  const trialDaysRemaining = getDaysRemaining(company.trial_ends_at);
  const subscriptionDaysRemaining = getDaysRemaining(
    company.subscription_ends_at,
  );

  if (status === "active") {
    if (subscriptionDaysRemaining !== null && subscriptionDaysRemaining <= 3) {
      return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
    }

    return "border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "expired" || status === "canceled" || status === "blocked") {
    return "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400";
  }

  if (
    status === "trialing" &&
    trialDaysRemaining !== null &&
    trialDaysRemaining <= 3
  ) {
    return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
  }

  return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400";
}

function getPlanLabel(planType: PlanType | string | null) {
  if (planType === "pro") return "Pro";

  return "Básico";
}

function getPlanClass(planType: PlanType | string | null) {
  if (planType === "pro") {
    return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
  }

  return "border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300";
}

function getInvoiceStatusLabel(status: string) {
  if (status === "paid") return "Paga";
  if (status === "canceled") return "Cancelada";
  if (status === "overdue") return "Vencida";
  return "Pendente";
}

function getInvoiceStatusClass(status: string) {
  if (status === "paid") {
    return "border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "canceled") {
    return "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400";
  }

  return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
}

async function safeCount(
  supabase: AdminSupabaseClient,
  table: string,
  companyId: string,
) {
  const { count } = await supabase
    .from(table)
    .select("*", { count: "exact", head: true })
    .eq("company_id", companyId);

  return count || 0;
}

export default async function AdminCompanyDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: companyId } = await params;
  const { supabase } = await requireAdmin();

  const { data: companyData, error: companyError } = await supabase
    .from("companies")
    .select(
      `
      id,
      name,
      slug,
      whatsapp,
      address,
      city,
      state,
      trial_starts_at,
      trial_ends_at,
      subscription_ends_at,
      subscription_status,
      plan_type,
      blocked_at,
      blocked_reason,
      onboarding_completed,
      onboarding_completed_at
    `,
    )
    .eq("id", companyId)
    .limit(1);

  if (companyError) {
    throw new Error(companyError.message);
  }

  const company = (companyData?.[0] || null) as Company | null;

  if (!company) {
    redirect("/admin");
  }

  const [
    ordersCount,
    productsCount,
    categoriesCount,
    customersCount,
    tablesCount,
    stockItemsCount,
    notificationsCount,
  ] = await Promise.all([
    safeCount(supabase, "orders", company.id),
    safeCount(supabase, "products", company.id),
    safeCount(supabase, "categories", company.id),
    safeCount(supabase, "customers", company.id),
    safeCount(supabase, "tables", company.id),
    safeCount(supabase, "stock_items", company.id),
    safeCount(supabase, "notifications", company.id),
  ]);

  const { data: ordersData } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, payment_status, order_type, customer_name, customer_phone, total, created_at",
    )
    .eq("company_id", company.id)
    .order("created_at", { ascending: false })
    .limit(10);

  const recentOrders = (ordersData || []) as Order[];

  const { data: allOrdersData } = await supabase
    .from("orders")
    .select("id, total, status, created_at")
    .eq("company_id", company.id)
    .limit(5000);

  const allOrders = (allOrdersData || []) as {
    id: string;
    total: number | null;
    status: string | null;
    created_at: string;
  }[];

  const validRevenueOrders = allOrders.filter((order) => {
    return order.status !== "canceled";
  });

  const totalRevenue = validRevenueOrders.reduce((total, order) => {
    return total + Number(order.total || 0);
  }, 0);

  const averageTicket =
    validRevenueOrders.length > 0 ? totalRevenue / validRevenueOrders.length : 0;

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const monthOrders = validRevenueOrders.filter((order) => {
    const orderDate = new Date(order.created_at);

    return (
      orderDate.getMonth() === currentMonth &&
      orderDate.getFullYear() === currentYear
    );
  });

  const monthRevenue = monthOrders.reduce((total, order) => {
    return total + Number(order.total || 0);
  }, 0);

  const { data: notesData } = await supabase
    .from("admin_company_notes")
    .select("id, note, created_by, created_at, updated_at")
    .eq("company_id", company.id)
    .order("created_at", { ascending: false })
    .limit(20);

  const notes = (notesData || []) as AdminCompanyNote[];

  const { data: eventsData } = await supabase
    .from("admin_company_events")
    .select("id, event_type, title, description, metadata, actor_id, created_at")
    .eq("company_id", company.id)
    .order("created_at", { ascending: false })
    .limit(30);

  const events = (eventsData || []) as AdminCompanyEvent[];

  const { data: invoicesData } = await supabase
    .from("admin_company_invoices")
    .select(
      "id, plan_type, status, amount, due_date, paid_at, payment_method, external_reference, notes, created_at, updated_at",
    )
    .eq("company_id", company.id)
    .order("created_at", { ascending: false })
    .limit(20);

  const invoices = (invoicesData || []) as AdminCompanyInvoice[];

  const statusLabel = getStatusLabel(company);
  const whatsAppUrl = getWhatsAppUrl(company.whatsapp);
  const publicMenuPath = company.slug ? `/cardapio/${company.slug}` : null;
  const estimatedMrr =
    getEffectiveStatus(company) === "active"
      ? company.plan_type === "pro"
        ? PRO_PRICE
        : BASIC_PRICE
      : 0;

  const usageStats = [
    {
      title: "Pedidos",
      value: String(ordersCount),
      description: `${monthOrders.length} neste mês`,
      icon: ShoppingBag,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      title: "Produtos",
      value: String(productsCount),
      description: `${categoriesCount} categoria(s)`,
      icon: Package,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-500/10",
    },
    {
      title: "Clientes",
      value: String(customersCount),
      description: "Base criada por pedidos",
      icon: Users,
      color: "text-green-600 dark:text-green-400",
      bg: "bg-green-50 dark:bg-green-500/10",
    },
    {
      title: "Mesas",
      value: String(tablesCount),
      description: `${stockItemsCount} insumo(s)`,
      icon: Table2,
      color: "text-purple-600 dark:text-purple-400",
      bg: "bg-purple-50 dark:bg-purple-500/10",
    },
  ];

  const growthStats = [
    {
      title: "MRR estimado",
      value: formatMoney(estimatedMrr),
      description: "Contribuição mensal prevista",
      icon: Crown,
    },
    {
      title: "Receita gerada",
      value: formatMoney(totalRevenue),
      description: `${validRevenueOrders.length} pedido(s) válidos`,
      icon: BarChart3,
    },
    {
      title: "Receita do mês",
      value: formatMoney(monthRevenue),
      description: `${monthOrders.length} pedido(s) no mês atual`,
      icon: CalendarClock,
    },
    {
      title: "Ticket médio",
      value: formatMoney(averageTicket),
      description: "Baseado nos pedidos não cancelados",
      icon: ReceiptText,
    },
  ];

  return (
    <main className="min-h-screen bg-neutral-100 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <section className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-500 transition hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar ao admin
            </Link>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Detalhe da empresa
            </span>
          </div>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <MenuziLogo size="md" />

                <Badge className={getStatusClass(company)} icon={CheckCircle2}>
                  {statusLabel}
                </Badge>

                <Badge
                  className={getPlanClass(company.plan_type)}
                  icon={company.plan_type === "pro" ? Crown : Lock}
                >
                  Plano {getPlanLabel(company.plan_type)}
                </Badge>
              </div>

              <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
                {company.name}
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                Visão administrativa com dados da empresa, uso do sistema,
                pedidos recentes, plano, faturas manuais, notas internas e
                histórico de eventos.
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                {publicMenuPath && (
                  <a
                    href={publicMenuPath}
                    target="_blank"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 text-sm font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
                  >
                    Abrir cardápio
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}

                {whatsAppUrl && (
                  <a
                    href={whatsAppUrl}
                    target="_blank"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 text-sm font-semibold text-green-700 transition hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
                  >
                    WhatsApp
                    <MessageCircle className="h-4 w-4" />
                  </a>
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950 lg:w-80">
              <p className="text-sm font-bold">Resumo comercial</p>

              <div className="mt-4 space-y-3 text-sm">
                <Row label="ID" value={company.id.slice(0, 8) + "..."} />
                <Row label="Slug" value={company.slug || "-"} />
                <Row label="WhatsApp" value={company.whatsapp || "-"} />
                <Row
                  label="Local"
                  value={
                    [company.city, company.state].filter(Boolean).join(" - ") ||
                    "-"
                  }
                />
                <Row
                  label="Notificações"
                  value={`${notificationsCount} registro(s)`}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {company.blocked_reason && (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-5 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
            <p className="flex items-center gap-2 font-bold">
              <Ban className="h-4 w-4" />
              Empresa bloqueada
            </p>

            <p className="mt-2 text-sm">{company.blocked_reason}</p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {growthStats.map((stat) => {
            const Icon = stat.icon;

            return (
              <MetricCard
                key={stat.title}
                title={stat.title}
                value={stat.value}
                description={stat.description}
                icon={Icon}
              />
            );
          })}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {usageStats.map((stat) => {
            const Icon = stat.icon;

            return (
              <UsageCard
                key={stat.title}
                title={stat.title}
                value={stat.value}
                description={stat.description}
                icon={Icon}
                color={stat.color}
                bg={stat.bg}
              />
            );
          })}
        </div>

        <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            <SectionCard
              title="Dados da empresa"
              description="Informações principais usadas pelo Menuzi."
              icon={Building2}
            >
              <div className="grid gap-3 md:grid-cols-2">
                <InfoBox icon={Store} title="Nome" value={company.name} />
                <InfoBox
                  icon={Globe2}
                  title="Cardápio público"
                  value={company.slug ? `/cardapio/${company.slug}` : "-"}
                />
                <InfoBox
                  icon={MessageCircle}
                  title="WhatsApp"
                  value={company.whatsapp || "-"}
                />
                <InfoBox
                  icon={Truck}
                  title="Endereço"
                  value={
                    company.address ||
                    [company.city, company.state].filter(Boolean).join(" - ") ||
                    "-"
                  }
                />
                <InfoBox
                  icon={CalendarClock}
                  title="Onboarding"
                  value={
                    company.onboarding_completed
                      ? `Concluído${
                          company.onboarding_completed_at
                            ? ` em ${formatDate(company.onboarding_completed_at)}`
                            : ""
                        }`
                      : "Pendente"
                  }
                />
                <InfoBox
                  icon={Timer}
                  title="Status"
                  value={`${statusLabel} · ${getRemainingLabel(company)}`}
                />
              </div>
            </SectionCard>

            <SectionCard
              title="Plano e faturas"
              description="Controle manual de assinatura e cobranças internas."
              icon={FileText}
            >
              <div className="grid gap-3 md:grid-cols-3">
                <InfoBox
                  icon={company.plan_type === "pro" ? Crown : Lock}
                  title="Plano atual"
                  value={getPlanLabel(company.plan_type)}
                />
                <InfoBox
                  icon={CalendarClock}
                  title="Fim do trial"
                  value={formatDate(company.trial_ends_at)}
                />
                <InfoBox
                  icon={CalendarClock}
                  title="Fim assinatura"
                  value={formatDate(company.subscription_ends_at)}
                />
              </div>

              <div className="mt-5 rounded-3xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="text-sm font-bold">Criar fatura manual</p>

                <form action={createCompanyInvoice} className="mt-4 grid gap-3 md:grid-cols-4">
                  <input type="hidden" name="companyId" value={company.id} />

                  <select
                    name="planType"
                    defaultValue={company.plan_type || "pro"}
                    className="h-11 rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-900"
                  >
                    <option value="basic">Básico</option>
                    <option value="pro">Pro</option>
                  </select>

                  <input
                    name="amount"
                    defaultValue={company.plan_type === "basic" ? BASIC_PRICE : PRO_PRICE}
                    placeholder="Valor"
                    className="h-11 rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-900"
                  />

                  <input
                    type="date"
                    name="dueDate"
                    className="h-11 rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-900"
                  />

                  <button className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-bold text-white transition hover:bg-orange-600">
                    <Plus className="h-4 w-4" />
                    Criar
                  </button>

                  <input
                    name="notes"
                    placeholder="Observação da fatura"
                    className="h-11 rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-900 md:col-span-4"
                  />
                </form>
              </div>

              <div className="mt-5 space-y-3">
                {invoices.length === 0 ? (
                  <EmptyInline
                    title="Nenhuma fatura registrada"
                    description="As cobranças manuais criadas para esta empresa aparecerão aqui."
                  />
                ) : (
                  invoices.map((invoice) => (
                    <div
                      key={invoice.id}
                      className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                    >
                      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold">
                              Plano {getPlanLabel(invoice.plan_type)}
                            </p>

                            <Badge
                              className={getInvoiceStatusClass(invoice.status)}
                              icon={invoice.status === "paid" ? CheckCircle2 : Clock}
                            >
                              {getInvoiceStatusLabel(invoice.status)}
                            </Badge>
                          </div>

                          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                            Valor: {formatMoney(invoice.amount)} · Vencimento:{" "}
                            {invoice.due_date ? formatDate(invoice.due_date) : "-"}
                          </p>

                          {invoice.notes && (
                            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">
                              {invoice.notes}
                            </p>
                          )}
                        </div>

                        {invoice.status !== "paid" && invoice.status !== "canceled" && (
                          <div className="flex gap-2">
                            <form action={markInvoiceAsPaid}>
                              <input type="hidden" name="companyId" value={company.id} />
                              <input type="hidden" name="invoiceId" value={invoice.id} />
                              <input type="hidden" name="paymentMethod" value="manual" />

                              <button className="inline-flex h-9 items-center justify-center rounded-xl bg-green-600 px-3 text-xs font-bold text-white transition hover:bg-green-700">
                                Marcar paga
                              </button>
                            </form>

                            <form action={cancelInvoice}>
                              <input type="hidden" name="companyId" value={company.id} />
                              <input type="hidden" name="invoiceId" value={invoice.id} />

                              <button className="inline-flex h-9 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 transition hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
                                Cancelar
                              </button>
                            </form>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </SectionCard>

            <SectionCard
              title="Pedidos da empresa"
              description="Últimos pedidos gerados por esta loja."
              icon={ShoppingBag}
            >
              {recentOrders.length === 0 ? (
                <EmptyInline
                  title="Nenhum pedido encontrado"
                  description="Quando a empresa receber pedidos, eles aparecerão aqui."
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
                  <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {recentOrders.map((order) => (
                      <div
                        key={order.id}
                        className="flex flex-col gap-3 bg-neutral-50 p-4 dark:bg-neutral-950 md:flex-row md:items-center md:justify-between"
                      >
                        <div>
                          <p className="font-bold">
                            Pedido #{order.order_number || "-"}
                          </p>

                          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                            {order.customer_name || "Cliente não informado"} ·{" "}
                            {order.order_type === "delivery" ? "Delivery" : "Retirada"} ·{" "}
                            {formatDateTime(order.created_at)}
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          <p className="font-bold text-orange-600 dark:text-orange-400">
                            {formatMoney(order.total)}
                          </p>

                          <Link
                            href={`/pedidos/${order.id}`}
                            className="inline-flex h-9 items-center justify-center rounded-xl border border-neutral-300 bg-white px-3 text-xs font-bold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                          >
                            Abrir
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </SectionCard>
          </div>

          <div className="space-y-6">
            <SectionCard
              title="Ações administrativas"
              description="Controle rápido do plano e acesso."
              icon={ShieldCheck}
            >
              <div className="grid gap-3">
                <div className="grid grid-cols-2 gap-2">
                  <form action={extendTrial}>
                    <input type="hidden" name="companyId" value={company.id} />
                    <input type="hidden" name="days" value="7" />
                    <ActionButton variant="neutral" icon={Plus}>
                      Trial +7
                    </ActionButton>
                  </form>

                  <form action={extendTrial}>
                    <input type="hidden" name="companyId" value={company.id} />
                    <input type="hidden" name="days" value="10" />
                    <ActionButton variant="neutral" icon={Plus}>
                      Trial +10
                    </ActionButton>
                  </form>
                </div>

                <form action={activateCompanyPlan}>
                  <input type="hidden" name="companyId" value={company.id} />
                  <input type="hidden" name="planType" value="basic" />
                  <ActionButton variant="neutral" icon={Lock}>
                    Ativar Básico por 30 dias
                  </ActionButton>
                </form>

                <form action={activateCompanyPlan}>
                  <input type="hidden" name="companyId" value={company.id} />
                  <input type="hidden" name="planType" value="pro" />
                  <ActionButton variant="success" icon={Crown}>
                    Ativar Pro por 30 dias
                  </ActionButton>
                </form>

                <form action={renewSubscription}>
                  <input type="hidden" name="companyId" value={company.id} />
                  <input
                    type="hidden"
                    name="planType"
                    value={company.plan_type || "pro"}
                  />
                  <input type="hidden" name="days" value="30" />
                  <ActionButton variant="softSuccess" icon={RotateCcw}>
                    Renovar plano atual +30 dias
                  </ActionButton>
                </form>

                <div className="grid grid-cols-2 gap-2">
                  <form action={expireCompany}>
                    <input type="hidden" name="companyId" value={company.id} />
                    <ActionButton variant="warning" icon={AlertTriangle}>
                      Expirar
                    </ActionButton>
                  </form>

                  <form action={cancelCompany}>
                    <input type="hidden" name="companyId" value={company.id} />
                    <ActionButton variant="danger" icon={XCircle}>
                      Cancelar
                    </ActionButton>
                  </form>
                </div>

                {getEffectiveStatus(company) === "blocked" ? (
                  <form action={unblockCompany}>
                    <input type="hidden" name="companyId" value={company.id} />
                    <ActionButton variant="success" icon={Unlock}>
                      Desbloquear empresa
                    </ActionButton>
                  </form>
                ) : (
                  <form
                    action={blockCompany}
                    className="rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-500/20 dark:bg-red-500/10"
                  >
                    <input type="hidden" name="companyId" value={company.id} />
                    <input
                      name="blockedReason"
                      placeholder="Motivo do bloqueio"
                      className="mb-2 h-9 w-full rounded-lg border border-red-200 bg-white px-3 text-xs text-neutral-950 outline-none placeholder:text-red-300 focus:border-red-400 dark:border-red-500/20 dark:bg-neutral-950 dark:text-neutral-50"
                    />
                    <ActionButton variant="solidDanger" icon={Ban}>
                      Bloquear empresa
                    </ActionButton>
                  </form>
                )}
              </div>
            </SectionCard>

            <SectionCard
              title="Notas internas"
              description="Anotações de suporte, negociação e acompanhamento."
              icon={NotebookPen}
            >
              <form action={addCompanyNote}>
                <input type="hidden" name="companyId" value={company.id} />
                <textarea
                  name="note"
                  rows={4}
                  placeholder="Ex: Cliente pediu extensão do trial, está testando em uma pizzaria..."
                  className="w-full resize-none rounded-2xl border border-neutral-300 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-neutral-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 dark:border-neutral-700 dark:bg-neutral-950"
                />

                <button className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-bold text-white transition hover:bg-orange-600">
                  <Plus className="h-4 w-4" />
                  Adicionar nota
                </button>
              </form>

              <div className="mt-5 space-y-3">
                {notes.length === 0 ? (
                  <EmptyInline
                    title="Nenhuma nota interna"
                    description="Use este espaço para registrar observações da empresa."
                  />
                ) : (
                  notes.map((note) => (
                    <div
                      key={note.id}
                      className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                    >
                      <p className="whitespace-pre-line text-sm leading-6 text-neutral-700 dark:text-neutral-300">
                        {note.note}
                      </p>

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          {formatDateTime(note.created_at)}
                        </p>

                        <form action={deleteCompanyNote}>
                          <input type="hidden" name="companyId" value={company.id} />
                          <input type="hidden" name="noteId" value={note.id} />
                          <button className="text-xs font-semibold text-red-600 transition hover:text-red-700 dark:text-red-400">
                            Remover
                          </button>
                        </form>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </SectionCard>

            <SectionCard
              title="Eventos administrativos"
              description="Histórico das ações feitas nesta empresa."
              icon={History}
            >
              {events.length === 0 ? (
                <EmptyInline
                  title="Nenhum evento registrado"
                  description="As ações administrativas aparecerão aqui a partir de agora."
                />
              ) : (
                <div className="space-y-3">
                  {events.map((event) => (
                    <div
                      key={event.id}
                      className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 ring-1 ring-orange-100 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20">
                          <History className="h-4 w-4" />
                        </div>

                        <div className="min-w-0">
                          <p className="font-semibold">{event.title}</p>

                          {event.description && (
                            <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                              {event.description}
                            </p>
                          )}

                          <p className="mt-2 text-xs text-neutral-400">
                            {formatDateTime(event.created_at)} · {event.event_type}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>
        </div>
      </section>
    </main>
  );
}

function getRemainingLabel(company: Company) {
  const status = getEffectiveStatus(company);

  const daysRemaining =
    status === "active"
      ? getDaysRemaining(company.subscription_ends_at)
      : getDaysRemaining(company.trial_ends_at);

  if (daysRemaining === null) return "Sem vencimento";
  if (daysRemaining < 0) return `Expirou há ${Math.abs(daysRemaining)} dia(s)`;
  if (daysRemaining === 0) return "Expira hoje";

  return `${daysRemaining} dia(s)`;
}

function SectionCard({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="mb-5 flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 ring-1 ring-orange-100 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20">
          <Icon className="h-5 w-5" />
        </div>

        <div>
          <h2 className="font-bold text-neutral-950 dark:text-neutral-50">
            {title}
          </h2>

          {description && (
            <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
              {description}
            </p>
          )}
        </div>
      </div>

      {children}
    </section>
  );
}

function MetricCard({
  icon: Icon,
  title,
  value,
  description,
}: {
  icon: LucideIcon;
  title: string;
  value: string;
  description: string;
}) {
  return (
    <div className="rounded-3xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
            {title}
          </p>

          <h3 className="mt-3 text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
            {value}
          </h3>

          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-500">
            {description}
          </p>
        </div>

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function UsageCard({
  icon: Icon,
  title,
  value,
  description,
  color,
  bg,
}: {
  icon: LucideIcon;
  title: string;
  value: string;
  description: string;
  color: string;
  bg: string;
}) {
  return (
    <div className="rounded-3xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
            {title}
          </p>

          <h3 className="mt-3 text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
            {value}
          </h3>

          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-500">
            {description}
          </p>
        </div>

        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${bg}`}>
          <Icon className={`h-5 w-5 ${color}`} />
        </div>
      </div>
    </div>
  );
}

function Badge({
  icon: Icon,
  children,
  className,
}: {
  icon: LucideIcon;
  children: React.ReactNode;
  className: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${className}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {children}
    </span>
  );
}

function InfoBox({
  icon: Icon,
  title,
  value,
}: {
  icon: LucideIcon;
  title: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
        <Icon className="h-4 w-4" />
        {title}
      </div>

      <p className="mt-2 break-words font-semibold text-neutral-950 dark:text-neutral-50">
        {value}
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-neutral-500 dark:text-neutral-400">{label}</span>
      <span className="truncate font-semibold">{value}</span>
    </div>
  );
}

function EmptyInline({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 p-5 text-center dark:border-neutral-800 dark:bg-neutral-950">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
        {description}
      </p>
    </div>
  );
}

function ActionButton({
  icon: Icon,
  children,
  variant,
}: {
  icon: LucideIcon;
  children: React.ReactNode;
  variant:
    | "neutral"
    | "success"
    | "softSuccess"
    | "warning"
    | "danger"
    | "solidDanger";
}) {
  const classes = {
    neutral:
      "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800",
    success: "bg-green-600 text-white hover:bg-green-700",
    softSuccess:
      "border border-green-200 bg-green-50 text-green-700 hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20",
    warning:
      "border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20",
    danger:
      "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20",
    solidDanger: "bg-red-600 text-white hover:bg-red-700",
  };

  return (
    <button
      className={`inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition ${classes[variant]}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {children}
    </button>
  );
}
