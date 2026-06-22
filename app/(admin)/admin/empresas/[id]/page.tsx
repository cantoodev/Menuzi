import Link from "next/link";
import type { ReactNode } from "react";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Building2,
  CalendarClock,
  CheckCircle2,
  Crown,
  ExternalLink,
  FileText,
  History,
  Lock,
  MessageCircle,
  NotebookPen,
  Package,
  Plus,
  ReceiptText,
  ShoppingBag,
  Store,
  Table2,
  Users,
  type LucideIcon,
} from "lucide-react";

import { AdminCompanyDetailActions } from "@/components/admin/admin-company-detail-actions";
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

type WhatsAppInstance = {
  id: string;
  instance_name: string;
  phone: string | null;
  status: string | null;
  warmup_status: string | null;
  updated_at: string | null;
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
  revalidatePath("/admin/empresas");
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
    const subscriptionDaysRemaining = getDaysRemaining(company.subscription_ends_at);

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
  const subscriptionDaysRemaining = getDaysRemaining(company.subscription_ends_at);

  if (status === "active") {
    if (subscriptionDaysRemaining !== null && subscriptionDaysRemaining <= 3) {
      return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
    }

    return "border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "expired" || status === "canceled" || status === "blocked") {
    return "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400";
  }

  if (status === "trialing" && trialDaysRemaining !== null && trialDaysRemaining <= 3) {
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

function getOrderStatusLabel(status: string | null) {
  if (status === "accepted") return "Aceito";
  if (status === "preparing") return "Em preparo";
  if (status === "ready") return "Pronto";
  if (status === "out_for_delivery") return "Saiu para entrega";
  if (status === "finished") return "Finalizado";
  if (status === "canceled") return "Cancelado";
  if (status === "pending") return "Pendente";

  return status || "-";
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
    redirect("/admin/empresas");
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
    .limit(8);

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
    .limit(10);

  const notes = (notesData || []) as AdminCompanyNote[];

  const { data: eventsData } = await supabase
    .from("admin_company_events")
    .select("id, event_type, title, description, metadata, actor_id, created_at")
    .eq("company_id", company.id)
    .order("created_at", { ascending: false })
    .limit(12);

  const events = (eventsData || []) as AdminCompanyEvent[];

  const { data: invoicesData } = await supabase
    .from("admin_company_invoices")
    .select(
      "id, plan_type, status, amount, due_date, paid_at, payment_method, external_reference, notes, created_at, updated_at",
    )
    .eq("company_id", company.id)
    .order("created_at", { ascending: false })
    .limit(10);

  const invoices = (invoicesData || []) as AdminCompanyInvoice[];

  const { data: whatsappData } = await supabase
    .from("whatsapp_instances")
    .select("id, instance_name, phone, status, warmup_status, updated_at")
    .eq("company_id", company.id)
    .limit(1);

  const whatsappInstance = (whatsappData?.[0] || null) as WhatsAppInstance | null;

  const statusLabel = getStatusLabel(company);
  const whatsAppUrl = getWhatsAppUrl(company.whatsapp);
  const publicMenuPath = company.slug ? `/cardapio/${company.slug}` : null;
  const estimatedMrr =
    getEffectiveStatus(company) === "active"
      ? company.plan_type === "pro"
        ? PRO_PRICE
        : BASIC_PRICE
      : 0;

  const location = [company.city, company.state].filter(Boolean).join(" - ");
  const address = [company.address, location].filter(Boolean).join(" · ");

  return (
    <main className="min-h-screen bg-neutral-100 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <section className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <Link
              href="/admin/empresas"
              className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-500 transition hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Empresas
            </Link>

            <Badge className={getStatusClass(company)} icon={CheckCircle2}>
              {statusLabel}
            </Badge>

            <Badge className={getPlanClass(company.plan_type)} icon={company.plan_type === "pro" ? Crown : Lock}>
              Plano {getPlanLabel(company.plan_type)}
            </Badge>
          </div>

          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                {company.name}
              </h1>

              <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                Resumo administrativo da empresa com dados comerciais, uso do sistema, financeiro manual e histórico de suporte.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {publicMenuPath && (
                <a
                  href={publicMenuPath}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 text-sm font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
                >
                  Cardápio
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}

              {whatsAppUrl && (
                <a
                  href={whatsAppUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 text-sm font-semibold text-green-700 transition hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
                >
                  WhatsApp
                  <MessageCircle className="h-4 w-4" />
                </a>
              )}

              {whatsappInstance && (
                <Link
                  href={`/admin/whatsapp/${company.id}`}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  Integração WhatsApp
                  <ExternalLink className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {company.blocked_reason && (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-5 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
            <p className="flex items-center gap-2 font-bold">
              <AlertTriangle className="h-4 w-4" />
              Empresa bloqueada
            </p>
            <p className="mt-2 text-sm leading-6">{company.blocked_reason}</p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title="Receita do mês"
            value={formatMoney(monthRevenue)}
            description={`${monthOrders.length} pedido(s)`}
            icon={CalendarClock}
          />
          <MetricCard
            title="Receita total"
            value={formatMoney(totalRevenue)}
            description={`${validRevenueOrders.length} pedido(s) válidos`}
            icon={BarChart3}
          />
          <MetricCard
            title="Ticket médio"
            value={formatMoney(averageTicket)}
            description="Pedidos não cancelados"
            icon={ReceiptText}
          />
          <MetricCard
            title="MRR estimado"
            value={formatMoney(estimatedMrr)}
            description="Contribuição mensal"
            icon={Crown}
          />
        </div>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-6">
            <SectionCard
              title="Resumo de uso"
              description="Somente os números principais da operação. Dados detalhados ficam recolhidos abaixo."
              icon={Store}
            >
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <UsageBox icon={ShoppingBag} label="Pedidos" value={ordersCount} />
                <UsageBox icon={Package} label="Produtos" value={productsCount} hint={`${categoriesCount} categoria(s)`} />
                <UsageBox icon={Users} label="Clientes" value={customersCount} />
                <UsageBox icon={Table2} label="Mesas" value={tablesCount} hint={`${stockItemsCount} insumo(s)`} />
              </div>
            </SectionCard>

            <DisclosureCard
              title="Pedidos recentes"
              description="Últimos pedidos registrados por esta empresa."
              icon={ShoppingBag}
              defaultOpen
            >
              {recentOrders.length === 0 ? (
                <EmptyInline
                  title="Nenhum pedido encontrado"
                  description="Os pedidos recentes aparecerão aqui."
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
                  <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {recentOrders.map((order) => (
                      <div
                        key={order.id}
                        className="grid gap-3 bg-white p-4 dark:bg-neutral-950 sm:grid-cols-[1fr_auto] sm:items-center"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                            Pedido {order.order_number ? `#${order.order_number}` : order.id.slice(0, 8)}
                          </p>
                          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                            {[order.customer_name || "Cliente não informado", getOrderStatusLabel(order.status), order.order_type || "tipo não informado"]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>

                        <div className="text-left sm:text-right">
                          <p className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
                            {formatMoney(order.total)}
                          </p>
                          <p className="mt-1 text-xs text-neutral-400">
                            {formatDateTime(order.created_at)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </DisclosureCard>

            <DisclosureCard
              title="Faturas manuais"
              description="Controle administrativo simples de cobranças internas."
              icon={ReceiptText}
            >
              <form action={createCompanyInvoice} className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <input type="hidden" name="companyId" value={company.id} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="text-sm">
                    <span className="mb-1 block font-medium text-neutral-700 dark:text-neutral-300">Plano</span>
                    <select
                      name="planType"
                      defaultValue={company.plan_type || "pro"}
                      className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-900"
                    >
                      <option value="basic">Básico</option>
                      <option value="pro">Pro</option>
                    </select>
                  </label>

                  <label className="text-sm">
                    <span className="mb-1 block font-medium text-neutral-700 dark:text-neutral-300">Valor</span>
                    <input
                      name="amount"
                      defaultValue={company.plan_type === "basic" ? BASIC_PRICE : PRO_PRICE}
                      className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-900"
                    />
                  </label>

                  <label className="text-sm">
                    <span className="mb-1 block font-medium text-neutral-700 dark:text-neutral-300">Vencimento</span>
                    <input
                      name="dueDate"
                      type="date"
                      className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-900"
                    />
                  </label>
                </div>

                <input
                  name="notes"
                  placeholder="Observação opcional"
                  className="mt-3 h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-900"
                />

                <button className="mt-3 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-bold text-white transition hover:bg-orange-600">
                  <Plus className="h-4 w-4" />
                  Criar fatura
                </button>
              </form>

              <div className="mt-4 space-y-3">
                {invoices.length === 0 ? (
                  <EmptyInline
                    title="Nenhuma fatura manual"
                    description="As faturas administrativas aparecerão aqui."
                  />
                ) : (
                  invoices.map((invoice) => (
                    <div
                      key={invoice.id}
                      className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge className={getInvoiceStatusClass(invoice.status)} icon={FileText}>
                              {getInvoiceStatusLabel(invoice.status)}
                            </Badge>
                            <Badge className={getPlanClass(invoice.plan_type)} icon={invoice.plan_type === "pro" ? Crown : Lock}>
                              {getPlanLabel(invoice.plan_type)}
                            </Badge>
                          </div>

                          <p className="mt-3 text-xl font-black">
                            {formatMoney(invoice.amount)}
                          </p>
                          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                            Vencimento: {formatDate(invoice.due_date)} · Criada em {formatDate(invoice.created_at)}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {invoice.status !== "paid" && (
                            <form action={markInvoiceAsPaid}>
                              <input type="hidden" name="companyId" value={company.id} />
                              <input type="hidden" name="invoiceId" value={invoice.id} />
                              <button className="inline-flex h-9 items-center justify-center rounded-xl border border-green-200 bg-green-50 px-3 text-xs font-bold text-green-700 transition hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400">
                                Marcar paga
                              </button>
                            </form>
                          )}

                          {invoice.status !== "canceled" && (
                            <form action={cancelInvoice}>
                              <input type="hidden" name="companyId" value={company.id} />
                              <input type="hidden" name="invoiceId" value={invoice.id} />
                              <button className="inline-flex h-9 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 transition hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
                                Cancelar
                              </button>
                            </form>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </DisclosureCard>
          </div>

          <aside className="space-y-6 xl:sticky xl:top-6 xl:self-start">
            <SectionCard title="Dados essenciais" description="Informações rápidas para suporte." icon={Building2}>
              <div className="space-y-3">
                <InfoRow label="ID" value={company.id} />
                <InfoRow label="Slug" value={company.slug || "-"} />
                <InfoRow label="WhatsApp" value={company.whatsapp || "-"} />
                <InfoRow label="Local" value={address || "-"} />
                <InfoRow label="Prazo" value={getRemainingLabel(company)} />
                <InfoRow label="Onboarding" value={company.onboarding_completed ? "Concluído" : "Pendente"} />
                <InfoRow label="Notificações" value={`${notificationsCount} registro(s)`} />
              </div>
            </SectionCard>

            {whatsappInstance && (
              <SectionCard title="WhatsApp" description="Resumo da integração desta empresa." icon={MessageCircle}>
                <div className="space-y-3">
                  <InfoRow label="Instância" value={whatsappInstance.instance_name} />
                  <InfoRow label="Número" value={whatsappInstance.phone || "-"} />
                  <InfoRow label="Conexão" value={whatsappInstance.status || "-"} />
                  <InfoRow label="Aquecimento" value={whatsappInstance.warmup_status || "-"} />
                  <Link
                    href={`/admin/whatsapp/${company.id}`}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-900"
                  >
                    Abrir painel WhatsApp
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </div>
              </SectionCard>
            )}

            <AdminCompanyDetailActions
              company={{
                id: company.id,
                name: company.name,
                plan_type: company.plan_type,
                subscription_status: company.subscription_status,
                blocked_at: company.blocked_at,
              }}
            />

            <DisclosureCard
              title="Notas internas"
              description="Observações de suporte e negociação."
              icon={NotebookPen}
            >
              <form action={addCompanyNote}>
                <input type="hidden" name="companyId" value={company.id} />
                <textarea
                  name="note"
                  rows={4}
                  placeholder="Ex: Cliente pediu extensão do trial..."
                  className="w-full resize-none rounded-2xl border border-neutral-300 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-neutral-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 dark:border-neutral-700 dark:bg-neutral-950"
                />

                <button className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-bold text-white transition hover:bg-orange-600">
                  <Plus className="h-4 w-4" />
                  Adicionar nota
                </button>
              </form>

              <div className="mt-4 space-y-3">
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
            </DisclosureCard>

            <DisclosureCard
              title="Histórico"
              description="Últimos eventos administrativos."
              icon={History}
            >
              {events.length === 0 ? (
                <EmptyInline
                  title="Nenhum evento registrado"
                  description="As ações administrativas aparecerão aqui."
                />
              ) : (
                <div className="space-y-3">
                  {events.map((event) => (
                    <div
                      key={event.id}
                      className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                    >
                      <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                        {event.title}
                      </p>

                      {event.description && (
                        <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                          {event.description}
                        </p>
                      )}

                      <p className="mt-2 text-xs text-neutral-400">
                        {formatDateTime(event.created_at)} · {event.event_type}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </DisclosureCard>
          </aside>
        </div>
      </section>
    </main>
  );
}

function SectionCard({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description?: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="mb-5 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
          <Icon className="h-5 w-5" />
        </span>

        <div>
          <h2 className="text-base font-bold text-neutral-950 dark:text-neutral-50">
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

function DisclosureCard({
  title,
  description,
  icon: Icon,
  children,
  defaultOpen = false,
}: {
  title: string;
  description?: string;
  icon: LucideIcon;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-3xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 marker:hidden">
        <span className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
            <Icon className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-base font-bold text-neutral-950 dark:text-neutral-50">
              {title}
            </span>
            {description && (
              <span className="mt-1 block text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                {description}
              </span>
            )}
          </span>
        </span>

        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-500 transition group-open:bg-orange-50 group-open:text-orange-700 dark:bg-neutral-800 dark:text-neutral-400 dark:group-open:bg-orange-500/10 dark:group-open:text-orange-400">
          abrir
        </span>
      </summary>

      <div className="border-t border-neutral-200 p-5 dark:border-neutral-800">
        {children}
      </div>
    </details>
  );
}

function MetricCard({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
}) {
  return (
    <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
            {title}
          </p>
          <h2 className="mt-3 text-2xl font-black tracking-tight text-neutral-950 dark:text-neutral-50">
            {value}
          </h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-500">
            {description}
          </p>
        </div>

        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </div>
  );
}

function UsageBox({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-neutral-500 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {label}
          </p>
          <p className="text-lg font-black text-neutral-950 dark:text-neutral-50">
            {value}
          </p>
        </div>
      </div>
      {hint && <p className="mt-2 text-xs text-neutral-400">{hint}</p>}
    </div>
  );
}

function Badge({
  children,
  className,
  icon: Icon,
}: {
  children: ReactNode;
  className: string;
  icon?: LucideIcon;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${className}`}
    >
      {Icon && <Icon className="h-3.5 w-3.5" />}
      {children}
    </span>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl bg-neutral-50 px-3 py-2 text-sm dark:bg-neutral-950">
      <span className="text-neutral-500 dark:text-neutral-400">{label}</span>
      <span className="max-w-[190px] truncate text-right font-semibold text-neutral-950 dark:text-neutral-50">
        {value}
      </span>
    </div>
  );
}

function EmptyInline({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 p-5 text-center dark:border-neutral-700 dark:bg-neutral-950">
      <p className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
        {title}
      </p>
      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
        {description}
      </p>
    </div>
  );
}
