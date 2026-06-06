"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Loader2,
  MapPin,
  Minus,
  Plus,
  Sparkles,
  Store,
  Table2,
  Trophy,
  Utensils,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { MenuziLogo } from "@/components/brand/menuzi-logo";

type BusinessType =
  | "restaurante"
  | "hamburgueria"
  | "pizzaria"
  | "lanchonete"
  | "bar"
  | "acai"
  | "cafeteria"
  | "outro";

type ProfileOption = {
  id: string;
  title: string;
  description: string;
};

type TemplateProduct = {
  id: string;
  category: string;
  name: string;
  description: string;
  price: number;
};

type BusinessTemplate = {
  id: BusinessType;
  title: string;
  description: string;
  products: TemplateProduct[];
};

const businessTemplates: BusinessTemplate[] = [
  {
    id: "restaurante",
    title: "Restaurante",
    description: "Pratos, bebidas, sobremesas e atendimento de salão.",
    products: [
      {
        id: "restaurante-prato-feito",
        category: "Pratos",
        name: "Prato feito",
        description: "Arroz, feijão, carne, salada e acompanhamento.",
        price: 24.9,
      },
      {
        id: "restaurante-frango",
        category: "Pratos",
        name: "Frango grelhado",
        description: "Frango grelhado com arroz, feijão e salada.",
        price: 29.9,
      },
      {
        id: "restaurante-refrigerante",
        category: "Bebidas",
        name: "Refrigerante lata",
        description: "Lata 350ml.",
        price: 6.5,
      },
      {
        id: "restaurante-suco",
        category: "Bebidas",
        name: "Suco natural",
        description: "Suco natural da fruta.",
        price: 8.9,
      },
      {
        id: "restaurante-pudim",
        category: "Sobremesas",
        name: "Pudim",
        description: "Fatia de pudim tradicional.",
        price: 9.9,
      },
    ],
  },
  {
    id: "hamburgueria",
    title: "Hamburgueria",
    description: "Hambúrgueres, combos, porções e bebidas.",
    products: [
      {
        id: "hamburgueria-xburger",
        category: "Hambúrgueres",
        name: "X-Burger",
        description: "Pão, hambúrguer, queijo, alface, tomate e molho.",
        price: 22.9,
      },
      {
        id: "hamburgueria-xbacon",
        category: "Hambúrgueres",
        name: "X-Bacon",
        description: "Pão, hambúrguer, queijo, bacon, salada e molho.",
        price: 27.9,
      },
      {
        id: "hamburgueria-combo",
        category: "Combos",
        name: "Combo X-Burger",
        description: "X-Burger, batata pequena e refrigerante lata.",
        price: 34.9,
      },
      {
        id: "hamburgueria-batata",
        category: "Porções",
        name: "Batata frita",
        description: "Porção de batata frita crocante.",
        price: 18.9,
      },
      {
        id: "hamburgueria-refri",
        category: "Bebidas",
        name: "Refrigerante lata",
        description: "Lata 350ml.",
        price: 6.5,
      },
    ],
  },
  {
    id: "pizzaria",
    title: "Pizzaria",
    description: "Pizzas, bordas, bebidas e combos.",
    products: [
      {
        id: "pizzaria-mussarela",
        category: "Pizzas",
        name: "Pizza de Mussarela",
        description: "Molho, mussarela, tomate e orégano.",
        price: 49.9,
      },
      {
        id: "pizzaria-calabresa",
        category: "Pizzas",
        name: "Pizza de Calabresa",
        description: "Molho, mussarela, calabresa, cebola e orégano.",
        price: 54.9,
      },
      {
        id: "pizzaria-frango",
        category: "Pizzas",
        name: "Pizza de Frango com Catupiry",
        description: "Molho, mussarela, frango, catupiry e orégano.",
        price: 59.9,
      },
      {
        id: "pizzaria-borda",
        category: "Adicionais",
        name: "Borda recheada",
        description: "Borda recheada com catupiry.",
        price: 8.9,
      },
      {
        id: "pizzaria-refri",
        category: "Bebidas",
        name: "Refrigerante 2L",
        description: "Garrafa 2 litros.",
        price: 13.9,
      },
    ],
  },
  {
    id: "lanchonete",
    title: "Lanchonete",
    description: "Lanches, salgados, sucos e refrigerantes.",
    products: [
      {
        id: "lanchonete-misto",
        category: "Lanches",
        name: "Misto quente",
        description: "Pão de forma, presunto e queijo.",
        price: 9.9,
      },
      {
        id: "lanchonete-xsalada",
        category: "Lanches",
        name: "X-Salada",
        description: "Pão, hambúrguer, queijo, alface, tomate e molho.",
        price: 19.9,
      },
      {
        id: "lanchonete-coxinha",
        category: "Salgados",
        name: "Coxinha",
        description: "Coxinha de frango tradicional.",
        price: 7.5,
      },
      {
        id: "lanchonete-suco",
        category: "Bebidas",
        name: "Suco natural",
        description: "Suco natural da fruta.",
        price: 8.9,
      },
      {
        id: "lanchonete-refri",
        category: "Bebidas",
        name: "Refrigerante lata",
        description: "Lata 350ml.",
        price: 6.5,
      },
    ],
  },
  {
    id: "bar",
    title: "Bar / Petiscaria",
    description: "Porções, bebidas, petiscos e atendimento em mesa.",
    products: [
      {
        id: "bar-batata",
        category: "Porções",
        name: "Batata frita",
        description: "Porção de batata frita crocante.",
        price: 24.9,
      },
      {
        id: "bar-frango",
        category: "Porções",
        name: "Frango a passarinho",
        description: "Porção de frango temperado e frito.",
        price: 39.9,
      },
      {
        id: "bar-mandioca",
        category: "Porções",
        name: "Mandioca frita",
        description: "Porção de mandioca frita.",
        price: 22.9,
      },
      {
        id: "bar-refri",
        category: "Bebidas",
        name: "Refrigerante lata",
        description: "Lata 350ml.",
        price: 6.5,
      },
      {
        id: "bar-agua",
        category: "Bebidas",
        name: "Água mineral",
        description: "Garrafa 500ml.",
        price: 4.5,
      },
    ],
  },
  {
    id: "acai",
    title: "Açaí / Sorveteria",
    description: "Açaí, sorvetes, adicionais e bebidas.",
    products: [
      {
        id: "acai-300",
        category: "Açaí",
        name: "Açaí 300ml",
        description: "Açaí no copo com até 2 adicionais.",
        price: 15.9,
      },
      {
        id: "acai-500",
        category: "Açaí",
        name: "Açaí 500ml",
        description: "Açaí no copo com até 3 adicionais.",
        price: 22.9,
      },
      {
        id: "acai-banana",
        category: "Adicionais",
        name: "Banana",
        description: "Adicional de banana.",
        price: 2.5,
      },
      {
        id: "acai-leite",
        category: "Adicionais",
        name: "Leite em pó",
        description: "Adicional de leite em pó.",
        price: 3.5,
      },
      {
        id: "acai-agua",
        category: "Bebidas",
        name: "Água mineral",
        description: "Garrafa 500ml.",
        price: 4.5,
      },
    ],
  },
  {
    id: "cafeteria",
    title: "Cafeteria",
    description: "Cafés, bebidas quentes, salgados e doces.",
    products: [
      {
        id: "cafeteria-expresso",
        category: "Cafés",
        name: "Café expresso",
        description: "Café expresso tradicional.",
        price: 5.9,
      },
      {
        id: "cafeteria-cappuccino",
        category: "Cafés",
        name: "Cappuccino",
        description: "Cappuccino cremoso.",
        price: 9.9,
      },
      {
        id: "cafeteria-pao-queijo",
        category: "Salgados",
        name: "Pão de queijo",
        description: "Pão de queijo tradicional.",
        price: 6.9,
      },
      {
        id: "cafeteria-bolo",
        category: "Doces",
        name: "Bolo de chocolate",
        description: "Fatia de bolo de chocolate.",
        price: 11.9,
      },
      {
        id: "cafeteria-suco",
        category: "Bebidas",
        name: "Suco natural",
        description: "Suco natural da fruta.",
        price: 8.9,
      },
    ],
  },
  {
    id: "outro",
    title: "Outro",
    description: "Comece com categorias e produtos básicos.",
    products: [
      {
        id: "outro-produto-1",
        category: "Produtos",
        name: "Produto exemplo",
        description: "Produto inicial para editar depois.",
        price: 19.9,
      },
      {
        id: "outro-produto-2",
        category: "Produtos",
        name: "Produto especial",
        description: "Produto inicial para editar depois.",
        price: 29.9,
      },
      {
        id: "outro-bebida",
        category: "Bebidas",
        name: "Bebida exemplo",
        description: "Bebida inicial para editar depois.",
        price: 6.9,
      },
    ],
  },
];

const profileOptions: ProfileOption[] = [
  {
    id: "tables",
    title: "Atendo mesas/comandas",
    description: "Usa mesas, comandas e fechamento de conta.",
  },
  {
    id: "waiter",
    title: "Tenho garçom mobile",
    description: "Lançamento de pedidos pelo celular ou tablet.",
  },
  {
    id: "pickup",
    title: "Trabalho com retirada",
    description: "Cliente faz pedido e retira no balcão.",
  },
  {
    id: "delivery",
    title: "Faço delivery",
    description: "Pedidos com endereço, frete e tempo estimado.",
  },
  {
    id: "kitchen",
    title: "Uso tela de cozinha",
    description: "Pedidos passam pela cozinha/KDS.",
  },
  {
    id: "stock",
    title: "Quero controlar estoque",
    description: "Baixa automática por ficha técnica.",
  },
];

const stepLabels = [
  "Dados do negócio",
  "Tipo de estabelecimento",
  "Perfil do negócio",
  "Produtos iniciais",
  "Pronto",
];

export default function OnboardingPage() {
  const supabase = createClient();
  const router = useRouter();

  const [companyId, setCompanyId] = useState<string | null>(null);
  const [step, setStep] = useState(1);

  const [companyName, setCompanyName] = useState("");
  const [tablesCount, setTablesCount] = useState(8);
  const [whatsapp, setWhatsapp] = useState("");
  const [address, setAddress] = useState("");
  const [openingTime, setOpeningTime] = useState("18:00");
  const [closingTime, setClosingTime] = useState("23:00");
  const [serviceFeePercent, setServiceFeePercent] = useState("10");

  const [businessType, setBusinessType] =
    useState<BusinessType>("restaurante");
  const [selectedProfileOptions, setSelectedProfileOptions] = useState<
    string[]
  >(["tables", "pickup", "kitchen"]);

  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [finishing, setFinishing] = useState(false);

  const currentTemplate = useMemo(() => {
    return (
      businessTemplates.find((template) => template.id === businessType) ||
      businessTemplates[0]
    );
  }, [businessType]);

  const selectedProducts = useMemo(() => {
    return currentTemplate.products.filter((product) =>
      selectedProductIds.includes(product.id)
    );
  }, [currentTemplate, selectedProductIds]);

  function normalizeSlug(value: string) {
    return value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function generateSlug(value: string) {
    const baseSlug = normalizeSlug(value || "minha-loja");
    const randomSuffix = Math.random().toString(36).slice(2, 7);

    return `${baseSlug || "minha-loja"}-${randomSuffix}`;
  }

  function getUserDisplayName(user: {
  email?: string;
  user_metadata?: {
    name?: string;
    full_name?: string;
    preferred_username?: string;
  };
}) {
  return (
    user.user_metadata?.name ||
    user.user_metadata?.full_name ||
    user.user_metadata?.preferred_username ||
    user.email?.split("@")[0] ||
    "Usuário"
  );
}

async function createInitialCompanyForUser(user: {
  id: string;
  email?: string;
  user_metadata?: {
    name?: string;
    full_name?: string;
    preferred_username?: string;
  };
}) {
  const trialEndsAt = new Date();
  trialEndsAt.setDate(trialEndsAt.getDate() + 10);

  const { data: companyData, error: companyError } = await supabase
    .from("companies")
    .insert({
      name: "Minha Loja",
      slug: generateSlug("minha-loja"),
      brand_color: "#f97316",
      menu_theme: "light",
      menu_layout: "list",
      plan_type: "basic",
      subscription_status: "trialing",
      trial_starts_at: new Date().toISOString(),
      trial_ends_at: trialEndsAt.toISOString(),
      onboarding_completed: false,
      onboarding_step: 1,
    })
    .select("id")
    .single();

  if (companyError) {
    throw new Error(companyError.message);
  }

  const displayName = getUserDisplayName(user);

  const { error: profileError } = await supabase.from("profiles").upsert({
    id: user.id,
    company_id: companyData.id,
    name: displayName,
    email: user.email || "",
    role: "owner",
  });

  if (profileError) {
    throw new Error(profileError.message);
  }

  return companyData.id as string;
  }

  function formatMoney(value: number) {
    return Number(value || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }

  function toggleProfileOption(optionId: string) {
    setSelectedProfileOptions((currentOptions) => {
      if (currentOptions.includes(optionId)) {
        return currentOptions.filter((item) => item !== optionId);
      }

      return [...currentOptions, optionId];
    });
  }

  function toggleProduct(productId: string) {
    setSelectedProductIds((currentIds) => {
      if (currentIds.includes(productId)) {
        return currentIds.filter((item) => item !== productId);
      }

      return [...currentIds, productId];
    });
  }

  function selectAllTemplateProducts() {
    setSelectedProductIds(currentTemplate.products.map((product) => product.id));
  }

  function clearTemplateProducts() {
    setSelectedProductIds([]);
  }

  function nextStep() {
    if (step === 1) {
      if (!companyName.trim()) {
        toast.warning("Informe o nome do estabelecimento.");
        return;
      }

      if (tablesCount < 0) {
        toast.warning("Informe uma quantidade válida de mesas.");
        return;
      }

      if (!openingTime || !closingTime) {
        toast.warning("Informe o horário de abertura e fechamento.");
        return;
      }
    }

    if (step === 2 && !businessType) {
      toast.warning("Selecione o tipo de estabelecimento.");
      return;
    }

    if (step === 3 && selectedProfileOptions.length === 0) {
      toast.warning("Selecione pelo menos uma opção do perfil do negócio.");
      return;
    }

    if (step === 4 && selectedProductIds.length === 0) {
      toast.warning("Selecione pelo menos um produto inicial.");
      return;
    }

    setStep((currentStep) => Math.min(currentStep + 1, 5));
  }

  function previousStep() {
    setStep((currentStep) => Math.max(currentStep - 1, 1));
  }

  async function loadOnboardingData() {
    setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login?redirectTo=/onboarding");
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

    let currentCompanyId = profileData?.[0]?.company_id || null;

    try {
      if (!currentCompanyId) {
        currentCompanyId = await createInitialCompanyForUser({
          id: user.id,
          email: user.email || "",
          user_metadata: user.user_metadata,
        });
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Não foi possível criar a empresa inicial.";

      toast.error(message);
      setLoading(false);
      return;
    }

    const { data: companyData, error: companyError } = await supabase
      .from("companies")
      .select(
        `
        id,
        name,
        whatsapp,
        address,
        opening_time,
        closing_time,
        onboarding_completed,
        onboarding_step,
        business_type,
        business_profile,
        tables_count,
        service_fee_percent
      `
      )
      .eq("id", currentCompanyId)
      .limit(1);

    if (companyError) {
      toast.error(companyError.message);
      setLoading(false);
      return;
    }

    const currentCompany = companyData?.[0];

    if (!currentCompany) {
      toast.error("Empresa não encontrada.");
      setLoading(false);
      return;
    }

    if (currentCompany.onboarding_completed) {
      router.replace("/dashboard");
      return;
    }

    setCompanyId(currentCompany.id);
    setCompanyName(
      currentCompany.name && currentCompany.name !== "Minha Loja"
        ? currentCompany.name
        : ""
    );
    setWhatsapp(currentCompany.whatsapp || "");
    setAddress(currentCompany.address || "");
    setOpeningTime(currentCompany.opening_time?.slice(0, 5) || "18:00");
    setClosingTime(currentCompany.closing_time?.slice(0, 5) || "23:00");
    setTablesCount(Number(currentCompany.tables_count || 8));
    setServiceFeePercent(String(currentCompany.service_fee_percent ?? 10));

    if (currentCompany.business_type) {
      setBusinessType(currentCompany.business_type as BusinessType);
    }

    if (currentCompany.business_profile) {
      try {
        const parsedProfile = JSON.parse(currentCompany.business_profile);

        if (Array.isArray(parsedProfile)) {
          setSelectedProfileOptions(parsedProfile);
        }
      } catch {
        setSelectedProfileOptions(["tables", "pickup", "kitchen"]);
      }
    }

    const selectedTemplate =
      businessTemplates.find(
        (template) => template.id === currentCompany.business_type
      ) || businessTemplates[0];

    setSelectedProductIds(selectedTemplate.products.map((product) => product.id));

    setStep(Number(currentCompany.onboarding_step || 1));
    setLoading(false);
  }

  async function createInitialTables(currentCompanyId: string) {
    if (tablesCount <= 0) return;

    const { data: existingTables, error: existingTablesError } = await supabase
      .from("tables")
      .select("number")
      .eq("company_id", currentCompanyId);

    if (existingTablesError) {
      throw new Error(existingTablesError.message);
    }

    const existingNumbers = new Set(
      (existingTables || []).map((table) => String(table.number))
    );

    const tablesToInsert = Array.from({ length: tablesCount })
      .map((_, index) => String(index + 1))
      .filter((number) => !existingNumbers.has(number))
      .map((number) => ({
        company_id: currentCompanyId,
        number,
        name: `Mesa ${number}`,
        seats: 4,
        status: "available",
        active: true,
      }));

    if (tablesToInsert.length === 0) return;

    const { error } = await supabase.from("tables").insert(tablesToInsert);

    if (error) {
      throw new Error(error.message);
    }
  }

  async function createInitialMenu(currentCompanyId: string) {
    if (selectedProducts.length === 0) return;

    const uniqueCategoryNames = Array.from(
      new Set(selectedProducts.map((product) => product.category))
    );

    const { error: categoryInsertError } = await supabase
      .from("categories")
      .upsert(
        uniqueCategoryNames.map((categoryName, index) => ({
          company_id: currentCompanyId,
          name: categoryName,
          active: true,
          sort_order: index,
        })),
        {
          onConflict: "company_id,name",
          ignoreDuplicates: true,
        }
      );

    if (categoryInsertError) {
      throw new Error(categoryInsertError.message);
    }

    const { data: categoriesData, error: categoriesError } = await supabase
      .from("categories")
      .select("id, name")
      .eq("company_id", currentCompanyId)
      .in("name", uniqueCategoryNames);

    if (categoriesError) {
      throw new Error(categoriesError.message);
    }

    const categoryMap = new Map(
      (categoriesData || []).map((category) => [category.name, category.id])
    );

    const productsToInsert = selectedProducts.map((product) => ({
      company_id: currentCompanyId,
      category_id: categoryMap.get(product.category) || null,
      name: product.name,
      description: product.description,
      price: product.price,
      active: true,
      send_to_kitchen: true,
    }));

    const { error: productsError } = await supabase
      .from("products")
      .insert(productsToInsert);

    if (productsError) {
      throw new Error(productsError.message);
    }
  }

  async function handleFinishOnboarding() {
    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    if (!companyName.trim()) {
      toast.warning("Informe o nome do estabelecimento.");
      setStep(1);
      return;
    }

    setFinishing(true);

    try {
      const formattedServiceFee = Number(
        serviceFeePercent.replace(",", ".").trim() || 0
      );

      const { error: companyError } = await supabase
        .from("companies")
        .update({
          name: companyName.trim(),
          slug: generateSlug(companyName),
          whatsapp: whatsapp.trim() || null,
          address: address.trim() || null,
          opening_time: openingTime,
          closing_time: closingTime,
          business_type: businessType,
          business_profile: JSON.stringify(selectedProfileOptions),
          tables_count: tablesCount,
          service_fee_percent: Number.isNaN(formattedServiceFee)
            ? 0
            : formattedServiceFee,
          onboarding_completed: true,
          onboarding_completed_at: new Date().toISOString(),
          onboarding_step: 5,
          updated_at: new Date().toISOString(),
        })
        .eq("id", companyId);

      if (companyError) {
        throw new Error(companyError.message);
      }

      await createInitialTables(companyId);
      await createInitialMenu(companyId);

      toast.success("Loja configurada com sucesso!");

      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Não foi possível finalizar o onboarding.";

      toast.error(message);
      setFinishing(false);
    }
  }

  async function saveCurrentStep(nextStepValue: number) {
    if (!companyId) return;

    await supabase
      .from("companies")
      .update({
        onboarding_step: nextStepValue,
        updated_at: new Date().toISOString(),
      })
      .eq("id", companyId);
  }

  useEffect(() => {
    loadOnboardingData();
  }, []);

  useEffect(() => {
    if (!companyId) return;

    saveCurrentStep(step);
  }, [step, companyId]);

  useEffect(() => {
    const template = businessTemplates.find(
      (currentTemplate) => currentTemplate.id === businessType
    );

    if (!template) return;

    setSelectedProductIds(template.products.map((product) => product.id));
  }, [businessType]);

  const progress = (step / 5) * 100;

  if (loading) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-neutral-100 px-4 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(249,115,22,0.18),transparent_32%),radial-gradient(circle_at_80%_0%,rgba(251,146,60,0.12),transparent_28%)]" />

        <div className="relative text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-white shadow-xl shadow-orange-500/10 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
            <Loader2 className="h-6 w-6 animate-spin text-orange-500" />
          </div>

          <p className="mt-5 text-sm font-medium text-neutral-500 dark:text-neutral-400">
            Carregando configuração inicial...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-neutral-100 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_10%_10%,rgba(249,115,22,0.18),transparent_30%),radial-gradient(circle_at_90%_0%,rgba(251,146,60,0.16),transparent_26%),radial-gradient(circle_at_50%_100%,rgba(249,115,22,0.10),transparent_34%)]" />

      <div className="pointer-events-none absolute left-1/2 top-20 h-72 w-72 -translate-x-1/2 rounded-full bg-orange-500/10 blur-3xl" />

      <header className="relative z-10 border-b border-white/70 bg-white/75 backdrop-blur-2xl dark:border-neutral-800/70 dark:bg-neutral-950/75">
        <div className="mx-auto flex min-h-16 w-full max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <MenuziLogo size="md" />

            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Configuração inicial
                </p>

                <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  {Math.round(progress)}% concluído
                </p>
              </div>

              <span className="inline-flex items-center gap-2 rounded-full bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700 ring-1 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20">
                <Sparkles className="h-3.5 w-3.5" />
                Etapa {step}/5
              </span>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-neutral-500 dark:text-neutral-400">
              <span>{stepLabels[step - 1]}</span>
              <span>{Math.round(progress)}%</span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-neutral-200/80 dark:bg-neutral-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-orange-400 via-orange-500 to-orange-600 shadow-lg shadow-orange-500/30 transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      </header>

      <section className="relative z-10 mx-auto grid min-h-[calc(100vh-96px)] w-full max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[340px_1fr] lg:px-8">
        <aside className="h-fit rounded-[2rem] border border-white/70 bg-white/80 p-5 shadow-xl shadow-neutral-950/5 backdrop-blur-2xl dark:border-neutral-800/80 dark:bg-neutral-900/80 dark:shadow-black/20">
          <div className="rounded-3xl bg-gradient-to-br from-neutral-950 to-neutral-800 p-5 text-white shadow-xl shadow-orange-500/10 dark:from-neutral-900 dark:to-neutral-950">
            <div className="inline-flex rounded-2xl bg-orange-500/15 p-3 ring-1 ring-orange-400/20">
              <Trophy className="h-6 w-6 text-orange-300" />
            </div>

            <h1 className="mt-4 text-2xl font-bold tracking-tight">
              Vamos configurar sua loja
            </h1>

            <p className="mt-2 text-sm leading-6 text-white/60">
              Ao final, o Menuzi cria uma base pronta com mesas, cardápio e
              operação inicial.
            </p>

            <div className="mt-5 rounded-2xl bg-white/10 p-4 ring-1 ring-white/10">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-white/60">Progresso</p>
                <p className="text-xs font-bold text-orange-300">
                  {Math.round(progress)}%
                </p>
              </div>

              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-orange-400 transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {stepLabels.map((label, index) => {
              const itemStep = index + 1;
              const isActive = itemStep === step;
              const isDone = itemStep < step;

              return (
                <div
                  key={label}
                  className={`group flex items-center gap-3 rounded-2xl border p-3 transition-all duration-300 ${
                    isActive
                      ? "scale-[1.01] border-orange-200 bg-orange-50 shadow-lg shadow-orange-500/10 dark:border-orange-500/20 dark:bg-orange-500/10"
                      : isDone
                        ? "border-green-200 bg-green-50 dark:border-green-500/20 dark:bg-green-500/10"
                        : "border-neutral-200 bg-white/70 hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950/70 dark:hover:bg-neutral-900"
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl text-xs font-bold transition ${
                      isDone
                        ? "bg-green-500 text-white shadow-lg shadow-green-500/20"
                        : isActive
                          ? "bg-orange-500 text-white shadow-lg shadow-orange-500/25"
                          : "bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
                    }`}
                  >
                    {isDone ? <Check className="h-4 w-4" /> : itemStep}
                  </div>

                  <div className="min-w-0">
                    <p
                      className={`truncate text-sm font-semibold ${
                        isActive
                          ? "text-orange-700 dark:text-orange-400"
                          : isDone
                            ? "text-green-700 dark:text-green-400"
                            : "text-neutral-700 dark:text-neutral-300"
                      }`}
                    >
                      {label}
                    </p>

                    <p className="text-xs text-neutral-400">
                      {isDone
                        ? "Concluída"
                        : isActive
                          ? "Em andamento"
                          : "Pendente"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        <div className="overflow-hidden rounded-[2rem] border border-white/70 bg-white/85 shadow-xl shadow-neutral-950/5 backdrop-blur-2xl dark:border-neutral-800/80 dark:bg-neutral-900/85 dark:shadow-black/20">
          <div className="border-b border-neutral-200/80 bg-white/70 px-5 py-4 dark:border-neutral-800 dark:bg-neutral-950/40 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-600 dark:text-orange-400">
                  Etapa {step} de 5
                </p>

                <h2 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
                  {stepLabels[step - 1]}
                </h2>
              </div>

              <div className="rounded-full bg-neutral-100 px-4 py-2 text-xs font-semibold text-neutral-500 ring-1 ring-neutral-200 dark:bg-neutral-950 dark:text-neutral-400 dark:ring-neutral-800">
                {Math.round(progress)}% concluído
              </div>
            </div>
          </div>

          <div
            key={step}
            className="animate-in fade-in slide-in-from-bottom-3 duration-500 p-5 sm:p-8"
          >
            {step === 1 && (
              <div>
                <div className="mb-6 rounded-3xl border border-orange-200 bg-gradient-to-br from-orange-50 to-white p-5 dark:border-orange-500/20 dark:from-orange-500/10 dark:to-neutral-950">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-3xl bg-orange-500 text-white shadow-lg shadow-orange-500/25">
                      <Building2 className="h-7 w-7" />
                    </div>

                    <div>
                      <h3 className="text-xl font-bold">
                        Dados do negócio
                      </h3>

                      <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                        Essas informações aparecem no painel, cardápio público,
                        recibos e operação de mesas.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Nome do estabelecimento
                    </label>

                    <input
                      type="text"
                      value={companyName}
                      onChange={(event) => setCompanyName(event.target.value)}
                      placeholder="Ex: Restaurante Sabor Mineiro"
                      className="h-12 w-full rounded-2xl border border-neutral-300 bg-white px-4 text-sm outline-none transition placeholder:text-neutral-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 dark:border-neutral-700 dark:bg-neutral-950 dark:placeholder:text-neutral-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Número de mesas
                    </label>

                    <div className="flex h-12 items-center rounded-2xl border border-neutral-300 bg-white px-2 transition focus-within:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950">
                      <button
                        type="button"
                        onClick={() =>
                          setTablesCount((currentValue) =>
                            Math.max(currentValue - 1, 0)
                          )
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-neutral-500 transition hover:bg-neutral-100 dark:hover:bg-neutral-800"
                      >
                        <Minus className="h-4 w-4" />
                      </button>

                      <input
                        type="number"
                        min={0}
                        value={tablesCount}
                        onChange={(event) =>
                          setTablesCount(Number(event.target.value || 0))
                        }
                        className="w-full bg-transparent text-center text-sm font-bold outline-none"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setTablesCount((currentValue) => currentValue + 1)
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-neutral-500 transition hover:bg-neutral-100 dark:hover:bg-neutral-800"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      WhatsApp
                    </label>

                    <input
                      type="text"
                      value={whatsapp}
                      onChange={(event) => setWhatsapp(event.target.value)}
                      placeholder="Ex: 31999999999"
                      className="h-12 w-full rounded-2xl border border-neutral-300 bg-white px-4 text-sm outline-none transition placeholder:text-neutral-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 dark:border-neutral-700 dark:bg-neutral-950 dark:placeholder:text-neutral-500"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Endereço
                    </label>

                    <input
                      type="text"
                      value={address}
                      onChange={(event) => setAddress(event.target.value)}
                      placeholder="Rua, número, bairro, cidade"
                      className="h-12 w-full rounded-2xl border border-neutral-300 bg-white px-4 text-sm outline-none transition placeholder:text-neutral-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 dark:border-neutral-700 dark:bg-neutral-950 dark:placeholder:text-neutral-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Abertura
                    </label>

                    <input
                      type="time"
                      value={openingTime}
                      onChange={(event) => setOpeningTime(event.target.value)}
                      className="h-12 w-full rounded-2xl border border-neutral-300 bg-white px-4 text-sm outline-none transition focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 dark:border-neutral-700 dark:bg-neutral-950"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Fechamento
                    </label>

                    <input
                      type="time"
                      value={closingTime}
                      onChange={(event) => setClosingTime(event.target.value)}
                      className="h-12 w-full rounded-2xl border border-neutral-300 bg-white px-4 text-sm outline-none transition focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 dark:border-neutral-700 dark:bg-neutral-950"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Taxa de serviço / gorjeta (%)
                    </label>

                    <input
                      type="text"
                      value={serviceFeePercent}
                      onChange={(event) =>
                        setServiceFeePercent(event.target.value)
                      }
                      placeholder="Ex: 10"
                      className="h-12 w-full rounded-2xl border border-neutral-300 bg-white px-4 text-sm outline-none transition placeholder:text-neutral-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 dark:border-neutral-700 dark:bg-neutral-950 dark:placeholder:text-neutral-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <div className="mb-6 rounded-3xl border border-orange-200 bg-gradient-to-br from-orange-50 to-white p-5 dark:border-orange-500/20 dark:from-orange-500/10 dark:to-neutral-950">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-3xl bg-orange-500 text-white shadow-lg shadow-orange-500/25">
                      <Store className="h-7 w-7" />
                    </div>

                    <div>
                      <h3 className="text-xl font-bold">
                        Tipo de estabelecimento
                      </h3>

                      <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                        Vamos usar essa escolha para sugerir categorias e
                        produtos iniciais para seu nicho.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  {businessTemplates.map((template) => {
                    const isSelected = businessType === template.id;

                    return (
                      <button
                        key={template.id}
                        type="button"
                        onClick={() => setBusinessType(template.id)}
                        className={`group rounded-3xl border p-5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl ${
                          isSelected
                            ? "border-orange-300 bg-orange-50 shadow-lg shadow-orange-500/10 ring-2 ring-orange-500/10 dark:border-orange-500/30 dark:bg-orange-500/10"
                            : "border-neutral-200 bg-white hover:border-orange-200 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-orange-500/20"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p
                              className={`font-bold ${
                                isSelected
                                  ? "text-orange-700 dark:text-orange-400"
                                  : "text-neutral-950 dark:text-neutral-50"
                              }`}
                            >
                              {template.title}
                            </p>

                            <p className="mt-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                              {template.description}
                            </p>
                          </div>

                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border transition ${
                              isSelected
                                ? "border-orange-500 bg-orange-500 text-white"
                                : "border-neutral-300 bg-white text-transparent dark:border-neutral-700 dark:bg-neutral-900"
                            }`}
                          >
                            <Check className="h-4 w-4" />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <div className="mb-6 rounded-3xl border border-orange-200 bg-gradient-to-br from-orange-50 to-white p-5 dark:border-orange-500/20 dark:from-orange-500/10 dark:to-neutral-950">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-3xl bg-orange-500 text-white shadow-lg shadow-orange-500/25">
                      <Utensils className="h-7 w-7" />
                    </div>

                    <div>
                      <h3 className="text-xl font-bold">
                        Perfil do negócio
                      </h3>

                      <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                        Selecione como sua operação funciona para o Menuzi
                        entender melhor sua rotina.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  {profileOptions.map((option) => {
                    const isSelected = selectedProfileOptions.includes(
                      option.id
                    );

                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => toggleProfileOption(option.id)}
                        className={`group rounded-3xl border p-5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl ${
                          isSelected
                            ? "border-orange-300 bg-orange-50 shadow-lg shadow-orange-500/10 dark:border-orange-500/30 dark:bg-orange-500/10"
                            : "border-neutral-200 bg-white hover:border-orange-200 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-orange-500/20"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p
                              className={`font-bold ${
                                isSelected
                                  ? "text-orange-700 dark:text-orange-400"
                                  : "text-neutral-950 dark:text-neutral-50"
                              }`}
                            >
                              {option.title}
                            </p>

                            <p className="mt-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                              {option.description}
                            </p>
                          </div>

                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border transition ${
                              isSelected
                                ? "border-orange-500 bg-orange-500 text-white"
                                : "border-neutral-300 bg-white text-transparent dark:border-neutral-700 dark:bg-neutral-900"
                            }`}
                          >
                            <Check className="h-4 w-4" />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 4 && (
              <div>
                <div className="mb-6 rounded-3xl border border-orange-200 bg-gradient-to-br from-orange-50 to-white p-5 dark:border-orange-500/20 dark:from-orange-500/10 dark:to-neutral-950">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-3xl bg-orange-500 text-white shadow-lg shadow-orange-500/25">
                      <Sparkles className="h-7 w-7" />
                    </div>

                    <div>
                      <h3 className="text-xl font-bold">
                        Produtos iniciais
                      </h3>

                      <p className="mt-1 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                        Escolha os produtos modelo que deseja criar agora. Você
                        poderá editar tudo depois.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                  <div>
                    <p className="text-sm font-bold">
                      Modelo: {currentTemplate.title}
                    </p>

                    <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                      {selectedProducts.length} de{" "}
                      {currentTemplate.products.length} produto(s)
                      selecionado(s)
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={selectAllTemplateProducts}
                      className="inline-flex h-9 items-center rounded-xl bg-orange-500 px-3 text-xs font-semibold text-white transition hover:bg-orange-600"
                    >
                      Selecionar todos
                    </button>

                    <button
                      type="button"
                      onClick={clearTemplateProducts}
                      className="inline-flex h-9 items-center rounded-xl border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    >
                      Limpar
                    </button>
                  </div>
                </div>

                <div className="grid gap-3">
                  {currentTemplate.products.map((product) => {
                    const isSelected = selectedProductIds.includes(product.id);

                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => toggleProduct(product.id)}
                        className={`group rounded-3xl border p-5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl ${
                          isSelected
                            ? "border-orange-300 bg-orange-50 shadow-lg shadow-orange-500/10 dark:border-orange-500/30 dark:bg-orange-500/10"
                            : "border-neutral-200 bg-white hover:border-orange-200 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-orange-500/20"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p
                                className={`font-bold ${
                                  isSelected
                                    ? "text-orange-700 dark:text-orange-400"
                                    : "text-neutral-950 dark:text-neutral-50"
                                }`}
                              >
                                {product.name}
                              </p>

                              <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-neutral-500 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-neutral-800">
                                {product.category}
                              </span>
                            </div>

                            <p className="mt-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                              {product.description}
                            </p>
                          </div>

                          <div className="text-right">
                            <p className="font-bold text-orange-600 dark:text-orange-400">
                              {formatMoney(product.price)}
                            </p>

                            <div
                              className={`ml-auto mt-2 flex h-7 w-7 items-center justify-center rounded-xl border ${
                                isSelected
                                  ? "border-orange-500 bg-orange-500 text-white"
                                  : "border-neutral-300 bg-white text-transparent dark:border-neutral-700 dark:bg-neutral-900"
                              }`}
                            >
                              <Check className="h-4 w-4" />
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 5 && (
              <div>
                <div className="mx-auto max-w-2xl text-center">
                  <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[2rem] bg-green-50 shadow-xl shadow-green-500/10 ring-1 ring-green-200 dark:bg-green-500/10 dark:ring-green-500/20">
                    <CheckCircle2 className="h-10 w-10 text-green-600 dark:text-green-400" />
                  </div>

                  <h2 className="mt-6 text-3xl font-bold tracking-tight sm:text-4xl">
                    Tudo pronto para começar
                  </h2>

                  <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                    Vamos criar sua estrutura inicial com loja, mesas e cardápio
                    modelo. Depois você poderá editar tudo pelo painel.
                  </p>
                </div>

                <div className="mt-8 grid gap-4 md:grid-cols-2">
                  <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950">
                    <div className="flex items-center gap-2 text-sm font-bold">
                      <Store className="h-4 w-4 text-orange-500" />
                      Loja
                    </div>

                    <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                      {companyName || "Nome não informado"}
                    </p>
                  </div>

                  <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950">
                    <div className="flex items-center gap-2 text-sm font-bold">
                      <Table2 className="h-4 w-4 text-orange-500" />
                      Mesas
                    </div>

                    <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                      {tablesCount} mesa(s) serão criadas.
                    </p>
                  </div>

                  <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950">
                    <div className="flex items-center gap-2 text-sm font-bold">
                      <Clock className="h-4 w-4 text-orange-500" />
                      Horário
                    </div>

                    <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                      {openingTime} às {closingTime}
                    </p>
                  </div>

                  <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950">
                    <div className="flex items-center gap-2 text-sm font-bold">
                      <Utensils className="h-4 w-4 text-orange-500" />
                      Cardápio inicial
                    </div>

                    <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                      {selectedProducts.length} produto(s) serão criados.
                    </p>
                  </div>

                  {address && (
                    <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950 md:col-span-2">
                      <div className="flex items-center gap-2 text-sm font-bold">
                        <MapPin className="h-4 w-4 text-orange-500" />
                        Endereço
                      </div>

                      <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                        {address}
                      </p>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleFinishOnboarding}
                  disabled={finishing}
                  className="mt-8 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-bold text-white shadow-xl shadow-orange-500/25 transition hover:-translate-y-0.5 hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {finishing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Finalizando configuração...
                    </>
                  ) : (
                    <>
                      Entrar no painel
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-neutral-200/80 bg-white/70 px-5 py-5 dark:border-neutral-800 dark:bg-neutral-950/40 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <button
              type="button"
              onClick={previousStep}
              disabled={step === 1 || finishing}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <ChevronLeft className="h-4 w-4" />
              Voltar
            </button>

            {step < 5 ? (
              <button
                type="button"
                onClick={nextStep}
                disabled={finishing}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:-translate-y-0.5 hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Continuar
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => router.replace("/dashboard")}
                disabled={finishing}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <X className="h-4 w-4" />
                Sair
              </button>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}