"use client";

import Link from "next/link";
import { QRCodeCanvas } from "qrcode.react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  CalendarDays,
  Check,
  ChefHat,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  ImageIcon,
  Layers3,
  PackagePlus,
  Pencil,
  Plus,
  PlusCircle,
  QrCode,
  Search,
  Settings2,
  Star,
  Tags,
  Trash2,
  Upload,
  X,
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

type TabKey = "products" | "categories" | "addons" | "daily" | "banners" | "publish";

type Company = {
  id: string;
  name: string;
  slug: string | null;
};

type Category = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
};

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  active: boolean;
  send_to_kitchen: boolean;
  category_id: string | null;
  categories:
    | {
        id: string;
        name: string;
      }
    | {
        id: string;
        name: string;
      }[]
    | null;
};

type ProductOptionItem = {
  id: string;
  company_id: string;
  group_id: string;
  name: string;
  description: string | null;
  price_delta: number;
  active: boolean;
  sort_order: number;
};

type ProductOptionGroup = {
  id: string;
  company_id: string;
  product_id: string;
  name: string;
  description: string | null;
  min_select: number;
  max_select: number;
  required: boolean;
  active: boolean;
  sort_order: number;
  items: ProductOptionItem[];
};

type ProductDailySpecial = {
  id: string;
  company_id: string;
  product_id: string;
  day_of_week: number;
  title: string;
  description: string | null;
  active: boolean;
  sort_order: number;
  products:
    | {
        id: string;
        name: string;
        price: number;
        image_url: string | null;
        active: boolean;
      }
    | {
        id: string;
        name: string;
        price: number;
        image_url: string | null;
        active: boolean;
      }[]
    | null;
};

type PublicMenuBanner = {
  id: string;
  company_id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  badge_text: string | null;
  button_text: string | null;
  button_href: string | null;
  active: boolean;
  sort_order: number;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
};


type DraftOptionItem = {
  tempId: string;
  name: string;
  description: string;
  price: string;
};

type QuickAddonPreset = {
  id: string;
  title: string;
  description: string;
  groupName: string;
  groupDescription: string;
  minSelect: string;
  maxSelect: string;
  required: boolean;
  items: Omit<DraftOptionItem, "tempId">[];
};

const weekDays = [
  { value: 0, label: "Domingo" },
  { value: 1, label: "Segunda-feira" },
  { value: 2, label: "Terça-feira" },
  { value: 3, label: "Quarta-feira" },
  { value: 4, label: "Quinta-feira" },
  { value: 5, label: "Sexta-feira" },
  { value: 6, label: "Sábado" },
];

const quickAddonPresets: QuickAddonPreset[] = [
  {
    id: "observacoes-rapidas",
    title: "Observações rápidas",
    description: "Opções sem custo para agilizar pedidos no garçom, PDV e cardápio digital.",
    groupName: "Observações rápidas",
    groupDescription: "Marque as preferências do cliente",
    minSelect: "0",
    maxSelect: "6",
    required: false,
    items: [
      { name: "Sem cebola", description: "Preparar sem cebola", price: "0,00" },
      { name: "Sem salada", description: "Preparar sem salada", price: "0,00" },
      { name: "Sem tomate", description: "Preparar sem tomate", price: "0,00" },
      { name: "Molho à parte", description: "Enviar o molho separado", price: "0,00" },
      { name: "Maionese à parte", description: "Enviar a maionese separada", price: "0,00" },
      { name: "Bem passado", description: "Preparar bem passado", price: "0,00" },
    ],
  },
  {
    id: "acai",
    title: "Açaí / Sorveteria",
    description: "Adicionais clássicos para copos, tigelas e sobremesas.",
    groupName: "Acréscimos",
    groupDescription: "Escolha até 5 acréscimos",
    minSelect: "0",
    maxSelect: "5",
    required: false,
    items: [
      { name: "Banana", description: "Adicional de banana", price: "2,00" },
      { name: "Morango", description: "Adicional de morango", price: "4,00" },
      {
        name: "Leite em pó",
        description: "Adicional de leite em pó",
        price: "3,00",
      },
      { name: "Granola", description: "Adicional de granola", price: "2,50" },
      { name: "Paçoca", description: "Adicional de paçoca", price: "2,00" },
      {
        name: "Leite condensado",
        description: "Adicional de leite condensado",
        price: "3,00",
      },
      {
        name: "Creme de Ninho",
        description: "Adicional de creme de Ninho",
        price: "4,50",
      },
      { name: "Nutella", description: "Adicional de Nutella", price: "6,00" },
    ],
  },
  {
    id: "hamburgueria",
    title: "Hamburgueria",
    description: "Extras comuns para lanches, smashs e combos.",
    groupName: "Adicionais",
    groupDescription: "Escolha seus adicionais",
    minSelect: "0",
    maxSelect: "6",
    required: false,
    items: [
      {
        name: "Bacon extra",
        description: "Porção extra de bacon",
        price: "5,00",
      },
      {
        name: "Queijo extra",
        description: "Fatia extra de queijo",
        price: "4,00",
      },
      { name: "Ovo", description: "Ovo adicional", price: "3,00" },
      {
        name: "Hambúrguer extra",
        description: "Carne extra no lanche",
        price: "8,00",
      },
      {
        name: "Molho especial",
        description: "Porção de molho especial",
        price: "2,50",
      },
      {
        name: "Cebola caramelizada",
        description: "Adicional de cebola caramelizada",
        price: "3,50",
      },
    ],
  },
  {
    id: "restaurante",
    title: "Prato feito / Restaurante",
    description: "Extras para pratos, marmitex e refeições.",
    groupName: "Adicionais do prato",
    groupDescription: "Escolha até 3 adicionais",
    minSelect: "0",
    maxSelect: "3",
    required: false,
    items: [
      {
        name: "Bife extra",
        description: "Porção extra de bife",
        price: "8,00",
      },
      {
        name: "Frango extra",
        description: "Porção extra de frango",
        price: "7,00",
      },
      { name: "Ovo", description: "Ovo adicional", price: "3,00" },
      {
        name: "Batata frita",
        description: "Porção de batata frita",
        price: "6,00",
      },
      {
        name: "Salada extra",
        description: "Porção extra de salada",
        price: "4,00",
      },
      {
        name: "Feijão extra",
        description: "Porção extra de feijão",
        price: "3,00",
      },
    ],
  },
  {
    id: "pizzaria",
    title: "Pizzaria",
    description: "Bordas, queijos e complementos para pizzas.",
    groupName: "Adicionais da pizza",
    groupDescription: "Escolha os adicionais da pizza",
    minSelect: "0",
    maxSelect: "4",
    required: false,
    items: [
      {
        name: "Borda recheada",
        description: "Borda recheada com catupiry",
        price: "8,00",
      },
      { name: "Catupiry", description: "Adicional de catupiry", price: "6,00" },
      { name: "Cheddar", description: "Adicional de cheddar", price: "6,00" },
      { name: "Bacon", description: "Adicional de bacon", price: "7,00" },
      {
        name: "Calabresa extra",
        description: "Porção extra de calabresa",
        price: "6,00",
      },
      {
        name: "Mussarela extra",
        description: "Porção extra de mussarela",
        price: "7,00",
      },
    ],
  },
  {
    id: "bebidas",
    title: "Bebidas",
    description: "Complementos simples para sucos, cafés e bebidas.",
    groupName: "Complementos",
    groupDescription: "Escolha complementos opcionais",
    minSelect: "0",
    maxSelect: "3",
    required: false,
    items: [
      { name: "Gelo", description: "Adicionar gelo", price: "0,00" },
      { name: "Limão", description: "Adicionar limão", price: "1,00" },
      { name: "Hortelã", description: "Adicionar hortelã", price: "1,50" },
      { name: "Sem açúcar", description: "Preparar sem açúcar", price: "0,00" },
    ],
  },
];

const tabs: {
  key: TabKey;
  label: string;
  description: string;
  icon: typeof ChefHat;
}[] = [
  {
    key: "products",
    label: "Produtos",
    description: "Cadastro e lista do cardápio",
    icon: ChefHat,
  },
  {
    key: "categories",
    label: "Categorias",
    description: "Organização do cardápio",
    icon: Tags,
  },
  {
    key: "addons",
    label: "Acréscimos",
    description: "Aplicar opcionais em lote",
    icon: Layers3,
  },
  {
    key: "daily",
    label: "Prato do Dia",
    description: "Destaques por dia",
    icon: CalendarDays,
  },
  {
    key: "banners",
    label: "Banners",
    description: "Promoções do cardápio",
    icon: ImageIcon,
  },
  {
    key: "publish",
    label: "Publicação",
    description: "Link público e QR Code",
    icon: Globe2,
  },
];

export default function CardapioPage() {
  const supabase = createClient();
  const qrCodeRef = useRef<HTMLCanvasElement | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>("products");
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [baseUrl, setBaseUrl] = useState("");

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [optionGroups, setOptionGroups] = useState<ProductOptionGroup[]>([]);
  const [dailySpecials, setDailySpecials] = useState<ProductDailySpecial[]>([]);
  const [publicMenuBanners, setPublicMenuBanners] = useState<PublicMenuBanner[]>(
    [],
  );
  const [loadingPage, setLoadingPage] = useState(true);

  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const [categoryName, setCategoryName] = useState("");
  const [categoryDescription, setCategoryDescription] = useState("");

  const [productName, setProductName] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [productPrice, setProductPrice] = useState("");
  const [productCategoryId, setProductCategoryId] = useState("");
  const [productImageFile, setProductImageFile] = useState<File | null>(null);
  const [productImagePreview, setProductImagePreview] = useState("");
  const [productSendToKitchen, setProductSendToKitchen] = useState(true);

  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(
    null,
  );
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);
  const [editProductName, setEditProductName] = useState("");
  const [editProductDescription, setEditProductDescription] = useState("");
  const [editProductPrice, setEditProductPrice] = useState("");
  const [editProductCategoryId, setEditProductCategoryId] = useState("");
  const [editProductSendToKitchen, setEditProductSendToKitchen] = useState(true);

  const [productToEditImage, setProductToEditImage] = useState<Product | null>(
    null,
  );
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editImagePreview, setEditImagePreview] = useState("");

  const [productToManageOptions, setProductToManageOptions] =
    useState<Product | null>(null);
  const [optionGroupName, setOptionGroupName] = useState("");
  const [optionGroupDescription, setOptionGroupDescription] = useState("");
  const [optionGroupMinSelect, setOptionGroupMinSelect] = useState("0");
  const [optionGroupMaxSelect, setOptionGroupMaxSelect] = useState("1");
  const [optionGroupRequired, setOptionGroupRequired] = useState(false);
  const [selectedOptionGroupId, setSelectedOptionGroupId] = useState("");
  const [optionItemName, setOptionItemName] = useState("");
  const [optionItemDescription, setOptionItemDescription] = useState("");
  const [optionItemPrice, setOptionItemPrice] = useState("");

  const [batchGroupName, setBatchGroupName] = useState("Acréscimos");
  const [batchGroupDescription, setBatchGroupDescription] = useState("");
  const [batchMinSelect, setBatchMinSelect] = useState("0");
  const [batchMaxSelect, setBatchMaxSelect] = useState("5");
  const [batchRequired, setBatchRequired] = useState(false);
  const [batchSelectedProductIds, setBatchSelectedProductIds] = useState<
    string[]
  >([]);
  const [batchItems, setBatchItems] = useState<DraftOptionItem[]>([
    {
      tempId: crypto.randomUUID(),
      name: "Banana",
      description: "",
      price: "2,00",
    },
    {
      tempId: crypto.randomUUID(),
      name: "Leite em pó",
      description: "",
      price: "3,00",
    },
    {
      tempId: crypto.randomUUID(),
      name: "Granola",
      description: "",
      price: "2,50",
    },
  ]);

  const [uploadingProduct, setUploadingProduct] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [savingImage, setSavingImage] = useState(false);
  const [removingImage, setRemovingImage] = useState(false);
  const [savingOptionGroup, setSavingOptionGroup] = useState(false);
  const [savingOptionItem, setSavingOptionItem] = useState(false);
  const [applyingBatchOptions, setApplyingBatchOptions] = useState(false);
  const [selectedQuickPresetId, setSelectedQuickPresetId] = useState("observacoes-rapidas");
  const [quickCategoryId, setQuickCategoryId] = useState("all");

  const [dailyDayOfWeek, setDailyDayOfWeek] = useState("5");
  const [dailyProductId, setDailyProductId] = useState("");
  const [dailyTitle, setDailyTitle] = useState("Prato do Dia");
  const [dailyDescription, setDailyDescription] = useState("");
  const [savingDailySpecial, setSavingDailySpecial] = useState(false);
  const [deletingDailySpecialId, setDeletingDailySpecialId] = useState<string | null>(null);

  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bannerTitle, setBannerTitle] = useState("");
  const [bannerDescription, setBannerDescription] = useState("");
  const [bannerImageUrl, setBannerImageUrl] = useState("");
  const [bannerBadgeText, setBannerBadgeText] = useState("Promoção");
  const [bannerButtonText, setBannerButtonText] = useState("");
  const [bannerButtonHref, setBannerButtonHref] = useState("");
  const [bannerSortOrder, setBannerSortOrder] = useState("0");
  const [bannerStartsAt, setBannerStartsAt] = useState("");
  const [bannerEndsAt, setBannerEndsAt] = useState("");
  const [bannerActive, setBannerActive] = useState(true);
  const [savingBanner, setSavingBanner] = useState(false);
  const [deletingBannerId, setDeletingBannerId] = useState<string | null>(null);

  const publicMenuUrl = useMemo(() => {
    if (!company?.slug || !baseUrl) return "";
    return `${baseUrl}/cardapio/${company.slug}`;
  }, [company?.slug, baseUrl]);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch =
        product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (product.description || "")
          .toLowerCase()
          .includes(searchTerm.toLowerCase());

      const matchesCategory =
        categoryFilter === "all" || product.category_id === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [products, searchTerm, categoryFilter]);

  const productOptionCountMap = useMemo(() => {
    return optionGroups.reduce<Record<string, number>>((acc, group) => {
      acc[group.product_id] = (acc[group.product_id] || 0) + group.items.length;
      return acc;
    }, {});
  }, [optionGroups]);

  const selectedProductOptionGroups = useMemo(() => {
    if (!productToManageOptions) return [];

    return optionGroups.filter(
      (group) => group.product_id === productToManageOptions.id,
    );
  }, [optionGroups, productToManageOptions]);

  async function loadInitialData() {
    setLoadingPage(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoadingPage(false);
      return;
    }

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .limit(1);

    if (profileError) {
      toast.error(profileError.message);
      setLoadingPage(false);
      return;
    }

    const currentCompanyId = profileData?.[0]?.company_id;

    if (!currentCompanyId) {
      toast.error("Empresa não encontrada.");
      setLoadingPage(false);
      return;
    }

    setCompanyId(currentCompanyId);

    await Promise.all([
      getCompany(currentCompanyId),
      getCategories(currentCompanyId),
      getProducts(currentCompanyId),
      getOptionGroups(currentCompanyId),
      getDailySpecials(currentCompanyId),
      getPublicMenuBanners(currentCompanyId),
    ]);

    setLoadingPage(false);
  }

  async function getCompany(currentCompanyId: string) {
    const { data, error } = await supabase
      .from("companies")
      .select("id, name, slug")
      .eq("id", currentCompanyId)
      .limit(1);

    if (error) {
      toast.error(error.message);
      return;
    }

    setCompany(data?.[0] || null);
  }

  async function getCategories(currentCompanyId: string) {
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, description, active")
      .eq("company_id", currentCompanyId)
      .eq("active", true)
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(error.message);
      return;
    }

    setCategories(data || []);
  }

  async function getProducts(currentCompanyId: string) {
    const { data, error } = await supabase
      .from("products")
      .select(
        `
        id,
        name,
        description,
        price,
        image_url,
        active,
        send_to_kitchen,
        category_id,
        categories (
          id,
          name
        )
      `,
      )
      .eq("company_id", currentCompanyId)
      .eq("active", true)
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(error.message);
      return;
    }

    setProducts((data || []) as unknown as Product[]);
  }

  async function getOptionGroups(currentCompanyId: string) {
    const { data: groupsData, error: groupsError } = await supabase
      .from("product_option_groups")
      .select(
        "id, company_id, product_id, name, description, min_select, max_select, required, active, sort_order",
      )
      .eq("company_id", currentCompanyId)
      .eq("active", true)
      .order("sort_order", { ascending: true });

    if (groupsError) {
      toast.error(groupsError.message);
      return;
    }

    const groupIds = (groupsData || []).map((group) => group.id);

    let itemsData: ProductOptionItem[] = [];

    if (groupIds.length > 0) {
      const { data, error } = await supabase
        .from("product_option_items")
        .select(
          "id, company_id, group_id, name, description, price_delta, active, sort_order",
        )
        .eq("company_id", currentCompanyId)
        .eq("active", true)
        .in("group_id", groupIds)
        .order("sort_order", { ascending: true });

      if (error) {
        toast.error(error.message);
        return;
      }

      itemsData = (data || []) as ProductOptionItem[];
    }

    const groupsWithItems = (groupsData || []).map((group) => ({
      ...group,
      items: itemsData.filter((item) => item.group_id === group.id),
    })) as ProductOptionGroup[];

    setOptionGroups(groupsWithItems);
  }


  async function getDailySpecials(currentCompanyId: string) {
    const { data, error } = await supabase
      .from("product_daily_specials")
      .select(
        `
        id,
        company_id,
        product_id,
        day_of_week,
        title,
        description,
        active,
        sort_order,
        products:product_id (
          id,
          name,
          price,
          image_url,
          active
        )
      `,
      )
      .eq("company_id", currentCompanyId)
      .eq("active", true)
      .order("day_of_week", { ascending: true });

    if (error) {
      toast.error(error.message);
      return;
    }

    setDailySpecials((data || []) as unknown as ProductDailySpecial[]);
  }



  async function getPublicMenuBanners(currentCompanyId: string) {
    const { data, error } = await supabase
      .from("public_menu_banners")
      .select(
        "id, company_id, title, description, image_url, badge_text, button_text, button_href, active, sort_order, starts_at, ends_at, created_at",
      )
      .eq("company_id", currentCompanyId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      const errorMessage = error.message.toLowerCase();

      if (
        errorMessage.includes("public_menu_banners") ||
        errorMessage.includes("schema cache") ||
        errorMessage.includes("does not exist")
      ) {
        setPublicMenuBanners([]);
        return;
      }

      toast.error(error.message);
      return;
    }

    setPublicMenuBanners((data || []) as PublicMenuBanner[]);
  }



  function normalizeFileName(fileName: string) {
    return fileName
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9.]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function validateImageFile(file: File) {
    const validTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!validTypes.includes(file.type)) {
      toast.warning("Envie uma imagem JPG, PNG ou WEBP.");
      return false;
    }

    const maxSizeInMB = 3;
    const maxSizeInBytes = maxSizeInMB * 1024 * 1024;

    if (file.size > maxSizeInBytes) {
      toast.warning(`A imagem deve ter no máximo ${maxSizeInMB}MB.`);
      return false;
    }

    return true;
  }

  async function uploadProductImage(file: File) {
    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return null;
    }

    const fileExtension = file.name.split(".").pop() || "jpg";
    const normalizedName = normalizeFileName(file.name);
    const filePath = `${companyId}/${crypto.randomUUID()}-${
      normalizedName || `produto.${fileExtension}`
    }`;

    const { error } = await supabase.storage
      .from("product-images")
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (error) {
      toast.error(error.message);
      return null;
    }

    const { data } = supabase.storage
      .from("product-images")
      .getPublicUrl(filePath);

    return data.publicUrl;
  }

  function getStoragePathFromPublicUrl(publicUrl: string | null) {
    if (!publicUrl) return null;

    const marker = "/product-images/";
    if (!publicUrl.includes(marker)) return null;

    return decodeURIComponent(publicUrl.split(marker)[1]);
  }

  async function deleteProductImageFromStorage(imageUrl: string | null) {
    const imagePath = getStoragePathFromPublicUrl(imageUrl);
    if (!imagePath) return;

    await supabase.storage.from("product-images").remove([imagePath]);
  }

  function handleProductImageChange(file: File | null) {
    if (!file) return;
    if (!validateImageFile(file)) return;

    setProductImageFile(file);
    setProductImagePreview(URL.createObjectURL(file));
  }

  function handleEditImageChange(file: File | null) {
    if (!file) return;
    if (!validateImageFile(file)) return;

    setEditImageFile(file);
    setEditImagePreview(URL.createObjectURL(file));
  }

  function clearProductForm() {
    setProductName("");
    setProductDescription("");
    setProductPrice("");
    setProductCategoryId("");
    setProductImageFile(null);
    setProductImagePreview("");
    setProductSendToKitchen(true);
  }

  function openEditImageModal(product: Product) {
    setProductToEditImage(product);
    setEditImageFile(null);
    setEditImagePreview(product.image_url || "");
  }

  function closeEditImageModal() {
    setProductToEditImage(null);
    setEditImageFile(null);
    setEditImagePreview("");
  }

  function openEditProductModal(product: Product) {
    setProductToEdit(product);
    setEditProductName(product.name || "");
    setEditProductDescription(product.description || "");
    setEditProductPrice(
      Number(product.price || 0).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    );
    setEditProductCategoryId(product.category_id || "");
    setEditProductSendToKitchen(product.send_to_kitchen ?? true);
  }

  function closeEditProductModal() {
    setProductToEdit(null);
    setEditProductName("");
    setEditProductDescription("");
    setEditProductPrice("");
    setEditProductCategoryId("");
    setEditProductSendToKitchen(true);
  }

  function openManageOptionsModal(product: Product) {
    setProductToManageOptions(product);
    setOptionGroupName("Acréscimos");
    setOptionGroupDescription("");
    setOptionGroupMinSelect("0");
    setOptionGroupMaxSelect("1");
    setOptionGroupRequired(false);
    setSelectedOptionGroupId("");
    setOptionItemName("");
    setOptionItemDescription("");
    setOptionItemPrice("");
  }

  function closeManageOptionsModal() {
    setProductToManageOptions(null);
  }

  function formatMoney(value: number | string | null | undefined) {
    return Number(value || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }

  function parseMoney(value: string) {
    return Number(value.replace("R$", "").replace(".", "").replace(",", "."));
  }

  function getCategoryName(product: Product) {
    if (!product.categories) return "Sem categoria";

    if (Array.isArray(product.categories)) {
      return product.categories[0]?.name || "Sem categoria";
    }

    return product.categories.name || "Sem categoria";
  }

  function getProductsCountByCategory(categoryId: string) {
    return products.filter((product) => product.category_id === categoryId)
      .length;
  }

  function getWeekDayLabel(dayOfWeek: number | string) {
    const day = weekDays.find(
      (currentDay) => currentDay.value === Number(dayOfWeek),
    );

    return day?.label || "Dia não definido";
  }

  function getDailySpecialProductName(special: ProductDailySpecial) {
    if (!special.products) return "Produto não encontrado";

    if (Array.isArray(special.products)) {
      return special.products[0]?.name || "Produto não encontrado";
    }

    return special.products.name || "Produto não encontrado";
  }

  function getDailySpecialProductPrice(special: ProductDailySpecial) {
    if (!special.products) return 0;

    if (Array.isArray(special.products)) {
      return Number(special.products[0]?.price || 0);
    }

    return Number(special.products.price || 0);
  }

  function toggleBatchProduct(productId: string) {
    setQuickCategoryId("custom");
    setBatchSelectedProductIds((currentIds) => {
      if (currentIds.includes(productId)) {
        return currentIds.filter((id) => id !== productId);
      }

      return [...currentIds, productId];
    });
  }

  function selectProductsByCategory(categoryId: string) {
    const productIds = products
      .filter((product) => product.category_id === categoryId)
      .map((product) => product.id);

    setBatchSelectedProductIds(productIds);
  }

  function addBatchItem() {
    setBatchItems((currentItems) => [
      ...currentItems,
      {
        tempId: crypto.randomUUID(),
        name: "",
        description: "",
        price: "0,00",
      },
    ]);
  }

  function updateBatchItem(
    tempId: string,
    field: keyof Omit<DraftOptionItem, "tempId">,
    value: string,
  ) {
    setBatchItems((currentItems) =>
      currentItems.map((item) =>
        item.tempId === tempId ? { ...item, [field]: value } : item,
      ),
    );
  }

  function removeBatchItem(tempId: string) {
    setBatchItems((currentItems) =>
      currentItems.filter((item) => item.tempId !== tempId),
    );
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    const formattedName = categoryName.trim();

    if (!formattedName) {
      toast.warning("Informe o nome da categoria.");
      return;
    }

    const { error } = await supabase.from("categories").insert({
      company_id: companyId,
      name: formattedName,
      description: categoryDescription.trim() || null,
      active: true,
    });

    if (error) {
      toast.error(error.message);
      return;
    }

    setCategoryName("");
    setCategoryDescription("");

    toast.success("Categoria cadastrada com sucesso!");
    await getCategories(companyId);
  }

  async function handleCreateProduct(e: FormEvent) {
    e.preventDefault();

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    if (!productCategoryId) {
      toast.warning("Selecione uma categoria.");
      return;
    }

    const formattedPrice = parseMoney(productPrice);

    if (Number.isNaN(formattedPrice) || formattedPrice <= 0) {
      toast.warning("Informe um preço válido.");
      return;
    }

    setUploadingProduct(true);

    let imageUrl: string | null = null;

    if (productImageFile) {
      imageUrl = await uploadProductImage(productImageFile);

      if (!imageUrl) {
        setUploadingProduct(false);
        return;
      }
    }

    const { error } = await supabase.from("products").insert({
      company_id: companyId,
      category_id: productCategoryId,
      name: productName.trim(),
      description: productDescription.trim() || null,
      price: formattedPrice,
      image_url: imageUrl,
      active: true,
      send_to_kitchen: productSendToKitchen,
    });

    if (error) {
      toast.error(error.message);
      setUploadingProduct(false);
      return;
    }

    clearProductForm();
    toast.success("Produto cadastrado com sucesso!");
    await getProducts(companyId);
    setUploadingProduct(false);
  }

  async function handleUpdateProduct(e: FormEvent) {
    e.preventDefault();

    if (!companyId || !productToEdit) {
      toast.error("Produto não encontrado.");
      return;
    }

    if (!editProductName.trim()) {
      toast.warning("Informe o nome do produto.");
      return;
    }

    if (!editProductCategoryId) {
      toast.warning("Selecione uma categoria.");
      return;
    }

    const formattedPrice = parseMoney(editProductPrice);

    if (Number.isNaN(formattedPrice) || formattedPrice <= 0) {
      toast.warning("Informe um preço válido.");
      return;
    }

    setSavingProduct(true);

    const { error } = await supabase
      .from("products")
      .update({
        category_id: editProductCategoryId,
        name: editProductName.trim(),
        description: editProductDescription.trim() || null,
        price: formattedPrice,
        send_to_kitchen: editProductSendToKitchen,
      })
      .eq("id", productToEdit.id)
      .eq("company_id", companyId);

    if (error) {
      toast.error(error.message);
      setSavingProduct(false);
      return;
    }

    toast.success("Produto atualizado com sucesso!");
    closeEditProductModal();
    await getProducts(companyId);
    setSavingProduct(false);
  }

  async function handleUpdateProductImage() {
    if (!companyId || !productToEditImage || !editImageFile) {
      toast.warning("Selecione uma nova imagem.");
      return;
    }

    setSavingImage(true);

    const newImageUrl = await uploadProductImage(editImageFile);

    if (!newImageUrl) {
      setSavingImage(false);
      return;
    }

    const oldImageUrl = productToEditImage.image_url;

    const { error } = await supabase
      .from("products")
      .update({ image_url: newImageUrl })
      .eq("id", productToEditImage.id)
      .eq("company_id", companyId);

    if (error) {
      toast.error(error.message);
      setSavingImage(false);
      return;
    }

    await deleteProductImageFromStorage(oldImageUrl);

    toast.success("Imagem do produto atualizada!");
    closeEditImageModal();
    await getProducts(companyId);
    setSavingImage(false);
  }

  async function handleRemoveProductImage() {
    if (!companyId || !productToEditImage) return;

    setRemovingImage(true);

    const oldImageUrl = productToEditImage.image_url;

    const { error } = await supabase
      .from("products")
      .update({ image_url: null })
      .eq("id", productToEditImage.id)
      .eq("company_id", companyId);

    if (error) {
      toast.error(error.message);
      setRemovingImage(false);
      return;
    }

    await deleteProductImageFromStorage(oldImageUrl);

    toast.success("Imagem removida do produto.");
    closeEditImageModal();
    await getProducts(companyId);
    setRemovingImage(false);
  }

  async function handleDeleteProduct() {
    if (!companyId || !productToDelete) return;

    const { error } = await supabase
      .from("products")
      .update({ active: false })
      .eq("id", productToDelete.id)
      .eq("company_id", companyId);

    if (error) {
      toast.error(error.message);
      return;
    }

    setProductToDelete(null);
    toast.success("Produto removido do cardápio!");
    await getProducts(companyId);
  }

  async function handleToggleProductKitchen(product: Product) {
    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    const nextSendToKitchen = !product.send_to_kitchen;

    const { error } = await supabase
      .from("products")
      .update({ send_to_kitchen: nextSendToKitchen })
      .eq("id", product.id)
      .eq("company_id", companyId);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(
      nextSendToKitchen
        ? "Produto será enviado para cozinha/KDS."
        : "Produto não será enviado para cozinha/KDS.",
    );

    await getProducts(companyId);
  }

  async function handleDeleteCategory() {
    if (!companyId || !categoryToDelete) return;

    const { error: categoryError } = await supabase
      .from("categories")
      .update({ active: false })
      .eq("id", categoryToDelete.id)
      .eq("company_id", companyId);

    if (categoryError) {
      toast.error(categoryError.message);
      return;
    }

    const { error: productsError } = await supabase
      .from("products")
      .update({ active: false })
      .eq("company_id", companyId)
      .eq("category_id", categoryToDelete.id);

    if (productsError) {
      toast.error(productsError.message);
      return;
    }

    setCategoryToDelete(null);
    toast.success("Categoria removida do cardápio!");
    await getCategories(companyId);
    await getProducts(companyId);
  }

  async function handleCreateOptionGroup(e: FormEvent) {
    e.preventDefault();

    if (!companyId || !productToManageOptions) return;

    const minSelect = Number(optionGroupMinSelect || 0);
    const maxSelect = Number(optionGroupMaxSelect || 1);

    if (!optionGroupName.trim()) {
      toast.warning("Informe o nome do grupo.");
      return;
    }

    if (maxSelect < minSelect) {
      toast.warning("O máximo deve ser maior ou igual ao mínimo.");
      return;
    }

    setSavingOptionGroup(true);

    const { data, error } = await supabase
      .from("product_option_groups")
      .insert({
        company_id: companyId,
        product_id: productToManageOptions.id,
        name: optionGroupName.trim(),
        description: optionGroupDescription.trim() || null,
        min_select: minSelect,
        max_select: maxSelect,
        required: optionGroupRequired,
        active: true,
        sort_order: selectedProductOptionGroups.length,
      })
      .select("id")
      .single();

    if (error) {
      toast.error(error.message);
      setSavingOptionGroup(false);
      return;
    }

    setOptionGroupName("Acréscimos");
    setOptionGroupDescription("");
    setOptionGroupMinSelect("0");
    setOptionGroupMaxSelect("1");
    setOptionGroupRequired(false);
    setSelectedOptionGroupId(data.id);

    toast.success("Grupo criado com sucesso!");
    await getOptionGroups(companyId);
    setSavingOptionGroup(false);
  }

  async function handleCreateOptionItem(e: FormEvent) {
    e.preventDefault();

    if (!companyId || !selectedOptionGroupId) {
      toast.warning("Selecione um grupo para adicionar o item.");
      return;
    }

    const formattedPrice = parseMoney(optionItemPrice || "0");

    if (!optionItemName.trim()) {
      toast.warning("Informe o nome do acréscimo.");
      return;
    }

    if (Number.isNaN(formattedPrice) || formattedPrice < 0) {
      toast.warning("Informe um valor válido.");
      return;
    }

    const currentGroup = optionGroups.find(
      (group) => group.id === selectedOptionGroupId,
    );

    setSavingOptionItem(true);

    const { error } = await supabase.from("product_option_items").insert({
      company_id: companyId,
      group_id: selectedOptionGroupId,
      name: optionItemName.trim(),
      description: optionItemDescription.trim() || null,
      price_delta: formattedPrice,
      active: true,
      sort_order: currentGroup?.items.length || 0,
    });

    if (error) {
      toast.error(error.message);
      setSavingOptionItem(false);
      return;
    }

    setOptionItemName("");
    setOptionItemDescription("");
    setOptionItemPrice("");

    toast.success("Acréscimo criado com sucesso!");
    await getOptionGroups(companyId);
    setSavingOptionItem(false);
  }

  async function handleDeleteOptionGroup(groupId: string) {
    if (!companyId) return;

    const { error } = await supabase
      .from("product_option_groups")
      .update({ active: false })
      .eq("id", groupId)
      .eq("company_id", companyId);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Grupo removido.");
    await getOptionGroups(companyId);
  }

  async function handleDeleteOptionItem(itemId: string) {
    if (!companyId) return;

    const { error } = await supabase
      .from("product_option_items")
      .update({ active: false })
      .eq("id", itemId)
      .eq("company_id", companyId);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Acréscimo removido.");
    await getOptionGroups(companyId);
  }

  function applyQuickAddonPreset(presetId: string) {
    const preset = quickAddonPresets.find(
      (currentPreset) => currentPreset.id === presetId,
    );

    if (!preset) return;

    setSelectedQuickPresetId(preset.id);
    setBatchGroupName(preset.groupName);
    setBatchGroupDescription(preset.groupDescription);
    setBatchMinSelect(preset.minSelect);
    setBatchMaxSelect(preset.maxSelect);
    setBatchRequired(preset.required);
    setBatchItems(
      preset.items.map((item) => ({
        tempId: crypto.randomUUID(),
        name: item.name,
        description: item.description,
        price: item.price,
      })),
    );

    toast.success(`Modelo "${preset.title}" carregado.`);
  }

  function selectProductsForQuickCategory(categoryId: string) {
    setQuickCategoryId(categoryId);

    if (categoryId === "all") {
      setBatchSelectedProductIds(products.map((product) => product.id));
      return;
    }

    setBatchSelectedProductIds(
      products
        .filter((product) => product.category_id === categoryId)
        .map((product) => product.id),
    );
  }

  function clearBatchProductSelection() {
    setQuickCategoryId("custom");
    setBatchSelectedProductIds([]);
  }

  async function handleApplyBatchOptions(e: FormEvent) {
    e.preventDefault();

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    if (!batchGroupName.trim()) {
      toast.warning("Informe o nome do grupo de acréscimos.");
      return;
    }

    if (batchSelectedProductIds.length === 0) {
      toast.warning("Selecione pelo menos um produto.");
      return;
    }

    const validItems = batchItems.filter((item) => item.name.trim());

    if (validItems.length === 0) {
      toast.warning("Adicione pelo menos um acréscimo.");
      return;
    }

    const minSelect = Number(batchMinSelect || 0);
    const maxSelect = Number(batchMaxSelect || 1);

    if (maxSelect < minSelect) {
      toast.warning("O máximo deve ser maior ou igual ao mínimo.");
      return;
    }

    const hasInvalidPrice = validItems.some((item) => {
      const price = parseMoney(item.price || "0");
      return Number.isNaN(price) || price < 0;
    });

    if (hasInvalidPrice) {
      toast.warning("Existe acréscimo com valor inválido.");
      return;
    }

    setApplyingBatchOptions(true);

    const groupsToInsert = batchSelectedProductIds.map((productId, index) => ({
      company_id: companyId,
      product_id: productId,
      name: batchGroupName.trim(),
      description: batchGroupDescription.trim() || null,
      min_select: minSelect,
      max_select: maxSelect,
      required: batchRequired,
      active: true,
      sort_order: index,
    }));

    const { data: createdGroups, error: groupsError } = await supabase
      .from("product_option_groups")
      .insert(groupsToInsert)
      .select("id, product_id");

    if (groupsError) {
      toast.error(groupsError.message);
      setApplyingBatchOptions(false);
      return;
    }

    const itemsToInsert = (createdGroups || []).flatMap((group) => {
      return validItems.map((item, index) => ({
        company_id: companyId,
        group_id: group.id,
        name: item.name.trim(),
        description: item.description.trim() || null,
        price_delta: parseMoney(item.price || "0"),
        active: true,
        sort_order: index,
      }));
    });

    if (itemsToInsert.length > 0) {
      const { error: itemsError } = await supabase
        .from("product_option_items")
        .insert(itemsToInsert);

      if (itemsError) {
        toast.error(itemsError.message);
        setApplyingBatchOptions(false);
        return;
      }
    }

    toast.success("Acréscimos aplicados aos produtos selecionados!");
    setBatchSelectedProductIds([]);
    await getOptionGroups(companyId);
    setApplyingBatchOptions(false);
  }


  function formatDateTimeLocalValue(value: string | null) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    const offset = date.getTimezoneOffset();
    const localDate = new Date(date.getTime() - offset * 60 * 1000);

    return localDate.toISOString().slice(0, 16);
  }

  function clearBannerForm() {
    setEditingBannerId(null);
    setBannerTitle("");
    setBannerDescription("");
    setBannerImageUrl("");
    setBannerBadgeText("Promoção");
    setBannerButtonText("");
    setBannerButtonHref("");
    setBannerSortOrder("0");
    setBannerStartsAt("");
    setBannerEndsAt("");
    setBannerActive(true);
  }

  function handleEditBanner(banner: PublicMenuBanner) {
    setEditingBannerId(banner.id);
    setBannerTitle(banner.title);
    setBannerDescription(banner.description || "");
    setBannerImageUrl(banner.image_url || "");
    setBannerBadgeText(banner.badge_text || "Promoção");
    setBannerButtonText(banner.button_text || "");
    setBannerButtonHref(banner.button_href || "");
    setBannerSortOrder(String(banner.sort_order || 0));
    setBannerStartsAt(formatDateTimeLocalValue(banner.starts_at));
    setBannerEndsAt(formatDateTimeLocalValue(banner.ends_at));
    setBannerActive(banner.active);
    setActiveTab("banners");
  }

  async function handleSaveBanner(e: FormEvent) {
    e.preventDefault();

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    const formattedTitle = bannerTitle.trim();

    if (!formattedTitle) {
      toast.warning("Informe o título do banner.");
      return;
    }

    const formattedSortOrder = Number(bannerSortOrder || 0);

    if (Number.isNaN(formattedSortOrder)) {
      toast.warning("Informe uma ordem válida.");
      return;
    }

    setSavingBanner(true);

    const payload = {
      company_id: companyId,
      title: formattedTitle,
      description: bannerDescription.trim() || null,
      image_url: bannerImageUrl.trim() || null,
      badge_text: bannerBadgeText.trim() || null,
      button_text: bannerButtonText.trim() || null,
      button_href: bannerButtonHref.trim() || null,
      active: bannerActive,
      sort_order: formattedSortOrder,
      starts_at: bannerStartsAt ? new Date(bannerStartsAt).toISOString() : null,
      ends_at: bannerEndsAt ? new Date(bannerEndsAt).toISOString() : null,
      updated_at: new Date().toISOString(),
    };

    const query = editingBannerId
      ? supabase
          .from("public_menu_banners")
          .update(payload)
          .eq("id", editingBannerId)
          .eq("company_id", companyId)
      : supabase.from("public_menu_banners").insert(payload);

    const { error } = await query;

    if (error) {
      toast.error(error.message);
      setSavingBanner(false);
      return;
    }

    toast.success(
      editingBannerId ? "Banner atualizado com sucesso!" : "Banner cadastrado!",
    );

    clearBannerForm();
    await getPublicMenuBanners(companyId);
    setSavingBanner(false);
  }

  async function handleToggleBanner(banner: PublicMenuBanner) {
    if (!companyId) return;

    const { error } = await supabase
      .from("public_menu_banners")
      .update({
        active: !banner.active,
        updated_at: new Date().toISOString(),
      })
      .eq("id", banner.id)
      .eq("company_id", companyId);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(banner.active ? "Banner desativado." : "Banner ativado.");
    await getPublicMenuBanners(companyId);
  }

  async function handleDeleteBanner(bannerId: string) {
    if (!companyId) return;

    setDeletingBannerId(bannerId);

    const { error } = await supabase
      .from("public_menu_banners")
      .delete()
      .eq("id", bannerId)
      .eq("company_id", companyId);

    if (error) {
      toast.error(error.message);
      setDeletingBannerId(null);
      return;
    }

    toast.success("Banner removido.");
    await getPublicMenuBanners(companyId);
    setDeletingBannerId(null);
  }



  async function handleCreateDailySpecial(e: FormEvent) {
    e.preventDefault();

    if (!companyId) {
      toast.error("Empresa não encontrada.");
      return;
    }

    const formattedTitle = dailyTitle.trim() || "Prato do Dia";

    if (!dailyProductId) {
      toast.warning("Selecione um produto para o prato do dia.");
      return;
    }

    const dayOfWeek = Number(dailyDayOfWeek);

    if (Number.isNaN(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      toast.warning("Selecione um dia da semana válido.");
      return;
    }

    setSavingDailySpecial(true);

    const { error: deactivateError } = await supabase
      .from("product_daily_specials")
      .update({
        active: false,
        updated_at: new Date().toISOString(),
      })
      .eq("company_id", companyId)
      .eq("day_of_week", dayOfWeek)
      .eq("active", true);

    if (deactivateError) {
      toast.error(deactivateError.message);
      setSavingDailySpecial(false);
      return;
    }

    const { error } = await supabase.from("product_daily_specials").insert({
      company_id: companyId,
      product_id: dailyProductId,
      day_of_week: dayOfWeek,
      title: formattedTitle,
      description: dailyDescription.trim() || null,
      active: true,
      sort_order: 0,
    });

    if (error) {
      toast.error(error.message);
      setSavingDailySpecial(false);
      return;
    }

    setDailyProductId("");
    setDailyTitle("Prato do Dia");
    setDailyDescription("");

    toast.success(`${getWeekDayLabel(dayOfWeek)} configurado como prato do dia!`);
    await getDailySpecials(companyId);

    setSavingDailySpecial(false);
  }

  async function handleDeleteDailySpecial(specialId: string) {
    if (!companyId) return;

    setDeletingDailySpecialId(specialId);

    const { error } = await supabase
      .from("product_daily_specials")
      .update({
        active: false,
        updated_at: new Date().toISOString(),
      })
      .eq("id", specialId)
      .eq("company_id", companyId);

    if (error) {
      toast.error(error.message);
      setDeletingDailySpecialId(null);
      return;
    }

    toast.success("Prato do dia removido.");
    await getDailySpecials(companyId);

    setDeletingDailySpecialId(null);
  }

  async function handleCopyPublicLink() {
    if (!publicMenuUrl) {
      toast.warning("Link público ainda não disponível.");
      return;
    }

    await navigator.clipboard.writeText(publicMenuUrl);
    toast.success("Link do cardápio copiado!");
  }

  function handleDownloadQrCode() {
    if (!qrCodeRef.current || !company?.slug) {
      toast.warning("QR Code ainda não disponível.");
      return;
    }

    const canvas = qrCodeRef.current;
    const image = canvas.toDataURL("image/png");

    const link = document.createElement("a");
    link.href = image;
    link.download = `qrcode-cardapio-${company.slug}.png`;
    link.click();

    toast.success("QR Code baixado com sucesso!");
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setBaseUrl(window.location.origin);
      void loadInitialData();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, []);

  const totalAddons = optionGroups.reduce(
    (acc, group) => acc + group.items.length,
    0,
  );

  const activePublicMenuBanners = publicMenuBanners.filter(
    (banner) => banner.active,
  ).length;

  if (loadingPage) {
    return (
      <div>
        <PageHeader
          title="Cardápio"
          description="Carregando configurações do cardápio..."
        />

        <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Carregando cardápio...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Cardápio"
        description="Organize produtos, categorias, acréscimos e publicação do cardápio digital."
      />

      <div className="mb-6 grid gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Produtos ativos
          </p>
          <p className="mt-2 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
            {products.length}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Categorias
          </p>
          <p className="mt-2 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
            {categories.length}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Grupos de acréscimos
          </p>
          <p className="mt-2 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
            {optionGroups.length}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Itens opcionais
          </p>
          <p className="mt-2 text-2xl font-bold text-neutral-950 dark:text-neutral-50">
            {totalAddons}
          </p>
        </div>
      </div>

      <div className="mb-6 rounded-2xl border border-neutral-200 bg-white p-2 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="grid gap-2 md:grid-cols-3 xl:grid-cols-6">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;

            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-start gap-3 rounded-xl p-4 text-left transition ${
                  isActive
                    ? "bg-orange-500 text-white shadow-sm"
                    : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
                }`}
              >
                <Icon className="mt-0.5 h-5 w-5 shrink-0" />

                <span>
                  <span className="block text-sm font-bold">{tab.label}</span>
                  <span
                    className={`mt-1 block text-xs ${
                      isActive
                        ? "text-white/75"
                        : "text-neutral-500 dark:text-neutral-400"
                    }`}
                  >
                    {tab.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === "products" && (
        <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
          <ContentCard
            title="Novo produto"
            description="Cadastre produtos com imagem, preço, descrição e categoria."
          >
            <form onSubmit={handleCreateProduct} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Imagem do produto
                </label>

                <div className="grid gap-4 sm:grid-cols-[120px_1fr] sm:items-center">
                  <div className="flex h-28 w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-950 sm:w-28">
                    {productImagePreview ? (
                      <img
                        src={productImagePreview}
                        alt="Prévia do produto"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-8 w-8 text-neutral-400" />
                    )}
                  </div>

                  <div>
                    <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800">
                      <Upload className="h-4 w-4" />
                      Escolher imagem
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) =>
                          handleProductImageChange(e.target.files?.[0] || null)
                        }
                      />
                    </label>

                    {productImagePreview && (
                      <button
                        type="button"
                        onClick={() => {
                          setProductImageFile(null);
                          setProductImagePreview("");
                        }}
                        className="ml-2 inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                      >
                        <X className="h-4 w-4" />
                        Remover
                      </button>
                    )}

                    <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                      JPG, PNG ou WEBP até 3MB.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Nome do produto
                </label>

                <input
                  type="text"
                  placeholder="Ex: Açaí 500ml"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Descrição
                </label>

                <input
                  type="text"
                  placeholder="Ex: Açaí com até 5 acréscimos"
                  value={productDescription}
                  onChange={(e) => setProductDescription(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Preço
                  </label>

                  <input
                    type="text"
                    placeholder="Ex: 22,90"
                    value={productPrice}
                    onChange={(e) => setProductPrice(e.target.value)}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    required
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Categoria
                  </label>

                  <select
                    value={productCategoryId}
                    onChange={(e) => setProductCategoryId(e.target.value)}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                    required
                  >
                    <option value="">Selecione</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <div>
                  <p className="flex items-center gap-2 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    <ChefHat className="h-4 w-4 text-orange-500" />
                    Enviar para cozinha/KDS
                  </p>

                  <p className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                    Desmarque para produtos prontos, como água mineral,
                    refrigerante lata ou itens que não precisam de preparo.
                  </p>
                </div>

                <input
                  type="checkbox"
                  checked={productSendToKitchen}
                  onChange={(e) => setProductSendToKitchen(e.target.checked)}
                  className="mt-1 h-5 w-5 shrink-0 accent-orange-600"
                />
              </label>

              <button
                type="submit"
                disabled={uploadingProduct}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <PackagePlus className="h-4 w-4" />
                {uploadingProduct ? "Cadastrando..." : "Cadastrar produto"}
              </button>
            </form>
          </ContentCard>

          <ContentCard
            title="Produtos cadastrados"
            description="Lista limpa dos produtos ativos do cardápio."
          >
            <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_220px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar produto..."
                  className="h-10 w-full rounded-xl border border-neutral-300 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
              >
                <option value="all">Todas as categorias</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            {filteredProducts.length === 0 ? (
              <EmptyState
                icon={ChefHat}
                title="Nenhum produto encontrado"
                description="Cadastre produtos ou ajuste os filtros para visualizar a lista."
              />
            ) : (
              <div className="grid gap-3">
                {filteredProducts.map((product) => {
                  const optionCount = productOptionCountMap[product.id] || 0;

                  return (
                    <div
                      key={product.id}
                      className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                    >
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                            {product.image_url ? (
                              <img
                                src={product.image_url}
                                alt={product.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="h-6 w-6 text-neutral-400" />
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">
                                {product.name}
                              </h3>

                              {optionCount > 0 && (
                                <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-medium text-orange-700 dark:bg-orange-500/10 dark:text-orange-400">
                                  {optionCount} acréscimo(s)
                                </span>
                              )}

                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                                  product.send_to_kitchen
                                    ? "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400"
                                    : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
                                }`}
                              >
                                {product.send_to_kitchen
                                  ? "Vai para KDS"
                                  : "Não vai para KDS"}
                              </span>
                            </div>

                            <p className="mt-1 line-clamp-2 text-sm text-neutral-500 dark:text-neutral-400">
                              {product.description || "Sem descrição"}
                            </p>

                            <div className="mt-2 flex flex-wrap gap-2 text-xs">
                              <span className="rounded-full bg-white px-2.5 py-1 text-neutral-500 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-neutral-800">
                                {getCategoryName(product)}
                              </span>
                              <span className="rounded-full bg-white px-2.5 py-1 font-semibold text-orange-600 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-orange-400 dark:ring-neutral-800">
                                {formatMoney(product.price)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                          <button
                            type="button"
                            onClick={() => handleToggleProductKitchen(product)}
                            className={`inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition ${
                              product.send_to_kitchen
                                ? "border-green-200 bg-green-50 text-green-700 hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
                                : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                            }`}
                          >
                            <ChefHat className="h-4 w-4" />
                            {product.send_to_kitchen
                              ? "Envia ao KDS"
                              : "Fora do KDS"}
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditProductModal(product)}
                            className="inline-flex h-9 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                          >
                            <Pencil className="h-4 w-4" />
                            Editar
                          </button>

                          <button
                            onClick={() => openManageOptionsModal(product)}
                            className="inline-flex h-9 items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
                          >
                            <Settings2 className="h-4 w-4" />
                            Acréscimos
                          </button>

                          <button
                            onClick={() => openEditImageModal(product)}
                            className="inline-flex h-9 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                          >
                            <ImageIcon className="h-4 w-4" />
                            Imagem
                          </button>

                          <button
                            onClick={() => setProductToDelete(product)}
                            className="inline-flex h-9 items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                            Remover
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ContentCard>
        </div>
      )}

      {activeTab === "categories" && (
        <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
          <ContentCard
            title="Nova categoria"
            description="Organize seus produtos por grupos como açaí, bebidas, pizzas e pratos."
          >
            <form onSubmit={handleCreateCategory} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Nome da categoria
                </label>
                <input
                  type="text"
                  placeholder="Ex: Açaí"
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Descrição
                </label>
                <input
                  type="text"
                  placeholder="Ex: Copos de açaí e adicionais"
                  value={categoryDescription}
                  onChange={(e) => setCategoryDescription(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                <Tags className="h-4 w-4" />
                Cadastrar categoria
              </button>
            </form>
          </ContentCard>

          <ContentCard
            title="Categorias cadastradas"
            description="Categorias ativas disponíveis para organizar o cardápio."
          >
            {categories.length === 0 ? (
              <EmptyState
                icon={Tags}
                title="Nenhuma categoria cadastrada"
                description="Cadastre uma categoria para começar."
              />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {categories.map((category) => (
                  <div
                    key={category.id}
                    className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">
                          {category.name}
                        </h3>
                        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                          {category.description || "Sem descrição"}
                        </p>
                        <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                          {getProductsCountByCategory(category.id)} produto(s)
                          ativo(s)
                        </p>
                      </div>

                      <button
                        onClick={() => setCategoryToDelete(category)}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ContentCard>
        </div>
      )}

      {activeTab === "addons" && (
        <div className="grid gap-6 xl:grid-cols-[460px_1fr]">
          <ContentCard
            title="Acréscimos rápidos"
            description="Crie um grupo uma vez e aplique automaticamente em vários produtos."
          >
            <form onSubmit={handleApplyBatchOptions} className="space-y-5">
              <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
                <p className="text-sm font-semibold text-orange-800 dark:text-orange-300">
                  Modo rápido: escolha um modelo pronto e onde aplicar.
                </p>
                <p className="mt-1 text-xs leading-5 text-orange-700/80 dark:text-orange-300/80">
                  O Menuzi preenche o grupo, os acréscimos e aplica em vários
                  produtos de uma vez. Depois você ainda pode ajustar
                  manualmente, se quiser.
                </p>
              </div>

              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    1. Escolha um modelo pronto
                  </label>
                  <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
                    {batchItems.length} acréscimo(s)
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {quickAddonPresets.map((preset) => {
                    const isSelected = selectedQuickPresetId === preset.id;

                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyQuickAddonPreset(preset.id)}
                        className={`rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-sm ${
                          isSelected
                            ? "border-orange-300 bg-orange-50 ring-2 ring-orange-500/10 dark:border-orange-500/30 dark:bg-orange-500/10"
                            : "border-neutral-200 bg-white hover:border-orange-200 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-orange-500/20"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
                              {preset.title}
                            </p>
                            <p className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                              {preset.description}
                            </p>
                          </div>

                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${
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
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  2. Aplicar em qual categoria?
                </label>

                <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                  <select
                    value={quickCategoryId}
                    onChange={(e) =>
                      selectProductsForQuickCategory(e.target.value)
                    }
                    className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-900"
                  >
                    <option value="custom">Selecionar manualmente</option>
                    <option value="all">Todos os produtos</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={clearBatchProductSelection}
                    className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  >
                    Limpar seleção
                  </button>
                </div>

                <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                  {batchSelectedProductIds.length} produto(s) selecionado(s).
                  Você ainda pode marcar ou desmarcar produtos manualmente
                  abaixo.
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    Configuração gerada
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Pode editar antes de aplicar
                  </p>
                </div>

                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Nome do grupo
                </label>
                <input
                  type="text"
                  value={batchGroupName}
                  onChange={(e) => setBatchGroupName(e.target.value)}
                  placeholder="Ex: Acréscimos"
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                />

                <div className="mt-4">
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Descrição do grupo
                  </label>
                  <input
                    type="text"
                    value={batchGroupDescription}
                    onChange={(e) => setBatchGroupDescription(e.target.value)}
                    placeholder="Ex: Escolha até 5 itens"
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Mínimo
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={batchMinSelect}
                      onChange={(e) => setBatchMinSelect(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Máximo
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={batchMaxSelect}
                      onChange={(e) => setBatchMaxSelect(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                    />
                  </div>

                  <label className="flex items-end gap-2 pb-2 text-sm text-neutral-600 dark:text-neutral-300">
                    <input
                      type="checkbox"
                      checked={batchRequired}
                      onChange={(e) => setBatchRequired(e.target.checked)}
                      className="h-4 w-4 rounded border-neutral-300 accent-orange-500"
                    />
                    Obrigatório
                  </label>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Acréscimos do grupo
                    </label>
                    <button
                      type="button"
                      onClick={addBatchItem}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-neutral-100 px-3 text-xs font-medium text-neutral-700 transition hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Adicionar
                    </button>
                  </div>

                  <div className="space-y-3">
                    {batchItems.map((item) => (
                      <div
                        key={item.tempId}
                        className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950"
                      >
                        <div className="grid gap-2 sm:grid-cols-[1fr_100px_36px]">
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) =>
                              updateBatchItem(
                                item.tempId,
                                "name",
                                e.target.value,
                              )
                            }
                            placeholder="Ex: Banana"
                            className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-900"
                          />

                          <input
                            type="text"
                            value={item.price}
                            onChange={(e) =>
                              updateBatchItem(
                                item.tempId,
                                "price",
                                e.target.value,
                              )
                            }
                            placeholder="2,00"
                            className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-900"
                          />

                          <button
                            type="button"
                            onClick={() => removeBatchItem(item.tempId)}
                            className="inline-flex h-10 items-center justify-center rounded-xl text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            updateBatchItem(
                              item.tempId,
                              "description",
                              e.target.value,
                            )
                          }
                          placeholder="Descrição opcional"
                          className="mt-2 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-900"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    3. Conferir produtos selecionados
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setBatchSelectedProductIds(
                        products.map((product) => product.id),
                      )
                    }
                    className="text-xs font-medium text-orange-600 hover:text-orange-700 dark:text-orange-400"
                  >
                    Selecionar todos
                  </button>
                </div>

                {categories.length > 0 && (
                  <div className="mb-3 flex flex-wrap gap-2">
                    {categories.map((category) => (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() => selectProductsByCategory(category.id)}
                        className="rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-600 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                      >
                        {category.name}
                      </button>
                    ))}
                  </div>
                )}

                <div className="max-h-72 space-y-2 overflow-auto rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
                  {products.length === 0 ? (
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">
                      Cadastre produtos para aplicar acréscimos.
                    </p>
                  ) : (
                    products.map((product) => {
                      const isSelected = batchSelectedProductIds.includes(
                        product.id,
                      );

                      return (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => toggleBatchProduct(product.id)}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${
                            isSelected
                              ? "border-orange-300 bg-orange-50 dark:border-orange-500/30 dark:bg-orange-500/10"
                              : "border-neutral-200 bg-white hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800"
                          }`}
                        >
                          <span>
                            <span className="block text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                              {product.name}
                            </span>
                            <span className="mt-0.5 block text-xs text-neutral-500 dark:text-neutral-400">
                              {getCategoryName(product)} ·{" "}
                              {formatMoney(product.price)}
                            </span>
                          </span>

                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${
                              isSelected
                                ? "border-orange-500 bg-orange-500 text-white"
                                : "border-neutral-300 bg-white text-transparent dark:border-neutral-700 dark:bg-neutral-950"
                            }`}
                          >
                            <Check className="h-4 w-4" />
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={applyingBatchOptions}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-bold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <PlusCircle className="h-4 w-4" />
                {applyingBatchOptions
                  ? "Aplicando..."
                  : `Aplicar modelo em ${batchSelectedProductIds.length} produto(s)`}
              </button>
            </form>
          </ContentCard>

          <ContentCard
            title="Produtos com acréscimos"
            description="Veja rapidamente quais produtos já têm grupos opcionais configurados."
          >
            {optionGroups.length === 0 ? (
              <EmptyState
                icon={Layers3}
                title="Nenhum acréscimo configurado"
                description="Use os acréscimos rápidos para aplicar um grupo em vários produtos de uma vez."
              />
            ) : (
              <div className="grid gap-3">
                {products
                  .filter((product) => productOptionCountMap[product.id])
                  .map((product) => {
                    const productGroups = optionGroups.filter(
                      (group) => group.product_id === product.id,
                    );

                    return (
                      <div
                        key={product.id}
                        className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                      >
                        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                          <div>
                            <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                              {product.name}
                            </p>
                            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                              {productGroups.length} grupo(s) ·{" "}
                              {productGroups.reduce(
                                (acc, group) => acc + group.items.length,
                                0,
                              )}{" "}
                              acréscimo(s)
                            </p>
                          </div>

                          <button
                            onClick={() => openManageOptionsModal(product)}
                            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                          >
                            <Settings2 className="h-4 w-4" />
                            Gerenciar
                          </button>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          {productGroups.map((group) => (
                            <span
                              key={group.id}
                              className="rounded-full bg-white px-3 py-1 text-xs font-medium text-neutral-600 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-300 dark:ring-neutral-800"
                            >
                              {group.name} · até {group.max_select}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </ContentCard>
        </div>
      )}


      {activeTab === "daily" && (
        <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
          <ContentCard
            title="Configurar prato do dia"
            description="Escolha um produto para aparecer em destaque automaticamente no cardápio público."
          >
            <form onSubmit={handleCreateDailySpecial} className="space-y-4">
              <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
                <div className="flex items-start gap-3">
                  <Star className="mt-0.5 h-5 w-5 shrink-0 text-orange-600 dark:text-orange-400" />

                  <div>
                    <p className="text-sm font-semibold text-orange-800 dark:text-orange-300">
                      Destaque automático por dia da semana
                    </p>

                    <p className="mt-1 text-xs leading-5 text-orange-700/80 dark:text-orange-300/80">
                      Cadastre, por exemplo, Feijoada na sexta-feira. Toda sexta,
                      esse produto será destacado no cardápio público como prato
                      do dia.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Dia da semana
                </label>

                <select
                  value={dailyDayOfWeek}
                  onChange={(e) => setDailyDayOfWeek(e.target.value)}
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                >
                  {weekDays.map((day) => (
                    <option key={day.value} value={day.value}>
                      {day.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Produto
                </label>

                <select
                  value={dailyProductId}
                  onChange={(e) => setDailyProductId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                >
                  <option value="">Selecione um produto</option>

                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} — {formatMoney(product.price)}
                    </option>
                  ))}
                </select>

                {products.length === 0 && (
                  <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                    Cadastre produtos ativos antes de configurar o prato do dia.
                  </p>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Título do destaque
                </label>

                <input
                  type="text"
                  value={dailyTitle}
                  onChange={(e) => setDailyTitle(e.target.value)}
                  placeholder="Ex: Prato do Dia"
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Descrição opcional
                </label>

                <textarea
                  value={dailyDescription}
                  onChange={(e) => setDailyDescription(e.target.value)}
                  placeholder="Ex: Disponível toda sexta-feira enquanto durar o estoque."
                  rows={3}
                  className="w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <button
                type="submit"
                disabled={savingDailySpecial || products.length === 0}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-bold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CalendarDays className="h-4 w-4" />
                {savingDailySpecial ? "Salvando..." : "Salvar prato do dia"}
              </button>
            </form>
          </ContentCard>

          <ContentCard
            title="Pratos configurados"
            description="Lista dos pratos do dia ativos por dia da semana."
          >
            {dailySpecials.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="Nenhum prato do dia configurado"
                description="Escolha um dia da semana e um produto para começar."
              />
            ) : (
              <div className="grid gap-3">
                {weekDays.map((day) => {
                  const special = dailySpecials.find(
                    (currentSpecial) =>
                      Number(currentSpecial.day_of_week) === day.value,
                  );

                  if (!special) {
                    return (
                      <div
                        key={day.value}
                        className="rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 p-4 dark:border-neutral-700 dark:bg-neutral-950"
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                              {day.label}
                            </p>
                            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                              Nenhum produto configurado para este dia.
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setDailyDayOfWeek(String(day.value));
                              setActiveTab("daily");
                            }}
                            className="inline-flex h-9 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Configurar
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={special.id}
                      className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10"
                    >
                      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-orange-500 px-3 py-1 text-xs font-bold text-white">
                              {day.label}
                            </span>

                            <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-orange-700 ring-1 ring-orange-200 dark:bg-neutral-950 dark:text-orange-400 dark:ring-orange-500/20">
                              {special.title || "Prato do Dia"}
                            </span>
                          </div>

                          <p className="mt-3 font-semibold text-neutral-950 dark:text-neutral-50">
                            {getDailySpecialProductName(special)}
                          </p>

                          <p className="mt-1 text-sm font-semibold text-orange-700 dark:text-orange-400">
                            {formatMoney(getDailySpecialProductPrice(special))}
                          </p>

                          {special.description && (
                            <p className="mt-2 text-sm leading-6 text-orange-800/80 dark:text-orange-300">
                              {special.description}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2 md:justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setDailyDayOfWeek(String(special.day_of_week));
                              setDailyProductId(special.product_id);
                              setDailyTitle(special.title || "Prato do Dia");
                              setDailyDescription(special.description || "");
                            }}
                            className="inline-flex h-9 items-center gap-2 rounded-xl border border-orange-200 bg-white px-3 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/20 dark:bg-neutral-950 dark:text-orange-400 dark:hover:bg-orange-500/10"
                          >
                            <Settings2 className="h-4 w-4" />
                            Editar
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteDailySpecial(special.id)}
                            disabled={deletingDailySpecialId === special.id}
                            className="inline-flex h-9 items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                            {deletingDailySpecialId === special.id
                              ? "Removendo..."
                              : "Remover"}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ContentCard>
        </div>
      )}


      {activeTab === "banners" && (
        <div className="grid gap-6 xl:grid-cols-[440px_1fr]">
          <ContentCard
            title={editingBannerId ? "Editar banner" : "Novo banner"}
            description="Cadastre promoções, avisos e destaques para aparecer no cardápio público."
          >
            <form onSubmit={handleSaveBanner} className="space-y-4">
              <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
                <div className="flex items-start gap-3">
                  <ImageIcon className="mt-0.5 h-5 w-5 shrink-0 text-orange-600 dark:text-orange-400" />

                  <div>
                    <p className="text-sm font-semibold text-orange-800 dark:text-orange-300">
                      Banners do cardápio público
                    </p>

                    <p className="mt-1 text-xs leading-5 text-orange-700/80 dark:text-orange-300/80">
                      Use para divulgar combos, promoções, frete grátis, avisos
                      da loja ou campanhas rápidas. Os banners ativos aparecem
                      no cardápio online.
                    </p>
                  </div>
                </div>
              </div>

              {bannerImageUrl && (
                <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950">
                  <img
                    src={bannerImageUrl}
                    alt="Prévia do banner"
                    className="h-40 w-full object-cover"
                  />
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Título
                </label>

                <input
                  type="text"
                  value={bannerTitle}
                  onChange={(e) => setBannerTitle(e.target.value)}
                  placeholder="Ex: Combo especial do dia"
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Descrição
                </label>

                <textarea
                  value={bannerDescription}
                  onChange={(e) => setBannerDescription(e.target.value)}
                  placeholder="Ex: Aproveite nosso combo com lanche, batata e refrigerante."
                  rows={3}
                  className="w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  URL da imagem
                </label>

                <input
                  type="url"
                  value={bannerImageUrl}
                  onChange={(e) => setBannerImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />

                <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  Pode usar uma imagem hospedada. Upload direto para banners
                  pode ser adicionado depois.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Badge
                  </label>

                  <input
                    type="text"
                    value={bannerBadgeText}
                    onChange={(e) => setBannerBadgeText(e.target.value)}
                    placeholder="Ex: Promoção"
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Ordem
                  </label>

                  <input
                    type="number"
                    value={bannerSortOrder}
                    onChange={(e) => setBannerSortOrder(e.target.value)}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Texto do botão
                  </label>

                  <input
                    type="text"
                    value={bannerButtonText}
                    onChange={(e) => setBannerButtonText(e.target.value)}
                    placeholder="Ex: Ver promoção"
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Link do botão
                  </label>

                  <input
                    type="text"
                    value={bannerButtonHref}
                    onChange={(e) => setBannerButtonHref(e.target.value)}
                    placeholder="#produtos ou https://..."
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Início opcional
                  </label>

                  <input
                    type="datetime-local"
                    value={bannerStartsAt}
                    onChange={(e) => setBannerStartsAt(e.target.value)}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Fim opcional
                  </label>

                  <input
                    type="datetime-local"
                    value={bannerEndsAt}
                    onChange={(e) => setBannerEndsAt(e.target.value)}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-sm text-neutral-700 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300">
                <input
                  type="checkbox"
                  checked={bannerActive}
                  onChange={(e) => setBannerActive(e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-300 accent-orange-500"
                />
                Banner ativo no cardápio público
              </label>

              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="submit"
                  disabled={savingBanner}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <PlusCircle className="h-4 w-4" />
                  {savingBanner
                    ? "Salvando..."
                    : editingBannerId
                      ? "Salvar alterações"
                      : "Cadastrar banner"}
                </button>

                {editingBannerId && (
                  <button
                    type="button"
                    onClick={clearBannerForm}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  >
                    <X className="h-4 w-4" />
                    Cancelar edição
                  </button>
                )}
              </div>
            </form>
          </ContentCard>

          <ContentCard
            title="Banners cadastrados"
            description="Gerencie promoções e avisos exibidos no cardápio público."
          >
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Total de banners
                </p>
                <p className="mt-2 text-2xl font-bold">
                  {publicMenuBanners.length}
                </p>
              </div>

              <div className="rounded-2xl border border-green-200 bg-green-50 p-4 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400">
                <p className="text-xs font-medium">Ativos</p>
                <p className="mt-2 text-2xl font-bold">
                  {activePublicMenuBanners}
                </p>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Inativos
                </p>
                <p className="mt-2 text-2xl font-bold">
                  {publicMenuBanners.length - activePublicMenuBanners}
                </p>
              </div>
            </div>

            {publicMenuBanners.length === 0 ? (
              <EmptyState
                icon={ImageIcon}
                title="Nenhum banner cadastrado"
                description="Crie o primeiro banner para destacar promoções no cardápio público."
              />
            ) : (
              <div className="grid gap-3">
                {publicMenuBanners.map((banner) => (
                  <div
                    key={banner.id}
                    className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950"
                  >
                    <div className="grid gap-0 lg:grid-cols-[220px_1fr]">
                      <div className="min-h-40 bg-neutral-200 dark:bg-neutral-900">
                        {banner.image_url ? (
                          <img
                            src={banner.image_url}
                            alt={banner.title}
                            className="h-full min-h-40 w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full min-h-40 items-center justify-center">
                            <ImageIcon className="h-8 w-8 text-neutral-400" />
                          </div>
                        )}
                      </div>

                      <div className="p-4">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-semibold text-neutral-950 dark:text-neutral-50">
                                {banner.title}
                              </h3>

                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                  banner.active
                                    ? "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400"
                                    : "bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400"
                                }`}
                              >
                                {banner.active ? "Ativo" : "Inativo"}
                              </span>

                              {banner.badge_text && (
                                <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700 dark:bg-orange-500/10 dark:text-orange-400">
                                  {banner.badge_text}
                                </span>
                              )}
                            </div>

                            <p className="mt-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                              {banner.description || "Sem descrição"}
                            </p>

                            <div className="mt-3 flex flex-wrap gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                              <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                                Ordem {banner.sort_order}
                              </span>

                              {banner.starts_at && (
                                <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                                  Início:{" "}
                                  {new Date(banner.starts_at).toLocaleString(
                                    "pt-BR",
                                  )}
                                </span>
                              )}

                              {banner.ends_at && (
                                <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                                  Fim:{" "}
                                  {new Date(banner.ends_at).toLocaleString(
                                    "pt-BR",
                                  )}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 lg:justify-end">
                            <button
                              type="button"
                              onClick={() => handleEditBanner(banner)}
                              className="inline-flex h-9 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                            >
                              <Settings2 className="h-4 w-4" />
                              Editar
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleBanner(banner)}
                              className={`inline-flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-semibold transition ${
                                banner.active
                                  ? "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                                  : "bg-green-600 text-white hover:bg-green-700"
                              }`}
                            >
                              {banner.active ? "Desativar" : "Ativar"}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteBanner(banner.id)}
                              disabled={deletingBannerId === banner.id}
                              className="inline-flex h-9 items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" />
                              {deletingBannerId === banner.id
                                ? "Removendo..."
                                : "Excluir"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ContentCard>
        </div>
      )}

      {activeTab === "publish" && (
        <ContentCard
          title="Publicação do cardápio"
          description="Compartilhe o link público ou baixe o QR Code do cardápio."
        >
          <div className="grid gap-6 lg:grid-cols-[1fr_260px] lg:items-center">
            <div>
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="break-all text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  {publicMenuUrl ||
                    "Configure um slug para gerar o link público."}
                </p>
              </div>

              {!company?.slug && (
                <p className="mt-2 text-xs text-orange-600 dark:text-orange-400">
                  O slug da empresa ainda não foi configurado.
                </p>
              )}

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  onClick={handleCopyPublicLink}
                  disabled={!publicMenuUrl}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  <Copy className="h-4 w-4" />
                  Copiar link
                </button>

                {company?.slug ? (
                  <Link
                    href={`/cardapio/${company.slug}`}
                    target="_blank"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Ver cardápio
                  </Link>
                ) : (
                  <button
                    disabled
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white opacity-50"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Ver cardápio
                  </button>
                )}

                <button
                  onClick={handleDownloadQrCode}
                  disabled={!publicMenuUrl}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  <Download className="h-4 w-4" />
                  Baixar QR Code
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
              {publicMenuUrl ? (
                <div className="flex flex-col items-center text-center">
                  <div className="rounded-2xl bg-white p-3">
                    <QRCodeCanvas
                      ref={qrCodeRef}
                      value={publicMenuUrl}
                      size={180}
                      bgColor="#ffffff"
                      fgColor="#171717"
                      level="H"
                      includeMargin
                    />
                  </div>

                  <p className="mt-3 text-xs font-medium text-neutral-600 dark:text-neutral-400">
                    QR Code do cardápio
                  </p>
                </div>
              ) : (
                <div className="flex min-h-52 flex-col items-center justify-center text-center">
                  <QrCode className="h-8 w-8 text-neutral-400" />
                  <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                    QR Code indisponível
                  </p>
                </div>
              )}
            </div>
          </div>
        </ContentCard>
      )}

      <Dialog
        open={!!productToManageOptions}
        onOpenChange={(open) => {
          if (!open) closeManageOptionsModal();
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-auto border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50 sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Acréscimos do produto</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Gerencie grupos opcionais específicos de{" "}
              {productToManageOptions?.name}.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
            <div className="space-y-5">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                <p className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
                  Criar grupo
                </p>

                <form
                  onSubmit={handleCreateOptionGroup}
                  className="mt-4 space-y-3"
                >
                  <input
                    type="text"
                    value={optionGroupName}
                    onChange={(e) => setOptionGroupName(e.target.value)}
                    placeholder="Ex: Acréscimos"
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                  />

                  <input
                    type="text"
                    value={optionGroupDescription}
                    onChange={(e) => setOptionGroupDescription(e.target.value)}
                    placeholder="Ex: Escolha até 5 itens"
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                  />

                  <div className="grid grid-cols-3 gap-3">
                    <input
                      type="number"
                      min={0}
                      value={optionGroupMinSelect}
                      onChange={(e) => setOptionGroupMinSelect(e.target.value)}
                      placeholder="Min"
                      className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                    />
                    <input
                      type="number"
                      min={1}
                      value={optionGroupMaxSelect}
                      onChange={(e) => setOptionGroupMaxSelect(e.target.value)}
                      placeholder="Max"
                      className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                    />
                    <label className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300">
                      <input
                        type="checkbox"
                        checked={optionGroupRequired}
                        onChange={(e) =>
                          setOptionGroupRequired(e.target.checked)
                        }
                        className="h-4 w-4 rounded border-neutral-300 accent-orange-500"
                      />
                      Obrigatório
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={savingOptionGroup}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <PlusCircle className="h-4 w-4" />
                    {savingOptionGroup ? "Criando..." : "Criar grupo"}
                  </button>
                </form>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                <p className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
                  Novo item de acréscimo
                </p>

                <form
                  onSubmit={handleCreateOptionItem}
                  className="mt-4 space-y-3"
                >
                  <select
                    value={selectedOptionGroupId}
                    onChange={(e) => setSelectedOptionGroupId(e.target.value)}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                  >
                    <option value="">Selecione um grupo</option>
                    {selectedProductOptionGroups.map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={optionItemName}
                    onChange={(e) => setOptionItemName(e.target.value)}
                    placeholder="Ex: Banana"
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                  />

                  <input
                    type="text"
                    value={optionItemDescription}
                    onChange={(e) => setOptionItemDescription(e.target.value)}
                    placeholder="Descrição opcional"
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                  />

                  <input
                    type="text"
                    value={optionItemPrice}
                    onChange={(e) => setOptionItemPrice(e.target.value)}
                    placeholder="Valor adicional. Ex: 2,00"
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950"
                  />

                  <button
                    type="submit"
                    disabled={savingOptionItem}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <PlusCircle className="h-4 w-4" />
                    {savingOptionItem ? "Criando..." : "Criar acréscimo"}
                  </button>
                </form>
              </div>
            </div>

            <div className="space-y-3">
              {selectedProductOptionGroups.length === 0 ? (
                <EmptyState
                  icon={Layers3}
                  title="Nenhum grupo neste produto"
                  description="Crie um grupo ou use a aba Acréscimos para aplicar em lote."
                />
              ) : (
                selectedProductOptionGroups.map((group) => (
                  <div
                    key={group.id}
                    className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                          {group.name}
                        </p>
                        <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                          Min {group.min_select} · Max {group.max_select} ·{" "}
                          {group.required ? "Obrigatório" : "Opcional"}
                        </p>
                      </div>

                      <button
                        onClick={() => handleDeleteOptionGroup(group.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 space-y-2">
                      {group.items.length === 0 ? (
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          Nenhum item cadastrado neste grupo.
                        </p>
                      ) : (
                        group.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 ring-1 ring-neutral-200 dark:bg-neutral-950 dark:ring-neutral-800"
                          >
                            <div>
                              <p className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
                                {item.name}
                              </p>
                              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                + {formatMoney(item.price_delta)}
                              </p>
                            </div>

                            <button
                              onClick={() => handleDeleteOptionItem(item.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!productToEdit}
        onOpenChange={(open) => {
          if (!open) closeEditProductModal();
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Editar produto</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Altere nome, preço, categoria, descrição e regra de envio ao KDS.
              As vendas antigas continuam preservadas com os valores originais.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUpdateProduct} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Nome do produto
                </label>

                <input
                  type="text"
                  value={editProductName}
                  onChange={(e) => setEditProductName(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Preço
                </label>

                <input
                  type="text"
                  value={editProductPrice}
                  onChange={(e) => setEditProductPrice(e.target.value)}
                  placeholder="Ex: 29,90"
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Categoria
              </label>

              <select
                value={editProductCategoryId}
                onChange={(e) => setEditProductCategoryId(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
                required
              >
                <option value="">Selecione uma categoria</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Descrição
              </label>

              <textarea
                value={editProductDescription}
                onChange={(e) => setEditProductDescription(e.target.value)}
                rows={4}
                placeholder="Descrição exibida no cardápio digital"
                className="w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
              />
            </div>

            <label className="flex items-start gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <input
                type="checkbox"
                checked={editProductSendToKitchen}
                onChange={(e) => setEditProductSendToKitchen(e.target.checked)}
                className="mt-1 h-5 w-5 shrink-0 accent-orange-600"
              />

              <span>
                <span className="block text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  Enviar este produto para cozinha/KDS
                </span>

                <span className="mt-1 block text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                  Desmarque para itens prontos, como água, refrigerante e produtos que não precisam de preparo.
                </span>
              </span>
            </label>

            <DialogFooter>
              <button
                type="button"
                onClick={closeEditProductModal}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={savingProduct}
                className="inline-flex h-10 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingProduct ? "Salvando..." : "Salvar alterações"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!productToEditImage}
        onOpenChange={(open) => {
          if (!open) closeEditImageModal();
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Imagem do produto</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Adicione, altere ou remova a imagem exibida no cardápio digital.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                {productToEditImage?.name}
              </p>
              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                {productToEditImage?.description || "Sem descrição"}
              </p>
            </div>

            <div className="flex h-56 items-center justify-center overflow-hidden rounded-3xl border border-dashed border-neutral-300 bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900">
              {editImagePreview ? (
                <img
                  src={editImagePreview}
                  alt="Prévia do produto"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-center">
                  <ImageIcon className="mx-auto h-10 w-10 text-neutral-400" />
                  <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                    Nenhuma imagem cadastrada
                  </p>
                </div>
              )}
            </div>

            <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800">
              <Upload className="h-4 w-4" />
              Escolher nova imagem
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) =>
                  handleEditImageChange(e.target.files?.[0] || null)
                }
              />
            </label>
          </div>

          <DialogFooter>
            <button
              onClick={closeEditImageModal}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            {productToEditImage?.image_url && (
              <button
                onClick={handleRemoveProductImage}
                disabled={removingImage}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
              >
                {removingImage ? "Removendo..." : "Remover imagem"}
              </button>
            )}

            <button
              onClick={handleUpdateProductImage}
              disabled={!editImageFile || savingImage}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {savingImage ? "Salvando..." : "Salvar imagem"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!productToDelete}
        onOpenChange={(open) => {
          if (!open) setProductToDelete(null);
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Remover produto</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Este produto será ocultado do cardápio e preservado nos
              históricos.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="font-semibold text-neutral-950 dark:text-neutral-50">
              {productToDelete?.name}
            </p>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              {productToDelete?.description || "Sem descrição"}
            </p>
          </div>

          <DialogFooter>
            <button
              onClick={() => setProductToDelete(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            <button
              onClick={handleDeleteProduct}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Remover produto
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!categoryToDelete}
        onOpenChange={(open) => {
          if (!open) setCategoryToDelete(null);
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Remover categoria</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Os produtos vinculados a essa categoria também serão ocultados.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="font-semibold text-neutral-950 dark:text-neutral-50">
              {categoryToDelete?.name}
            </p>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              {categoryToDelete?.description || "Sem descrição"}
            </p>
          </div>

          <DialogFooter>
            <button
              onClick={() => setCategoryToDelete(null)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Voltar
            </button>

            <button
              onClick={handleDeleteCategory}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Remover categoria
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}