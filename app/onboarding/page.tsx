"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Loader2,
  Minus,
  Plus,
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
  "Cardápio inicial",
  "Pronto",
];

const stepDescriptions = [
  "Configure o básico da operação. Poucos campos, só o necessário para começar.",
  "Escolha o nicho para o Menuzi sugerir uma estrutura inicial mais próxima da sua loja.",
  "Informe como a operação funciona para liberar os módulos certos no painel.",
  "Use produtos modelo para acelerar ou comece do zero com seu cardápio real.",
  "Revise tudo e entre no painel com a loja pronta para ser ajustada.",
];

const kitchenIgnoredCategories = [
  "bebidas",
  "adicionais",
  "complementos",
  "opcoes",
];

const kitchenIgnoredProductWords = [
  "agua",
  "refrigerante",
  "suco",
  "bebida",
  "banana",
  "leite em po",
  "borda recheada",
];

function normalizeTemplateText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function shouldSendTemplateProductToKitchen(product: TemplateProduct) {
  const category = normalizeTemplateText(product.category);
  const name = normalizeTemplateText(product.name);

  if (kitchenIgnoredCategories.includes(category)) {
    return false;
  }

  return !kitchenIgnoredProductWords.some((word) => name.includes(word));
}

function getProductSetupSummary(selectedCount: number) {
  if (selectedCount === 0) {
    return "Nenhum produto modelo será criado. Você poderá cadastrar seu cardápio do zero pelo painel.";
  }

  if (selectedCount === 1) {
    return "1 produto modelo será criado para você editar depois.";
  }

  return `${selectedCount} produtos modelo serão criados para você editar depois.`;
}


export default function OnboardingPage() {
  const supabase = useMemo(() => createClient(), []);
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
  const [showProductTemplate, setShowProductTemplate] = useState(false);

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

  const ensureCompanyForCurrentUser = useCallback(async () => {
    const response = await fetch("/api/onboarding/ensure-company", {
      method: "POST",
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Empresa não cadastrada.");
    }

    if (!result.companyId) {
      throw new Error("Empresa não cadastrada.");
    }

    return result.companyId as string;
  }, []);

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

  function handleBusinessTypeChange(nextBusinessType: BusinessType) {
    setBusinessType(nextBusinessType);
    setSelectedProductIds([]);
    setShowProductTemplate(false);
  }

  function selectAllTemplateProducts() {
    setShowProductTemplate(true);
    setSelectedProductIds(currentTemplate.products.map((product) => product.id));
  }

  function clearTemplateProducts() {
    setShowProductTemplate(false);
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

    setStep((currentStep) => Math.min(currentStep + 1, 5));
  }

  function previousStep() {
    setStep((currentStep) => Math.max(currentStep - 1, 1));
  }

  const loadOnboardingData = useCallback(async () => {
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
        currentCompanyId = await ensureCompanyForCurrentUser();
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

    setSelectedProductIds([]);

    setStep(Number(currentCompany.onboarding_step || 1));
    setLoading(false);
  }, [ensureCompanyForCurrentUser, router, supabase]);


  async function createInitialTables(currentCompanyId: string) {
    if (!selectedProfileOptions.includes("tables") || tablesCount <= 0) return;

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

    const { data: existingProducts, error: existingProductsError } =
      await supabase
        .from("products")
        .select("name, category_id")
        .eq("company_id", currentCompanyId);

    if (existingProductsError) {
      throw new Error(existingProductsError.message);
    }

    const existingProductKeys = new Set(
      (existingProducts || []).map((product) => {
        return `${product.category_id || "sem-categoria"}::${normalizeTemplateText(
          product.name || ""
        )}`;
      })
    );

    const productsToInsert = selectedProducts
      .filter((product) => {
        const categoryId = categoryMap.get(product.category) || null;
        const productKey = `${categoryId || "sem-categoria"}::${normalizeTemplateText(
          product.name
        )}`;

        return !existingProductKeys.has(productKey);
      })
      .map((product) => {
        const categoryId = categoryMap.get(product.category) || null;

        return {
          company_id: currentCompanyId,
          category_id: categoryId,
          name: product.name,
          description: product.description,
          price: product.price,
          active: true,
          send_to_kitchen: shouldSendTemplateProductToKitchen(product),
        };
      });

    if (productsToInsert.length === 0) return;

    const { error: productsError } = await supabase
      .from("products")
      .insert(productsToInsert);

    if (productsError) {
      throw new Error(productsError.message);
    }
  }

  async function handleFinishOnboarding() {
    let activeCompanyId = companyId;

    if (!activeCompanyId) {
      try {
        activeCompanyId = await ensureCompanyForCurrentUser();
        setCompanyId(activeCompanyId);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Empresa não encontrada.";

        toast.error(message);
        return;
      }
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
          tables_count: selectedProfileOptions.includes("tables")
            ? tablesCount
            : 0,
          service_fee_percent: Number.isNaN(formattedServiceFee)
            ? 0
            : formattedServiceFee,
          onboarding_completed: true,
          onboarding_completed_at: new Date().toISOString(),
          onboarding_step: 5,
          updated_at: new Date().toISOString(),
        })
        .eq("id", activeCompanyId);

      if (companyError) {
        throw new Error(companyError.message);
      }

      await createInitialTables(activeCompanyId);
      await createInitialMenu(activeCompanyId);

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

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      toast.error(error.message);
      return;
    }

    router.replace("/login");
    router.refresh();
  }



  const saveCurrentStep = useCallback(
    async (nextStepValue: number) => {
      if (!companyId) return;

      await supabase
        .from("companies")
        .update({
          onboarding_step: nextStepValue,
          updated_at: new Date().toISOString(),
        })
        .eq("id", companyId);
    },
    [companyId, supabase]
  );

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadOnboardingData();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadOnboardingData]);

  useEffect(() => {
    if (!companyId) return;

    const timeoutId = window.setTimeout(() => {
      void saveCurrentStep(step);
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [step, companyId, saveCurrentStep]);

  const progress = (step / 5) * 100;

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <Loader2 className="h-5 w-5 animate-spin text-orange-500" />
          </div>

          <p className="mt-4 text-sm font-medium text-neutral-500 dark:text-neutral-400">
            Carregando configuração inicial...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf9f7] text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur-xl dark:border-neutral-800 dark:bg-neutral-950/95 lg:hidden">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <MenuziLogo size="md" />

          <div className="hidden items-center gap-3 sm:flex">
            <div className="text-right">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                Onboarding
              </p>

              <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                Etapa {step} de 5
              </p>
            </div>

            <div className="h-2 w-32 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
              <div
                className="h-full rounded-full bg-orange-500 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      </header>

      <div className="grid w-full gap-5 px-4 py-5 pb-28 sm:px-6 lg:min-h-[calc(100vh-64px)] lg:grid-cols-[320px_1fr] lg:gap-0 lg:px-0 lg:py-0 lg:pb-0">
        <aside className="hidden border-r border-white/5 bg-[radial-gradient(circle_at_0%_100%,rgba(34,197,94,0.18),transparent_30%),radial-gradient(circle_at_100%_0%,rgba(249,115,22,0.16),transparent_24%),linear-gradient(180deg,#090909_0%,#020202_100%)] px-7 py-8 text-white lg:flex lg:min-h-screen lg:flex-col">
          <div>
            <div className="[&_img]:brightness-0 [&_img]:invert [&_svg]:text-white [&_svg_*]:!fill-white [&_svg_*]:!stroke-white [&_*]:!text-white">
              <MenuziLogo size="md" />
            </div>

            <p className="mt-8 text-xs font-bold uppercase tracking-[0.22em] text-orange-300">
              Onboarding
            </p>

            <p className="mt-2 max-w-[220px] text-sm leading-6 text-white/55">
              Configure o essencial para começar.
            </p>
          </div>

          <nav className="mt-10 flex-1">
            <div className="relative space-y-1">
              <div className="absolute bottom-6 left-[18px] top-6 w-px bg-white/10" />

              {stepLabels.map((label, index) => {
                const itemStep = index + 1;
                const isActive = itemStep === step;
                const isDone = itemStep < step;

                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setStep(itemStep)}
                    className="relative z-10 flex w-full items-center gap-4 rounded-2xl py-3 text-left transition"
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition ${
                        isActive
                          ? "border-white bg-white text-neutral-950 shadow-lg shadow-white/10"
                          : isDone
                            ? "border-orange-400 bg-orange-500 text-white"
                            : "border-white/15 bg-white/5 text-white/35"
                      }`}
                    >
                      {isDone ? <Check className="h-4 w-4" /> : itemStep}
                    </span>

                    <span className="min-w-0">
                      <span
                        className={`block truncate text-sm font-semibold ${
                          isActive
                            ? "text-white"
                            : isDone
                              ? "text-white/80"
                              : "text-white/30"
                        }`}
                      >
                        {label}
                      </span>

                      <span
                        className={`mt-0.5 block text-xs ${
                          isActive
                            ? "text-white/55"
                            : isDone
                              ? "text-white/45"
                              : "text-white/20"
                        }`}
                      >
                        {isDone
                          ? "Concluído"
                          : isActive
                            ? "Em andamento"
                            : "Pendente"}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="rounded-3xl border border-white/10 bg-white/[0.07] p-5 shadow-2xl shadow-black/25 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-white">
                Configuração inicial
              </p>

              <p className="text-xs font-bold text-orange-300">
                {step}/5
              </p>
            </div>

            <p className="mt-2 text-xs leading-5 text-white/40">
              {Math.round(progress)}% concluído
            </p>

            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-orange-400 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </aside>

        <section className="mx-auto flex w-full max-w-3xl flex-col px-0 lg:justify-center lg:px-8 lg:py-10">
          <div className="mb-6 px-1 lg:px-0">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-500">
                  Onboarding · {step} de 5
                </p>

                <h1 className="mt-2 text-2xl font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
                  {stepLabels[step - 1]}
                </h1>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                  {stepDescriptions[step - 1]}
                </p>
              </div>

              <span className="inline-flex w-fit rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-semibold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                {Math.round(progress)}%
              </span>
            </div>
          </div>

          <div
            key={step}
            className="animate-in fade-in slide-in-from-bottom-2 rounded-[1.75rem] border border-neutral-200 bg-white p-5 shadow-sm duration-300 dark:border-neutral-800 dark:bg-neutral-900 sm:p-7"
          >
            {step === 1 && (
              <div className="space-y-6">
                <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950">
                  <h2 className="text-lg font-semibold">
                    Informações básicas
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                    Preencha apenas o necessário para identificar e iniciar a operação.
                  </p>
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

                  {selectedProfileOptions.includes("tables") && (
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
                  )}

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
              <div className="grid gap-3 md:grid-cols-2">
                {businessTemplates.map((template) => {
                  const isSelected = businessType === template.id;

                  return (
                    <button
                      key={template.id}
                      type="button"
                      onClick={() => handleBusinessTypeChange(template.id)}
                      className={`rounded-2xl border p-5 text-left transition hover:-translate-y-0.5 hover:shadow-sm ${
                        isSelected
                          ? "border-orange-300 bg-orange-50 text-neutral-950 ring-2 ring-orange-500/10 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-neutral-50"
                          : "border-neutral-200 bg-white text-neutral-950 hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50 dark:hover:border-neutral-700"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p
                            className={`font-semibold ${
                              isSelected
                                ? "text-orange-700 dark:text-orange-300"
                                : "text-neutral-950 dark:text-neutral-50"
                            }`}
                          >
                            {template.title}
                          </p>

                          <p
                            className={`mt-2 text-sm leading-6 ${
                              isSelected
                                ? "text-neutral-700 dark:text-neutral-300"
                                : "text-neutral-500 dark:text-neutral-400"
                            }`}
                          >
                            {template.description}
                          </p>
                        </div>

                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border ${
                            isSelected
                              ? "border-orange-500 bg-orange-500 text-white"
                              : "border-neutral-300 bg-white text-transparent dark:border-neutral-700 dark:bg-neutral-900"
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {step === 3 && (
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
                      className={`rounded-2xl border p-5 text-left transition hover:-translate-y-0.5 hover:shadow-sm ${
                        isSelected
                          ? "border-orange-300 bg-orange-50 text-neutral-950 ring-2 ring-orange-500/10 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-neutral-50"
                          : "border-neutral-200 bg-white text-neutral-950 hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50 dark:hover:border-neutral-700"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p
                            className={`font-semibold ${
                              isSelected
                                ? "text-orange-700 dark:text-orange-300"
                                : "text-neutral-950 dark:text-neutral-50"
                            }`}
                          >
                            {option.title}
                          </p>

                          <p
                            className={`mt-2 text-sm leading-6 ${
                              isSelected
                                ? "text-neutral-700 dark:text-neutral-300"
                                : "text-neutral-500 dark:text-neutral-400"
                            }`}
                          >
                            {option.description}
                          </p>
                        </div>

                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border ${
                            isSelected
                              ? "border-orange-500 bg-orange-500 text-white"
                              : "border-neutral-300 bg-white text-transparent dark:border-neutral-700 dark:bg-neutral-900"
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-lg font-semibold">
                        Comece do seu jeito
                      </h2>

                      <p className="mt-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                        Você pode entrar no painel sem produtos e cadastrar seu cardápio real depois.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={clearTemplateProducts}
                      className={`inline-flex h-10 items-center justify-center rounded-2xl px-4 text-sm font-semibold transition ${
                        selectedProductIds.length === 0
                          ? "bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                          : "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                      }`}
                    >
                      Começar do zero
                    </button>
                  </div>
                </div>

                <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
                  <button
                    type="button"
                    onClick={() =>
                      setShowProductTemplate((currentValue) => !currentValue)
                    }
                    className="flex w-full items-center justify-between gap-4 p-5 text-left transition hover:bg-neutral-50 dark:hover:bg-neutral-900"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        Usar modelo sugerido pelo Menuzi
                      </p>

                      <p className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                        {selectedProducts.length > 0
                          ? `${selectedProducts.length} produto(s) selecionado(s) no modelo ${currentTemplate.title}.`
                          : `Opcional: abrir sugestões para ${currentTemplate.title}.`}
                      </p>
                    </div>

                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-neutral-400 transition ${
                        showProductTemplate ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {showProductTemplate && (
                    <div className="border-t border-neutral-200 p-5 dark:border-neutral-800">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold">
                            Modelo: {currentTemplate.title}
                          </p>

                          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                            Selecione todos ou escolha apenas os produtos que deseja criar.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={selectAllTemplateProducts}
                          className="inline-flex h-10 items-center rounded-2xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                        >
                          Selecionar todos
                        </button>
                      </div>

                      <div className="grid gap-3">
                        {currentTemplate.products.map((product) => {
                          const isSelected = selectedProductIds.includes(product.id);
                          const goesToKitchen =
                            shouldSendTemplateProductToKitchen(product);

                          return (
                            <button
                              key={product.id}
                              type="button"
                              onClick={() => toggleProduct(product.id)}
                              className={`rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-sm ${
                                isSelected
                                  ? "border-orange-300 bg-orange-50 text-neutral-950 ring-2 ring-orange-500/10 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-neutral-50"
                                  : "border-neutral-200 bg-white text-neutral-950 hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50 dark:hover:border-neutral-700"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-4">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p
                                      className={`font-semibold ${
                                        isSelected
                                          ? "text-orange-700 dark:text-orange-300"
                                          : "text-neutral-950 dark:text-neutral-50"
                                      }`}
                                    >
                                      {product.name}
                                    </p>

                                    <span className="rounded-full bg-neutral-100 px-2 py-1 text-[11px] font-medium text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
                                      {product.category}
                                    </span>

                                    <span
                                      className={`rounded-full px-2 py-1 text-[11px] font-medium ${
                                        goesToKitchen
                                          ? "bg-orange-100 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300"
                                          : "bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400"
                                      }`}
                                    >
                                      {goesToKitchen ? "Vai para cozinha" : "Item pronto"}
                                    </span>
                                  </div>

                                  <p
                                    className={`mt-2 text-sm leading-6 ${
                                      isSelected
                                        ? "text-neutral-700 dark:text-neutral-300"
                                        : "text-neutral-500 dark:text-neutral-400"
                                    }`}
                                  >
                                    {product.description}
                                  </p>
                                </div>

                                <div className="shrink-0 text-right">
                                  <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                                    {formatMoney(product.price)}
                                  </p>

                                  <span
                                    className={`ml-auto mt-2 flex h-7 w-7 items-center justify-center rounded-xl border ${
                                      isSelected
                                        ? "border-orange-500 bg-orange-500 text-white"
                                        : "border-neutral-300 bg-white text-transparent dark:border-neutral-700 dark:bg-neutral-900"
                                    }`}
                                  >
                                    <Check className="h-4 w-4" />
                                  </span>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {selectedProductIds.length === 0 && (
                  <p className="text-center text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                    Nenhum produto modelo será criado. Você poderá montar seu cardápio pelo painel.
                  </p>
                )}
              </div>
            )}

            {step === 5 && (
              <div className="mx-auto max-w-3xl">
                <div className="text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-green-50 text-green-600 ring-1 ring-green-200 dark:bg-green-500/10 dark:text-green-300 dark:ring-green-500/20">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>

                  <h2 className="mt-5 text-3xl font-semibold tracking-tight">
                    Pronto para entrar no painel
                  </h2>

                  <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                    Vamos salvar suas configurações iniciais. Depois você pode ajustar tudo com calma.
                  </p>
                </div>

                <div className="mt-8 grid gap-3 md:grid-cols-2">
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                      Loja
                    </p>

                    <p className="mt-1 font-semibold">
                      {companyName || "Nome não informado"}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                      Mesas
                    </p>

                    <p className="mt-1 font-semibold">
                      {selectedProfileOptions.includes("tables")
                        ? `${tablesCount} mesa(s)`
                        : "Não serão criadas"}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                      Horário
                    </p>

                    <p className="mt-1 font-semibold">
                      {openingTime} às {closingTime}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                      Cardápio inicial
                    </p>

                    <p className="mt-1 font-semibold">
                      {selectedProducts.length > 0
                        ? `${selectedProducts.length} produto(s) modelo`
                        : "Começar do zero"}
                    </p>
                  </div>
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
                      Finalizando...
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

          <div className="mx-auto hidden w-full max-w-3xl items-center justify-between gap-3 px-4 pb-8 pt-5 sm:flex sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={previousStep}
              disabled={step === 1 || finishing}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 shadow-sm transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <ChevronLeft className="h-4 w-4" />
              Voltar
            </button>

            {step < 5 ? (
              <button
                type="button"
                onClick={nextStep}
                disabled={finishing}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 text-sm font-semibold text-white shadow-sm shadow-orange-500/15 transition hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Continuar
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={finishing}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 shadow-sm transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <X className="h-4 w-4" />
                Sair
              </button>
            )}
          </div>
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-neutral-200 bg-white/95 px-4 py-3 shadow-2xl shadow-neutral-950/10 backdrop-blur-xl dark:border-neutral-800 dark:bg-neutral-950/95 sm:hidden">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Etapa {step} de 5
            </p>

            <p className="text-sm font-semibold">
              {stepLabels[step - 1]}
            </p>
          </div>

          <span className="text-xs font-bold text-orange-500">
            {Math.round(progress)}%
          </span>
        </div>

        <div className="mb-3 h-2 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
          <div
            className="h-full rounded-full bg-orange-500 transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={previousStep}
            disabled={step === 1 || finishing}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300"
          >
            Voltar
          </button>

          {step < 5 ? (
            <button
              type="button"
              onClick={nextStep}
              disabled={finishing}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60"
            >
              Continuar
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinishOnboarding}
              disabled={finishing}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60"
            >
              {finishing ? "Finalizando..." : "Entrar"}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
