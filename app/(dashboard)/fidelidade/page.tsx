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
  Trophy,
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

  const totalAddedPoints = useMemo(() => {
    return movements
      .filter((movement) => movement.type === "add")
      .reduce((acc, movement) => acc + Number(movement.points), 0);
  }, [movements]);

  const totalRedeemedPoints = useMemo(() => {
    return movements
      .filter((movement) => movement.type === "redeem")
      .reduce((acc, movement) => acc + Number(movement.points), 0);
  }, [movements]);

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

  const stats = [
    {
      title: "Pontos ativos",
      value: String(totalPointsInCirculation),
      icon: Trophy,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      title: "Clientes com pontos",
      value: String(customersWithPoints),
      icon: UserRound,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-500/10",
    },
    {
      title: "Pontos adicionados",
      value: String(totalAddedPoints),
      icon: ArrowUpCircle,
      color: "text-green-600 dark:text-green-400",
      bg: "bg-green-50 dark:bg-green-500/10",
    },
    {
      title: "Pontos resgatados",
      value: String(totalRedeemedPoints),
      icon: ArrowDownCircle,
      color: "text-red-600 dark:text-red-400",
      bg: "bg-red-50 dark:bg-red-500/10",
    },
  ];

  return (
    <div>
      <PageHeader
        title="Programa de Fidelidade"
        description="Configure regras, gerencie pontos dos clientes, resgates e histórico de movimentações."
      />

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

                  <h2 className="mt-3 text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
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

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_390px]">
        <div className="space-y-6">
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

            <div className="mb-5 flex items-center gap-3 rounded-xl border border-neutral-300 bg-white px-3 py-2 dark:border-neutral-700 dark:bg-neutral-950">
              <Search className="h-4 w-4 text-neutral-400" />

              <input
                type="text"
                placeholder="Buscar cliente..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
            </div>

            {filteredCustomers.length === 0 ? (
              <EmptyState
                icon={Gift}
                title="Nenhum cliente encontrado"
                description="Cadastre clientes primeiro ou ajuste sua busca para encontrar resultados."
              />
            ) : (
              <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <div className="hidden grid-cols-[1.3fr_130px_130px_170px] gap-4 border-b border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 md:grid">
                  <span>Cliente</span>
                  <span className="text-right">Saldo</span>
                  <span className="text-right">Resgatados</span>
                  <span className="text-right">Ações</span>
                </div>

                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {filteredCustomers.map((customer) => (
                    <div
                      key={customer.id}
                      className="grid gap-4 p-4 md:grid-cols-[1.3fr_130px_130px_170px] md:items-center"
                    >
                      <div>
                        <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                          {customer.name}
                        </p>

                        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                          {customer.whatsapp || customer.email || "Sem contato"}
                        </p>
                      </div>

                      <div className="md:text-right">
                        <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                          Saldo
                        </p>

                        <p className="text-lg font-bold text-orange-600 dark:text-orange-400">
                          {customer.pointsBalance} pts
                        </p>
                      </div>

                      <div className="md:text-right">
                        <p className="text-xs font-medium uppercase tracking-wide text-neutral-400 md:hidden">
                          Resgatados
                        </p>

                        <p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
                          {customer.totalRedeemed} pts
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2 md:justify-end">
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
                          disabled={
                            !programActive || customer.pointsBalance <= 0
                          }
                          className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
                        >
                          <Gift className="h-3.5 w-3.5" />
                          Resgatar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </ContentCard>
        </div>

        <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <ContentCard
            title="Configurações"
            description="Defina a regra do programa de fidelidade."
          >
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <div>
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
                  className={`relative h-7 w-12 rounded-full transition ${
                    programActive
                      ? "bg-orange-500"
                      : "bg-neutral-300 dark:bg-neutral-700"
                  }`}
                >
                  <span
                    className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${
                      programActive ? "left-6" : "left-1"
                    }`}
                  />
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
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

              <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
                <div className="mb-2 flex items-center gap-2">
                  <Settings className="h-4 w-4 text-orange-600 dark:text-orange-400" />

                  <p className="text-sm font-semibold text-orange-700 dark:text-orange-400">
                    Regra atual
                  </p>
                </div>

                <p className="text-sm leading-6 text-orange-700/90 dark:text-orange-300">
                  {getDefaultRuleDescription()}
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
                    className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-sm font-bold text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
                        {index + 1}
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                          {customer.name}
                        </p>

                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          {customer.totalAdded} pts acumulados
                        </p>
                      </div>
                    </div>

                    <p className="text-sm font-bold text-orange-600 dark:text-orange-400">
                      {customer.pointsBalance} pts
                    </p>
                  </div>
                ))}
              </div>
            )}
          </ContentCard>

          <ContentCard
            title="Histórico recente"
            description="Últimas movimentações de pontos."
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
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            {isAdd ? (
                              <ArrowUpCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                            ) : (
                              <ArrowDownCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                            )}

                            <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                              {getMovementCustomerName(movement)}
                            </p>
                          </div>

                          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                            {movement.description ||
                              (isAdd
                                ? "Pontos adicionados"
                                : "Pontos resgatados")}
                          </p>

                          <p className="mt-2 text-xs text-neutral-400">
                            {new Date(movement.created_at).toLocaleString(
                              "pt-BR"
                            )}
                          </p>
                        </div>

                        <p
                          className={`text-sm font-bold ${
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