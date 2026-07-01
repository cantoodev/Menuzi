"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Gift,
  History,
  Loader2,
  Medal,
  Plus,
  Save,
  Search,
  Settings,
  UserRound,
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

type Customer = {
  id: string;
  company_id: string;
  name: string;
  whatsapp: string | null;
  email: string | null;
  active: boolean;
  created_at: string;
};

type LoyaltyMovement = {
  id: string;
  company_id: string;
  customer_id: string;
  type: "add" | "redeem";
  points: number;
  description: string | null;
  created_at: string;
  customers:
    | {
        name: string;
      }
    | {
        name: string;
      }[]
    | null;
};

type LoyaltySettings = {
  id: string;
  company_id: string;
  active: boolean;
  money_per_point: number;
  points_to_redeem: number;
  discount_value: number;
  description: string | null;
  created_at: string;
  updated_at: string;
};

type CustomerWithBalance = Customer & {
  pointsBalance: number;
  totalAdded: number;
  totalRedeemed: number;
};

type MovementType = "add" | "redeem";

function normalizePhone(value: string) {
  return value.replace(/\D/g, "");
}

function getMovementCustomerName(movement: LoyaltyMovement) {
  if (Array.isArray(movement.customers)) {
    return movement.customers[0]?.name || "Cliente";
  }

  return movement.customers?.name || "Cliente";
}

function formatMoney(value: number | string) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export default function FidelidadePage() {
  const supabase = useMemo(() => createClient(), []);

  const [companyId, setCompanyId] = useState<string | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [movements, setMovements] = useState<LoyaltyMovement[]>([]);
  const [, setLoyaltySettings] = useState<LoyaltySettings | null>(null);

  const [programActive, setProgramActive] = useState(true);
  const [moneyPerPoint, setMoneyPerPoint] = useState("1");
  const [pointsToRedeem, setPointsToRedeem] = useState("100");
  const [discountValue, setDiscountValue] = useState("10");
  const [settingsDescription, setSettingsDescription] = useState("");

  const [search, setSearch] = useState("");

  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerWithBalance | null>(null);
  const [movementType, setMovementType] = useState<MovementType>("add");
  const [points, setPoints] = useState("");
  const [description, setDescription] = useState("");

  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingMovement, setSavingMovement] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const applySettingsToForm = useCallback((settings: LoyaltySettings) => {
    setLoyaltySettings(settings);
    setProgramActive(settings.active);
    setMoneyPerPoint(String(settings.money_per_point));
    setPointsToRedeem(String(settings.points_to_redeem));
    setDiscountValue(String(settings.discount_value));
    setSettingsDescription(settings.description || "");
  }, []);

  const getCustomers = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("customers")
        .select("id, company_id, name, whatsapp, email, active, created_at")
        .eq("company_id", currentCompanyId)
        .eq("active", true)
        .order("name", { ascending: true });

      if (error) {
        toast.error(error.message);
        return;
      }

      setCustomers((data || []) as Customer[]);
    },
    [supabase]
  );

  const getMovements = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("loyalty_movements")
        .select(
          `
          id,
          company_id,
          customer_id,
          type,
          points,
          description,
          created_at,
          customers (
            name
          )
        `
        )
        .eq("company_id", currentCompanyId)
        .order("created_at", { ascending: false });

      if (error) {
        toast.error(error.message);
        return;
      }

      setMovements((data || []) as unknown as LoyaltyMovement[]);
    },
    [supabase]
  );

  const getLoyaltySettings = useCallback(
    async (currentCompanyId: string) => {
      const { data, error } = await supabase
        .from("loyalty_settings")
        .select("*")
        .eq("company_id", currentCompanyId)
        .maybeSingle();

      if (error) {
        toast.error(error.message);
        return;
      }

      if (!data) {
        const { data: createdSettings, error: createError } = await supabase
          .from("loyalty_settings")
          .insert({
            company_id: currentCompanyId,
            active: true,
            money_per_point: 1,
            points_to_redeem: 100,
            discount_value: 10,
            description:
              "A cada R$ 1,00 em compras, o cliente ganha 1 ponto. Ao juntar 100 pontos, pode resgatar R$ 10,00 de desconto.",
          })
          .select("*")
          .single();

        if (createError) {
          toast.error(createError.message);
          return;
        }

        applySettingsToForm(createdSettings as LoyaltySettings);
        return;
      }

      applySettingsToForm(data as LoyaltySettings);
    },
    [applySettingsToForm, supabase]
  );

  const getCompanyId = useCallback(async () => {
    setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    const currentCompanyId = data?.[0]?.company_id;

    if (!currentCompanyId) {
      toast.error("Empresa não encontrada.");
      setLoading(false);
      return;
    }

    setCompanyId(currentCompanyId);

    await Promise.all([
      getCustomers(currentCompanyId),
      getMovements(currentCompanyId),
      getLoyaltySettings(currentCompanyId),
    ]);

    setLoading(false);
  }, [getCustomers, getLoyaltySettings, getMovements, supabase]);

  function getDefaultRuleDescription() {
    return `A cada ${formatMoney(
      moneyPerPoint
    )} em compras, o cliente ganha 1 ponto. Ao juntar ${
      pointsToRedeem || 0
    } pontos, pode resgatar ${formatMoney(discountValue)} de desconto.`;
  }

  function openMovementModal(
    customer: CustomerWithBalance,
    type: MovementType
  ) {
    setSelectedCustomer(customer);
    setMovementType(type);
    setPoints("");
    setDescription(
      type === "add" ? "Pontos adicionados manualmente" : "Resgate de pontos"
    );
    setMovementModalOpen(true);
  }

  function closeMovementModal() {
    setMovementModalOpen(false);
    setSelectedCustomer(null);
    setMovementType("add");
    setPoints("");
    setDescription("");
  }

  async function handleSaveSettings(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    const formattedMoneyPerPoint = Number(
      String(moneyPerPoint).replace(",", ".")
    );
    const formattedPointsToRedeem = Number(pointsToRedeem);
    const formattedDiscountValue = Number(
      String(discountValue).replace(",", ".")
    );

    if (Number.isNaN(formattedMoneyPerPoint) || formattedMoneyPerPoint <= 0) {
      toast.warning("Informe um valor válido para conversão de pontos.");
      return;
    }

    if (Number.isNaN(formattedPointsToRedeem) || formattedPointsToRedeem <= 0) {
      toast.warning("Informe uma quantidade válida de pontos para resgate.");
      return;
    }

    if (Number.isNaN(formattedDiscountValue) || formattedDiscountValue <= 0) {
      toast.warning("Informe um valor válido de desconto.");
      return;
    }

    setSavingSettings(true);

    const payload = {
      company_id: companyId,
      active: programActive,
      money_per_point: formattedMoneyPerPoint,
      points_to_redeem: formattedPointsToRedeem,
      discount_value: formattedDiscountValue,
      description: settingsDescription.trim() || getDefaultRuleDescription(),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("loyalty_settings")
      .upsert(payload, { onConflict: "company_id" })
      .select("*")
      .single();

    if (error) {
      toast.error(error.message);
      setSavingSettings(false);
      return;
    }

    applySettingsToForm(data as LoyaltySettings);

    toast.success("Configurações salvas com sucesso!");

    setSavingSettings(false);
  }

  async function handleCreateMovement(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!companyId || !selectedCustomer) {
      toast.error("Cliente ou empresa não encontrada.");
      return;
    }

    if (!programActive) {
      toast.warning("O programa de fidelidade está desativado.");
      return;
    }

    const formattedPoints = Number(points);

    if (Number.isNaN(formattedPoints) || formattedPoints <= 0) {
      toast.warning("Informe uma quantidade válida de pontos.");
      return;
    }

    if (
      movementType === "redeem" &&
      formattedPoints > selectedCustomer.pointsBalance
    ) {
      toast.warning("O cliente não possui pontos suficientes para este resgate.");
      return;
    }

    setSavingMovement(true);

    const { error } = await supabase.from("loyalty_movements").insert({
      company_id: companyId,
      customer_id: selectedCustomer.id,
      type: movementType,
      points: formattedPoints,
      description: description.trim() || null,
    });

    if (error) {
      toast.error(error.message);
      setSavingMovement(false);
      return;
    }

    toast.success(
      movementType === "add"
        ? "Pontos adicionados com sucesso!"
        : "Pontos resgatados com sucesso!"
    );

    closeMovementModal();

    await getMovements(companyId);

    setSavingMovement(false);
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void getCompanyId();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [getCompanyId]);

  const customersWithBalance = useMemo<CustomerWithBalance[]>(() => {
    return customers.map((customer) => {
      const customerMovements = movements.filter(
        (movement) => movement.customer_id === customer.id
      );

      const totalAdded = customerMovements
        .filter((movement) => movement.type === "add")
        .reduce((acc, movement) => acc + Number(movement.points), 0);

      const totalRedeemed = customerMovements
        .filter((movement) => movement.type === "redeem")
        .reduce((acc, movement) => acc + Number(movement.points), 0);

      return {
        ...customer,
        totalAdded,
        totalRedeemed,
        pointsBalance: totalAdded - totalRedeemed,
      };
    });
  }, [customers, movements]);

  const filteredCustomers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const normalizedPhoneSearch = normalizePhone(search);

    if (!normalizedSearch) return customersWithBalance;

    return customersWithBalance.filter((customer) => {
      return (
        customer.name.toLowerCase().includes(normalizedSearch) ||
        customer.email?.toLowerCase().includes(normalizedSearch) ||
        customer.whatsapp?.includes(normalizedPhoneSearch)
      );
    });
  }, [customersWithBalance, search]);

  const totalPointsInCirculation = useMemo(() => {
    return customersWithBalance.reduce((acc, customer) => {
      return acc + customer.pointsBalance;
    }, 0);
  }, [customersWithBalance]);

  const customersWithPoints = useMemo(() => {
    return customersWithBalance.filter((customer) => customer.pointsBalance > 0)
      .length;
  }, [customersWithBalance]);

  const topCustomers = useMemo(() => {
    return [...customersWithBalance]
      .sort((a, b) => b.pointsBalance - a.pointsBalance)
      .slice(0, 5);
  }, [customersWithBalance]);

  const recentMovements = useMemo(() => {
    return movements.slice(0, 8);
  }, [movements]);

  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden">
      <PageHeader
        title="Programa de Fidelidade"
        description="Configure regras, acompanhe clientes, gerencie pontos e resgates sem sair do painel."
      />

      <section className="overflow-hidden rounded-[2rem] border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div className="relative overflow-hidden bg-neutral-950 p-6 text-white dark:bg-neutral-900 sm:p-7">
          <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-orange-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-10 h-48 w-48 rounded-full bg-green-500/20 blur-3xl" />

          <div className="relative flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/80 ring-1 ring-white/10">
                  <Gift className="h-3.5 w-3.5" />
                  Fidelidade Menuzi
                </span>

                <span
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${
                    programActive
                      ? "bg-green-400/15 text-green-200 ring-green-400/20"
                      : "bg-orange-400/15 text-orange-200 ring-orange-400/20"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      programActive ? "bg-green-400" : "bg-orange-400"
                    }`}
                  />
                  {programActive ? "Programa ativo" : "Programa desativado"}
                </span>
              </div>

              <p className="mt-6 text-sm font-medium text-white/55">
                Pontos disponíveis
              </p>

              <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
                {loading ? "..." : `${totalPointsInCirculation} pts`}
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/60">
                Acompanhe clientes participantes, saldo de pontos, resgates e
                movimentações do programa.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-3xl bg-white/10 p-2 ring-1 ring-white/10 backdrop-blur max-sm:grid-cols-1">
              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-white/55">
                  Conversão
                </p>

                <p className="mt-1 text-sm font-semibold text-white">
                  {formatMoney(moneyPerPoint)} = 1 pt
                </p>
              </div>

              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-white/55">
                  Resgate
                </p>

                <p className="mt-1 text-sm font-semibold text-white">
                  {pointsToRedeem || 0} pts
                </p>
              </div>

              <div className="rounded-2xl bg-white/10 px-4 py-3">
                <p className="text-[11px] font-medium text-white/55">
                  Desconto
                </p>

                <p className="mt-1 text-sm font-semibold text-white">
                  {formatMoney(discountValue)}
                </p>
              </div>
            </div>
          </div>
        </div>

      </section>

      <div className="grid min-w-0 gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(320px,390px)]">
        <div className="min-w-0 space-y-6">
          <ContentCard
            title="Clientes fidelidade"
            description="Busque clientes e gerencie pontos manualmente."
          >
            {!programActive && (
              <div className="mb-5 rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
                <p className="text-sm font-semibold text-orange-700 dark:text-orange-400">
                  Programa desativado
                </p>

                <p className="mt-1 text-sm text-orange-700/80 dark:text-orange-300">
                  Ative o programa nas configurações para adicionar ou resgatar
                  pontos.
                </p>
              </div>
            )}

            <div className="mb-5 flex h-11 min-w-0 items-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 transition focus-within:border-orange-500 focus-within:bg-white dark:border-neutral-800 dark:bg-neutral-950 dark:focus-within:border-orange-500">
              <Search className="h-4 w-4 shrink-0 text-neutral-400" />

              <input
                type="text"
                placeholder="Buscar por nome, WhatsApp ou e-mail..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
            </div>

            {filteredCustomers.length === 0 ? (
              <EmptyState
                icon={Gift}
                title="Nenhum cliente encontrado"
                description="Clientes aparecem aqui quando forem cadastrados e tiverem vínculo com a empresa."
              />
            ) : (
              <div className="min-w-0 space-y-3">
                {filteredCustomers.map((customer) => (
                  <div
                    key={customer.id}
                    className="grid min-w-0 gap-4 rounded-2xl border border-neutral-200 bg-white p-4 transition hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-900 lg:grid-cols-[minmax(0,1.35fr)_110px_110px_auto] lg:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                          <UserRound className="h-4 w-4" />
                        </div>

                        <div className="min-w-0">
                          <p className="truncate font-semibold text-neutral-950 dark:text-neutral-50">
                            {customer.name}
                          </p>

                          <p className="mt-1 truncate text-sm text-neutral-500 dark:text-neutral-400">
                            {customer.whatsapp || customer.email || "Sem contato"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-orange-50 px-3 py-2 dark:bg-orange-500/10 lg:bg-transparent lg:px-0 lg:py-0 lg:text-right lg:dark:bg-transparent">
                      <p className="text-xs font-medium uppercase tracking-wide text-orange-600/70 dark:text-orange-300/70 lg:hidden">
                        Saldo
                      </p>

                      <p className="text-lg font-bold text-orange-600 dark:text-orange-400">
                        {customer.pointsBalance} pts
                      </p>
                    </div>

                    <div className="rounded-xl bg-neutral-50 px-3 py-2 dark:bg-neutral-900 lg:bg-transparent lg:px-0 lg:py-0 lg:text-right lg:dark:bg-transparent">
                      <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 lg:hidden">
                        Resgatados
                      </p>

                      <p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
                        {customer.totalRedeemed} pts
                      </p>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row lg:justify-end">
                      <button
                        type="button"
                        onClick={() => openMovementModal(customer, "add")}
                        disabled={!programActive}
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-green-600 px-3 text-xs font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Adicionar
                      </button>

                      <button
                        type="button"
                        onClick={() => openMovementModal(customer, "redeem")}
                        disabled={!programActive || customer.pointsBalance <= 0}
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
                      >
                        <Gift className="h-3.5 w-3.5" />
                        Resgatar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ContentCard>

          <ContentCard
            title="Histórico de movimentações"
            description="Últimos lançamentos de pontos adicionados e resgatados."
          >
            {recentMovements.length === 0 ? (
              <EmptyState
                icon={History}
                title="Nenhuma movimentação"
                description="Adicione ou resgate pontos para criar o histórico."
              />
            ) : (
              <div className="space-y-3">
                {recentMovements.map((movement) => {
                  const isAdd = movement.type === "add";

                  return (
                    <div
                      key={movement.id}
                      className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                    >
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex min-w-0 items-center gap-2">
                            {isAdd ? (
                              <ArrowUpCircle className="h-4 w-4 shrink-0 text-green-600 dark:text-green-400" />
                            ) : (
                              <ArrowDownCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                            )}

                            <p className="truncate text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                              {getMovementCustomerName(movement)}
                            </p>
                          </div>

                          <p className="mt-1 break-words text-xs text-neutral-500 dark:text-neutral-400">
                            {movement.description ||
                              (isAdd
                                ? "Pontos adicionados"
                                : "Pontos resgatados")}
                          </p>

                          <p className="mt-2 text-xs text-neutral-400">
                            {new Date(movement.created_at).toLocaleString(
                              "pt-BR",
                            )}
                          </p>
                        </div>

                        <p
                          className={`shrink-0 text-sm font-bold ${
                            isAdd
                              ? "text-green-600 dark:text-green-400"
                              : "text-red-600 dark:text-red-400"
                          }`}
                        >
                          {isAdd ? "+" : "-"}
                          {movement.points} pts
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ContentCard>
        </div>

        <div className="min-w-0 space-y-6 2xl:sticky 2xl:top-24 2xl:self-start">
          <ContentCard
            title="Configurações"
            description="Defina a regra do programa de fidelidade."
          >
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    Programa ativo
                  </p>

                  <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    Permite adicionar e resgatar pontos.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setProgramActive(!programActive)}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                    programActive
                      ? "bg-orange-500"
                      : "bg-neutral-300 dark:bg-neutral-700"
                  }`}
                  aria-label={
                    programActive
                      ? "Desativar programa"
                      : "Ativar programa"
                  }
                >
                  <span
                    className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${
                      programActive ? "left-6" : "left-1"
                    }`}
                  />
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-1">
                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Valor para 1 ponto
                  </label>

                  <input
                    type="text"
                    placeholder="Ex: 1"
                    value={moneyPerPoint}
                    onChange={(e) => setMoneyPerPoint(e.target.value)}
                    className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  />

                  <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    Ex: R$ 1,00 em compras = 1 ponto.
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Pontos para resgate
                  </label>

                  <input
                    type="number"
                    min={1}
                    placeholder="Ex: 100"
                    value={pointsToRedeem}
                    onChange={(e) => setPointsToRedeem(e.target.value)}
                    className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Valor do desconto
                </label>

                <input
                  type="text"
                  placeholder="Ex: 10"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />

                <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  Ex: 100 pontos = R$ 10,00 de desconto.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Descrição personalizada
                </label>

                <textarea
                  placeholder="Descreva a regra do programa para sua equipe..."
                  value={settingsDescription}
                  onChange={(e) => setSettingsDescription(e.target.value)}
                  rows={3}
                  className="w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingSettings ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Salvar configurações
                  </>
                )}
              </button>
            </form>
          </ContentCard>

          <ContentCard
            title="Ranking de clientes"
            description="Clientes com maior saldo de pontos."
          >
            {topCustomers.length === 0 ? (
              <EmptyState
                icon={Medal}
                title="Sem ranking ainda"
                description="Quando clientes acumularem pontos, eles aparecerão aqui."
              />
            ) : (
              <div className="space-y-3">
                {topCustomers.map((customer, index) => (
                  <div
                    key={customer.id}
                    className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-sm font-bold text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
                        {index + 1}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                          {customer.name}
                        </p>

                        <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                          {customer.totalAdded} pts acumulados
                        </p>
                      </div>
                    </div>

                    <p className="shrink-0 text-sm font-bold text-orange-600 dark:text-orange-400">
                      {customer.pointsBalance} pts
                    </p>
                  </div>
                ))}
              </div>
            )}
          </ContentCard>
        </div>
      </div>

      <Dialog
        open={movementModalOpen}
        onOpenChange={(open) => {
          if (!open) closeMovementModal();
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>
              {movementType === "add" ? "Adicionar pontos" : "Resgatar pontos"}
            </DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              {selectedCustomer
                ? `Cliente: ${selectedCustomer.name}`
                : "Informe a movimentação de pontos."}
            </DialogDescription>
          </DialogHeader>

          {selectedCustomer && (
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Saldo atual
              </p>

              <p className="mt-1 text-2xl font-bold text-orange-600 dark:text-orange-400">
                {selectedCustomer.pointsBalance} pts
              </p>
            </div>
          )}

          <form onSubmit={handleCreateMovement} className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Pontos
              </label>

              <input
                type="number"
                min={1}
                placeholder="Ex: 50"
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Descrição
              </label>

              <textarea
                placeholder="Ex: Compra realizada, resgate de desconto..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
            </div>

            {movementType === "redeem" && selectedCustomer && (
              <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
                <p className="text-sm font-medium text-orange-700 dark:text-orange-400">
                  Resgate de pontos
                </p>

                <p className="mt-1 text-xs leading-5 text-orange-700/80 dark:text-orange-300">
                  O sistema não permite resgatar mais pontos do que o saldo
                  atual do cliente.
                </p>
              </div>
            )}

            <DialogFooter>
              <button
                type="button"
                onClick={closeMovementModal}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={savingMovement}
                className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  movementType === "add"
                    ? "bg-green-600 hover:bg-green-700"
                    : "bg-orange-500 hover:bg-orange-600"
                }`}
              >
                {savingMovement ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : movementType === "add" ? (
                  <>
                    <ArrowUpCircle className="h-4 w-4" />
                    Adicionar pontos
                  </>
                ) : (
                  <>
                    <ArrowDownCircle className="h-4 w-4" />
                    Resgatar pontos
                  </>
                )}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}