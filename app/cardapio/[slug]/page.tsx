"use client";

import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Banknote,
  CreditCard,
  QrCode,
  ChevronLeft,
  ChevronDown,
  Clock,
  Gift,
  Heart,
  Info,
  Loader2,
  MapPin,
  Minus,
  PackageCheck,
  Phone,
  Plus,
  ReceiptText,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Truck,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";

type Company = {
  id: string;
  name: string;
  slug: string;
  brand_color: string | null;
  whatsapp: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  opening_time: string | null;
  closing_time: string | null;
  logo_url: string | null;
  banner_url: string | null;
  is_store_open: boolean | null;
  average_preparation_time: number | null;
  pickup_minimum_order: number | null;
  public_message: string | null;
};

type Category = {
  id: string;
  name: string;
  active?: boolean | null;
};

type Product = {
  id: string;
  company_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price: number;
  old_price?: number | null;
  image_url?: string | null;
  active: boolean;
  send_to_kitchen: boolean | null;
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

type ProductDailySpecial = {
  id: string;
  company_id: string;
  product_id: string;
  day_of_week: number;
  title: string;
  description: string | null;
  active: boolean;
  sort_order: number | null;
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
  sort_order: number | null;
  starts_at: string | null;
  ends_at: string | null;
};

type PublicStoreReview = {
  id: string;
  rating: number;
  comment: string | null;
  customerDisplayName: string;
  createdAt: string;
};

type PublicStoreReviewSummary = {
  average: number;
  total: number;
};

type PublicStoreReviewsResponse = {
  success: boolean;
  error?: string;
  summary?: PublicStoreReviewSummary;
  reviews?: PublicStoreReview[];
};

type OptionItem = {
  id: string;
  group_id: string;
  name: string;
  description: string | null;
  price_delta: number;
  active: boolean;
  sort_order: number | null;
};

type OptionGroup = {
  id: string;
  product_id: string;
  name: string;
  description: string | null;
  min_select: number;
  max_select: number;
  required: boolean;
  active: boolean;
  sort_order: number | null;
  product_option_items: OptionItem[] | null;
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
  cartId: string;
  product: Product;
  quantity: number;
  notes: string;
  selectedOptions: SelectedOption[];
};

type PublicOrderHistoryOption = {
  groupName: string | null;
  optionName: string | null;
  priceDelta: number | null;
  quantity: number | null;
};

type PublicOrderHistoryItem = {
  id: string;
  productId?: string | null;
  productName: string | null;
  quantity: number | null;
  unitPrice: number | null;
  total: number | null;
  notes: string | null;
  options: PublicOrderHistoryOption[];
};

type PublicOrderHistoryOrder = {
  id: string;
  orderNumber: number | null;
  origin: string | null;
  status: string | null;
  kitchenStatus: string | null;
  paymentStatus: string | null;
  orderType: string | null;
  subtotal: number | null;
  deliveryFee: number | null;
  discount: number | null;
  total: number | null;
  createdAt: string | null;
  items: PublicOrderHistoryItem[];
};


type PublicOrderHistoryLoyaltyOrderPoints = {
  orderId: string | null;
  points: number | null;
};

type PublicOrderHistoryLoyalty = {
  enabled: boolean;
  customerFound: boolean;
  pointsBalance: number;
  totalAddedPoints: number;
  totalRedeemedPoints: number;
  pointsToRedeem: number | null;
  discountValue: number | null;
  moneyPerPoint: number | null;
  description: string | null;
  pointsMissingToRedeem: number;
  rewardAvailable: boolean;
  orderPoints: PublicOrderHistoryLoyaltyOrderPoints[];
};

type PublicOrderHistoryResponse = {
  success: boolean;
  error?: string;
  orders?: PublicOrderHistoryOrder[];
  loyalty?: PublicOrderHistoryLoyalty | null;
};

type OrderType = "pickup" | "delivery";
type RequestedPaymentMethod = "pix" | "credit_card" | "debit_card" | "money";

const dayLabels = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

const DEFAULT_BRAND_COLOR = "#f97316";

type MenuBrandStyle = CSSProperties & {
  "--menuzi-brand": string;
  "--menuzi-brand-hover": string;
  "--menuzi-brand-soft": string;
  "--menuzi-brand-soft-hover": string;
  "--menuzi-brand-border": string;
  "--menuzi-brand-ring": string;
  "--menuzi-brand-text": string;
};

function normalizeBrandColor(value: string | null | undefined) {
  const color = String(value || "").trim();

  if (/^#[0-9a-fA-F]{6}$/.test(color)) {
    return color;
  }

  return DEFAULT_BRAND_COLOR;
}

function getBrandRgb(value: string) {
  const color = normalizeBrandColor(value).replace("#", "");
  const red = Number.parseInt(color.slice(0, 2), 16);
  const green = Number.parseInt(color.slice(2, 4), 16);
  const blue = Number.parseInt(color.slice(4, 6), 16);

  return { red, green, blue };
}

function getBrandColorWithAlpha(value: string, alpha: number) {
  const { red, green, blue } = getBrandRgb(value);

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function darkenBrandColor(value: string, amount = 0.12) {
  const { red, green, blue } = getBrandRgb(value);

  const darken = (channel: number) => {
    return Math.max(0, Math.round(channel * (1 - amount)));
  };

  return `rgb(${darken(red)}, ${darken(green)}, ${darken(blue)})`;
}

function getMenuBrandStyle(value: string | null | undefined): MenuBrandStyle {
  const brandColor = normalizeBrandColor(value);

  return {
    "--menuzi-brand": brandColor,
    "--menuzi-brand-hover": darkenBrandColor(brandColor),
    "--menuzi-brand-soft": getBrandColorWithAlpha(brandColor, 0.1),
    "--menuzi-brand-soft-hover": getBrandColorWithAlpha(brandColor, 0.16),
    "--menuzi-brand-border": getBrandColorWithAlpha(brandColor, 0.28),
    "--menuzi-brand-ring": getBrandColorWithAlpha(brandColor, 0.34),
    "--menuzi-brand-text": brandColor,
  };
}

function getBrandGradient(value: string | null | undefined) {
  const brandColor = normalizeBrandColor(value);
  const brandSoft = getBrandColorWithAlpha(brandColor, 0.36);

  return `radial-gradient(circle at 20% 20%, ${brandSoft}, transparent 32%), linear-gradient(135deg, #171717, #050505)`;
}

function getProductImageFallbackStyle(value: string | null | undefined) {
  const brandColor = normalizeBrandColor(value);
  const brandSoft = getBrandColorWithAlpha(brandColor, 0.35);

  return {
    background: `radial-gradient(circle at 30% 20%, ${brandSoft}, transparent 35%), linear-gradient(135deg, #171717, #404040)`,
  };
}

function formatPublicReviewDate(value: string | null | undefined) {
  if (!value) return "recentemente";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "recentemente";
  }

  const diffInDays = Math.floor(
    (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffInDays <= 0) return "hoje";
  if (diffInDays === 1) return "há 1 dia";
  if (diffInDays < 30) return `há ${diffInDays} dias`;

  return date.toLocaleDateString("pt-BR", {
    month: "short",
    year: "numeric",
  });
}



export default function PublicMenuPage() {
  const supabase = useMemo(() => createClient(), []);
  const params = useParams();
  const slug = params.slug as string;

  const [company, setCompany] = useState<Company | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [optionGroups, setOptionGroups] = useState<OptionGroup[]>([]);
  const [dailySpecials, setDailySpecials] = useState<ProductDailySpecial[]>([]);
  const [menuBanners, setMenuBanners] = useState<PublicMenuBanner[]>([]);
  const [reviewsSummary, setReviewsSummary] =
    useState<PublicStoreReviewSummary>({
      average: 0,
      total: 0,
    });
  const [storeReviews, setStoreReviews] = useState<PublicStoreReview[]>([]);

  const [selectedCategory, setSelectedCategory] = useState("all");
  const [search, setSearch] = useState("");

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<SelectedOption[]>([]);
  const [selectedProductQuantity, setSelectedProductQuantity] = useState(1);
  const [selectedProductNotes, setSelectedProductNotes] = useState("");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [orderHistoryOpen, setOrderHistoryOpen] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);

  const [orderType, setOrderType] = useState<OrderType>("pickup");
  const [requestedPaymentMethod, setRequestedPaymentMethod] =
    useState<RequestedPaymentMethod>("pix");
  const [cashChangeFor, setCashChangeFor] = useState("");
  const [deliveryZipCode, setDeliveryZipCode] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryNumber, setDeliveryNumber] = useState("");
  const [deliveryNeighborhood, setDeliveryNeighborhood] = useState("");
  const [deliveryComplement, setDeliveryComplement] = useState("");
  const [deliveryReference, setDeliveryReference] = useState("");

  const [calculatingDelivery, setCalculatingDelivery] = useState(false);
  const [deliveryCalculated, setDeliveryCalculated] = useState(false);
  const [deliveryDistanceKm, setDeliveryDistanceKm] = useState<number | null>(
    null,
  );
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [deliveryEstimatedTime, setDeliveryEstimatedTime] = useState<
    string | null
  >(null);
  const [deliveryRuleName, setDeliveryRuleName] = useState<string | null>(null);

  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [createdOrderNumber, setCreatedOrderNumber] = useState<number | null>(
    null,
  );

  useEffect(() => {
    if (!company?.name) {
      document.title = "Menuzi";
      return;
    }

    document.title = `${company.name} - Menuzi`;
  }, [company?.name]);

  const [loading, setLoading] = useState(true);

  const cartItemsCount = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.quantity, 0);
  }, [cart]);

  const cartTotal = useMemo(() => {
    return cart.reduce((acc, item) => {
      return acc + getCartItemTotal(item);
    }, 0);
  }, [cart]);

  const checkoutTotal = useMemo(() => {
    if (orderType === "delivery") {
      return cartTotal + deliveryFee;
    }

    return cartTotal;
  }, [cartTotal, deliveryFee, orderType]);

  const pickupMinimumOrder = Number(company?.pickup_minimum_order || 0);

  const pickupMinimumMissing =
    orderType === "pickup" &&
    pickupMinimumOrder > 0 &&
    cartTotal < pickupMinimumOrder;

  async function getCompany() {
    setLoading(true);

    const { data, error } = await supabase
      .from("companies")
      .select(
        `
        id,
        name,
        slug,
        brand_color,
        whatsapp,
        address,
        city,
        state,
        opening_time,
        closing_time,
        logo_url,
        banner_url,
        is_store_open,
        average_preparation_time,
        pickup_minimum_order,
        public_message
      `,
      )
      .eq("slug", slug)
      .limit(1);

    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    const currentCompany = data?.[0] as Company | undefined;

    if (!currentCompany) {
      setCompany(null);
      setLoading(false);
      return;
    }

    setCompany(currentCompany);

    await Promise.all([
      getCategories(currentCompany.id),
      getProducts(currentCompany.id),
      getOptionGroups(currentCompany.id),
      getDailySpecials(currentCompany.id),
      getMenuBanners(currentCompany.id),
      getPublicReviews(currentCompany.slug),
    ]);

    setLoading(false);
  }

  async function getCategories(companyId: string) {
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, active")
      .eq("company_id", companyId)
      .eq("active", true)
      .order("name", { ascending: true });

    if (error) {
      toast.error(error.message);
      return;
    }

    setCategories(data || []);
  }

  async function getProducts(companyId: string) {
    const { data, error } = await supabase
      .from("products")
      .select(
        `
        id,
        company_id,
        category_id,
        name,
        description,
        price,
        image_url,
        active,
        send_to_kitchen,
        categories:category_id (
          id,
          name
        )
      `,
      )
      .eq("company_id", companyId)
      .eq("active", true)
      .order("name", { ascending: true });

    if (error) {
      toast.error(error.message);
      return;
    }

    setProducts((data || []) as unknown as Product[]);
  }

  async function getOptionGroups(companyId: string) {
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
      `,
      )
      .eq("company_id", companyId)
      .eq("active", true)
      .order("sort_order", { ascending: true });

    if (error) {
      toast.error(error.message);
      return;
    }

    setOptionGroups((data || []) as unknown as OptionGroup[]);
  }

  async function getDailySpecials(companyId: string) {
    const { data, error } = await supabase
      .from("product_daily_specials")
      .select(
        "id, company_id, product_id, day_of_week, title, description, active, sort_order",
      )
      .eq("company_id", companyId)
      .eq("active", true)
      .order("day_of_week", { ascending: true });

    if (error) {
      toast.error(error.message);
      return;
    }

    setDailySpecials((data || []) as ProductDailySpecial[]);
  }

  async function getMenuBanners(companyId: string) {
    const { data, error } = await supabase
      .from("public_menu_banners")
      .select(
        "id, company_id, title, description, image_url, badge_text, button_text, button_href, active, sort_order, starts_at, ends_at",
      )
      .eq("company_id", companyId)
      .eq("active", true)
      .order("sort_order", { ascending: true });

    if (error) {
      // Mantém o cardápio funcionando mesmo se a tabela de banners ainda não existir.
      setMenuBanners([]);
      return;
    }

    setMenuBanners((data || []) as PublicMenuBanner[]);
  }

  async function getPublicReviews(companySlug: string) {
    try {
      const response = await fetch(
        `/api/reviews/public?slug=${encodeURIComponent(companySlug)}`,
        {
          cache: "no-store",
        },
      );

      const result = (await response.json()) as PublicStoreReviewsResponse;

      if (!response.ok || !result.success) {
        setReviewsSummary({ average: 0, total: 0 });
        setStoreReviews([]);
        return;
      }

      setReviewsSummary(
        result.summary || {
          average: 0,
          total: 0,
        },
      );
      setStoreReviews(result.reviews || []);
    } catch {
      setReviewsSummary({ average: 0, total: 0 });
      setStoreReviews([]);
    }
  }

  function isMenuBannerVisible(banner: PublicMenuBanner) {
    const now = new Date().getTime();

    if (banner.starts_at && new Date(banner.starts_at).getTime() > now) {
      return false;
    }

    if (banner.ends_at && new Date(banner.ends_at).getTime() < now) {
      return false;
    }

    return banner.active;
  }

  function getProductOptionGroups(productId: string) {
    return optionGroups
      .filter((group) => group.product_id === productId && group.active)
      .map((group) => ({
        ...group,
        product_option_items: (group.product_option_items || [])
          .filter((item) => item.active)
          .sort(
            (a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0),
          ),
      }))
      .filter((group) => (group.product_option_items || []).length > 0)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  }

  function getCategoryName(product: Product) {
    if (!product.categories) return "Sem categoria";

    if (Array.isArray(product.categories)) {
      return product.categories[0]?.name || "Sem categoria";
    }

    return product.categories.name || "Sem categoria";
  }

  function formatMoney(value: number | null | undefined) {
    return Number(value || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }

  function parseMoneyInput(value: string) {
    const cleanedValue = value.replace(/[^\d.,]/g, "").trim();

    if (!cleanedValue) return null;

    const normalizedValue = cleanedValue.includes(",")
      ? cleanedValue.replace(/\./g, "").replace(",", ".")
      : cleanedValue;

    const parsedValue = Number(normalizedValue);

    if (Number.isNaN(parsedValue) || parsedValue < 0) return null;

    return parsedValue;
  }

  function getRequestedPaymentMethodLabel(
    method: RequestedPaymentMethod | null,
  ) {
    if (method === "pix") return "Pix";
    if (method === "credit_card") return "Cartão de crédito";
    if (method === "debit_card") return "Cartão de débito";
    if (method === "money") return "Dinheiro";

    return "Não informado";
  }

  function getOptionsTotal(options: SelectedOption[]) {
    return options.reduce((acc, option) => {
      return (
        acc + Number(option.priceDelta || 0) * Number(option.quantity || 1)
      );
    }, 0);
  }

  function getCartItemUnitTotal(item: CartItem) {
    return (
      Number(item.product.price || 0) + getOptionsTotal(item.selectedOptions)
    );
  }

  function getCartItemTotal(item: CartItem) {
    return getCartItemUnitTotal(item) * Number(item.quantity || 1);
  }

  function getSelectionKey(productId: string, options: SelectedOption[]) {
    const optionKey = [...options]
      .sort((a, b) => a.optionItemId.localeCompare(b.optionItemId))
      .map((option) => `${option.optionItemId}:${option.quantity}`)
      .join("|");

    return `${productId}__${optionKey || "sem-acrescimos"}`;
  }


  function normalizeReorderText(value: string | null | undefined) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function findProductForReorder(item: PublicOrderHistoryItem) {
    const productId = String(item.productId || "").trim();

    if (productId) {
      const productById = products.find(
        (product) => product.id === productId && product.active,
      );

      if (productById) {
        return productById;
      }
    }

    const productName = normalizeReorderText(item.productName);

    if (!productName) {
      return null;
    }

    return (
      products.find(
        (product) => product.active && normalizeReorderText(product.name) === productName,
      ) || null
    );
  }

  function getReorderSelectedOptions(
    product: Product,
    item: PublicOrderHistoryItem,
  ) {
    const groups = getProductOptionGroups(product.id);

    return item.options
      .map((historyOption) => {
        const optionName = normalizeReorderText(historyOption.optionName);
        const groupName = normalizeReorderText(historyOption.groupName);

        if (!optionName) {
          return null;
        }

        const group =
          groups.find((currentGroup) => {
            return normalizeReorderText(currentGroup.name) === groupName;
          }) ||
          groups.find((currentGroup) => {
            return Boolean(
              currentGroup.product_option_items?.some((optionItem) => {
                return normalizeReorderText(optionItem.name) === optionName;
              }),
            );
          });

        const optionItem = group?.product_option_items?.find((currentOption) => {
          return normalizeReorderText(currentOption.name) === optionName;
        });

        if (!group || !optionItem) {
          return null;
        }

        return {
          groupId: group.id,
          groupName: group.name,
          optionItemId: optionItem.id,
          optionName: optionItem.name,
          priceDelta: Number(optionItem.price_delta || 0),
          quantity: Math.max(1, Number(historyOption.quantity || 1)),
        };
      })
      .filter((option): option is SelectedOption => Boolean(option));
  }

  function isReorderSelectionValid(product: Product, options: SelectedOption[]) {
    const groups = getProductOptionGroups(product.id);

    for (const group of groups) {
      const selectedCount = options.filter((option) => {
        return option.groupId === group.id;
      }).length;

      const minSelect = Number(group.min_select || 0);
      const maxSelect = Number(group.max_select || 1);

      if (selectedCount < minSelect || selectedCount > maxSelect) {
        return false;
      }
    }

    return true;
  }

  function getMinutesFromTime(time: string) {
    const [hours, minutes] = time.slice(0, 5).split(":").map(Number);

    return hours * 60 + minutes;
  }

  function isInsideConfiguredHours() {
    if (!company?.opening_time || !company?.closing_time) {
      return true;
    }

    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    const openingMinutes = getMinutesFromTime(company.opening_time);
    const closingMinutes = getMinutesFromTime(company.closing_time);

    if (openingMinutes === closingMinutes) {
      return false;
    }

    if (openingMinutes < closingMinutes) {
      return (
        currentMinutes >= openingMinutes && currentMinutes <= closingMinutes
      );
    }

    return currentMinutes >= openingMinutes || currentMinutes <= closingMinutes;
  }

  function isCompanyOpen() {
    if (!company) return false;

    if (company.is_store_open === false) {
      return false;
    }

    return isInsideConfiguredHours();
  }

  function formatMenuTime(time: string | null) {
    if (!time) return "";

    return time.slice(0, 5);
  }

  function getOpeningStatusText() {
    if (!company) {
      return "Loja não encontrada";
    }

    if (company.is_store_open === false) {
      return "Loja fechada temporariamente";
    }

    if (!company.opening_time || !company.closing_time) {
      return "Loja aberta para pedidos";
    }

    if (isCompanyOpen()) {
      return `Aberto agora • até ${formatMenuTime(company.closing_time)}`;
    }

    return `Fechado agora • abre às ${formatMenuTime(company.opening_time)}`;
  }

  function getPreparationTimeLabel() {
    const preparationTime = Number(company?.average_preparation_time || 0);

    if (preparationTime <= 0) return null;

    return `${preparationTime} min`;
  }

  function resetDeliveryCalculation() {
    setDeliveryCalculated(false);
    setDeliveryDistanceKm(null);
    setDeliveryFee(0);
    setDeliveryEstimatedTime(null);
    setDeliveryRuleName(null);
  }

  function openProductModal(product: Product) {
    if (!isCompanyOpen()) {
      toast.warning("O estabelecimento está fechado no momento.");
      return;
    }

    setCreatedOrderNumber(null);
    setSelectedProduct(product);
    setSelectedOptions([]);
    setSelectedProductQuantity(1);
    setSelectedProductNotes("");
  }

  function closeProductModal() {
    setSelectedProduct(null);
    setSelectedOptions([]);
    setSelectedProductQuantity(1);
    setSelectedProductNotes("");
  }

  function addSimpleProductToCart(product: Product) {
    addConfiguredProductToCart(product, [], 1, "");
  }

  function handleProductClick(product: Product) {
    const groups = getProductOptionGroups(product.id);

    if (groups.length > 0) {
      openProductModal(product);
      return;
    }

    if (!isCompanyOpen()) {
      toast.warning("O estabelecimento está fechado no momento.");
      return;
    }

    addSimpleProductToCart(product);
    toast.success(`${product.name} adicionado ao carrinho.`);
  }

  function toggleOption(group: OptionGroup, option: OptionItem) {
    const groupOptions = selectedOptions.filter(
      (selectedOption) => selectedOption.groupId === group.id,
    );

    const alreadySelected = groupOptions.some(
      (selectedOption) => selectedOption.optionItemId === option.id,
    );

    if (alreadySelected) {
      setSelectedOptions((currentOptions) =>
        currentOptions.filter(
          (selectedOption) => selectedOption.optionItemId !== option.id,
        ),
      );
      return;
    }

    if (Number(group.max_select || 1) <= 1) {
      setSelectedOptions((currentOptions) => [
        ...currentOptions.filter(
          (selectedOption) => selectedOption.groupId !== group.id,
        ),
        {
          groupId: group.id,
          groupName: group.name,
          optionItemId: option.id,
          optionName: option.name,
          priceDelta: Number(option.price_delta || 0),
          quantity: 1,
        },
      ]);
      return;
    }

    if (groupOptions.length >= Number(group.max_select || 1)) {
      toast.warning(`Você pode selecionar até ${group.max_select} opção(ões).`);
      return;
    }

    setSelectedOptions((currentOptions) => [
      ...currentOptions,
      {
        groupId: group.id,
        groupName: group.name,
        optionItemId: option.id,
        optionName: option.name,
        priceDelta: Number(option.price_delta || 0),
        quantity: 1,
      },
    ]);
  }

  function validateSelectedOptions(product: Product) {
    const groups = getProductOptionGroups(product.id);

    for (const group of groups) {
      const selectedCount = selectedOptions.filter(
        (option) => option.groupId === group.id,
      ).length;

      const minSelect = Number(group.min_select || 0);
      const maxSelect = Number(group.max_select || 1);

      if ((group.required || minSelect > 0) && selectedCount < minSelect) {
        toast.warning(
          `Selecione pelo menos ${minSelect} opção(ões) em ${group.name}.`,
        );
        return false;
      }

      if (selectedCount > maxSelect) {
        toast.warning(
          `Selecione no máximo ${maxSelect} opção(ões) em ${group.name}.`,
        );
        return false;
      }
    }

    return true;
  }

  function handleAddConfiguredProduct() {
    if (!selectedProduct) return;

    if (!validateSelectedOptions(selectedProduct)) return;

    addConfiguredProductToCart(
      selectedProduct,
      selectedOptions,
      selectedProductQuantity,
      selectedProductNotes,
    );

    toast.success(`${selectedProduct.name} adicionado ao carrinho.`);
    closeProductModal();
  }

  function addConfiguredProductToCart(
    product: Product,
    options: SelectedOption[],
    quantity: number,
    notes: string,
  ) {
    if (!isCompanyOpen()) {
      toast.warning("O estabelecimento está fechado no momento.");
      return;
    }

    setCreatedOrderNumber(null);

    const cartId = getSelectionKey(product.id, options);

    setCart((currentCart) => {
      const itemExists = currentCart.find((item) => item.cartId === cartId);

      if (itemExists) {
        return currentCart.map((item) => {
          if (item.cartId !== cartId) return item;

          return {
            ...item,
            quantity: item.quantity + quantity,
            notes: notes || item.notes,
          };
        });
      }

      return [
        ...currentCart,
        {
          cartId,
          product,
          quantity,
          notes,
          selectedOptions: options,
        },
      ];
    });
  }


  function handleReorderFromHistory(order: PublicOrderHistoryOrder) {
    if (!isCompanyOpen()) {
      toast.warning("O estabelecimento está fechado no momento.");
      return;
    }

    const unavailableItems: string[] = [];
    const recreatedItems: CartItem[] = [];

    for (const item of order.items) {
      const product = findProductForReorder(item);

      if (!product) {
        unavailableItems.push(item.productName || "Produto indisponível");
        continue;
      }

      const selectedOptions = getReorderSelectedOptions(product, item);

      if (!isReorderSelectionValid(product, selectedOptions)) {
        unavailableItems.push(`${product.name} (opções alteradas)`);
        continue;
      }

      const quantity = Math.max(1, Number(item.quantity || 1));
      const cartId = getSelectionKey(product.id, selectedOptions);

      recreatedItems.push({
        cartId,
        product,
        quantity,
        notes: item.notes || "",
        selectedOptions,
      });
    }

    if (recreatedItems.length === 0) {
      toast.error(
        "Não foi possível recriar esse pedido. Alguns produtos ou opções podem ter sido alterados.",
      );
      return;
    }

    setCreatedOrderNumber(null);
    setOrderType(order.orderType === "delivery" ? "delivery" : "pickup");
    resetDeliveryCalculation();
    setCheckoutOpen(false);
    setOrderHistoryOpen(false);
    setCartOpen(true);

    setCart((currentCart) => {
      const nextCart = [...currentCart];

      for (const recreatedItem of recreatedItems) {
        const existingItemIndex = nextCart.findIndex((cartItem) => {
          return cartItem.cartId === recreatedItem.cartId;
        });

        if (existingItemIndex >= 0) {
          const existingItem = nextCart[existingItemIndex];

          nextCart[existingItemIndex] = {
            ...existingItem,
            quantity: existingItem.quantity + recreatedItem.quantity,
            notes: existingItem.notes || recreatedItem.notes,
          };

          continue;
        }

        nextCart.push(recreatedItem);
      }

      return nextCart;
    });

    const orderLabel = order.orderNumber ? `#${order.orderNumber}` : "selecionado";

    toast.success(`Pedido ${orderLabel} adicionado ao carrinho.`);

    if (unavailableItems.length > 0) {
      toast.warning(
        `${unavailableItems.length} item(ns) não foram adicionados porque mudaram ou não estão mais disponíveis.`,
      );
    }
  }

  function decreaseCartItem(cartId: string) {
    setCart((currentCart) => {
      return currentCart
        .map((item) => {
          if (item.cartId !== cartId) return item;

          return {
            ...item,
            quantity: item.quantity - 1,
          };
        })
        .filter((item) => item.quantity > 0);
    });
  }

  function increaseCartItem(cartId: string) {
    if (!isCompanyOpen()) {
      toast.warning("O estabelecimento está fechado no momento.");
      return;
    }

    setCart((currentCart) =>
      currentCart.map((item) => {
        if (item.cartId !== cartId) return item;

        return {
          ...item,
          quantity: item.quantity + 1,
        };
      }),
    );
  }

  function removeCartItem(cartId: string) {
    setCart((currentCart) =>
      currentCart.filter((item) => item.cartId !== cartId),
    );
  }

  function updateCartItemNotes(cartId: string, notes: string) {
    setCart((currentCart) =>
      currentCart.map((item) => {
        if (item.cartId !== cartId) return item;

        return {
          ...item,
          notes,
        };
      }),
    );
  }

  function clearCheckoutFields() {
    setCustomerName("");
    setCustomerPhone("");
    setOrderNotes("");
    setWhatsappOptIn(true);
    setOrderType("pickup");
    setRequestedPaymentMethod("pix");
    setCashChangeFor("");
    setDeliveryZipCode("");
    setDeliveryAddress("");
    setDeliveryNumber("");
    setDeliveryNeighborhood("");
    setDeliveryComplement("");
    setDeliveryReference("");
    resetDeliveryCalculation();
  }

  async function handleSearchZipCode() {
    const zipCode = deliveryZipCode.replace(/\D/g, "");

    if (zipCode.length !== 8) {
      toast.warning("Informe um CEP válido com 8 dígitos.");
      return;
    }

    try {
      const response = await fetch(`https://viacep.com.br/ws/${zipCode}/json/`);
      const result = await response.json();

      if (!response.ok || result.erro) {
        toast.error("CEP não encontrado.");
        return;
      }

      setDeliveryAddress(result.logradouro || "");
      setDeliveryNeighborhood(result.bairro || "");

      resetDeliveryCalculation();

      toast.success("Endereço encontrado!");
    } catch {
      toast.error("Não foi possível buscar o CEP.");
    }
  }

  async function handleCalculateDelivery() {
    if (!company?.id) {
      toast.error("Empresa não encontrada.");
      return;
    }

    if (cart.length === 0) {
      toast.warning(
        "Adicione produtos ao carrinho antes de calcular a entrega.",
      );
      return;
    }

    if (
      !deliveryAddress.trim() ||
      !deliveryNumber.trim() ||
      !deliveryNeighborhood.trim()
    ) {
      toast.warning(
        "Informe endereço, número e bairro para calcular a entrega.",
      );
      return;
    }

    setCalculatingDelivery(true);
    resetDeliveryCalculation();

    const response = await fetch("/api/delivery/calculate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        companyId: company.id,
        subtotal: cartTotal,
        deliveryZipCode,
        deliveryAddress,
        deliveryNumber,
        deliveryNeighborhood,
        deliveryComplement,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      toast.error(result.error || "Não foi possível calcular a entrega.");
      setCalculatingDelivery(false);
      return;
    }

    setDeliveryCalculated(true);
    setDeliveryDistanceKm(result.distanceKm || null);
    setDeliveryFee(Number(result.deliveryFee || 0));
    setDeliveryEstimatedTime(
      result.estimatedTime || result.durationText || null,
    );
    setDeliveryRuleName(result.ruleName || null);

    toast.success("Entrega calculada com sucesso!");

    setCalculatingDelivery(false);
  }

  async function handleCreatePanelOrder() {
    if (!isCompanyOpen()) {
      toast.warning("O estabelecimento está fechado no momento.");
      return;
    }

    if (!company?.id) {
      toast.error("Empresa não encontrada.");
      return;
    }

    if (cart.length === 0) {
      toast.warning("Adicione produtos ao carrinho.");
      return;
    }

    if (orderType === "pickup" && pickupMinimumMissing) {
      toast.warning(
        `O pedido mínimo para retirada é ${formatMoney(pickupMinimumOrder)}.`,
      );
      return;
    }

    if (!customerName.trim()) {
      toast.warning("Informe seu nome.");
      return;
    }

    const normalizedPhone = customerPhone.replace(/\D/g, "");

    if (!normalizedPhone || normalizedPhone.length < 10) {
      toast.warning("Informe um telefone válido com DDD.");
      return;
    }

    let parsedCashChangeFor: number | null = null;

    if (orderType === "delivery") {
      if (
        !deliveryAddress.trim() ||
        !deliveryNumber.trim() ||
        !deliveryNeighborhood.trim()
      ) {
        toast.warning("Informe endereço, número e bairro para entrega.");
        return;
      }

      if (!deliveryCalculated || deliveryDistanceKm === null) {
        toast.warning("Calcule a entrega antes de confirmar o pedido.");
        return;
      }

      if (!requestedPaymentMethod) {
        toast.warning("Selecione a forma de pagamento da entrega.");
        return;
      }

      if (requestedPaymentMethod === "money") {
        parsedCashChangeFor = parseMoneyInput(cashChangeFor);

        if (parsedCashChangeFor === null) {
          toast.warning("Informe para quanto será o troco.");
          return;
        }

        if (parsedCashChangeFor < checkoutTotal) {
          toast.warning("O valor para troco não pode ser menor que o total.");
          return;
        }
      }
    }

    setSubmittingOrder(true);

    const response = await fetch("/api/public-orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        companyId: company.id,
        customerName,
        customerPhone,
        orderNotes,
        whatsappOptIn,
        orderType,
        deliveryZipCode,
        deliveryAddress,
        deliveryNumber,
        deliveryNeighborhood,
        deliveryComplement,
        deliveryReference,
        deliveryDistanceKm,
        requestedPaymentMethod:
          orderType === "delivery" ? requestedPaymentMethod : null,
        cashChangeFor:
          orderType === "delivery" && requestedPaymentMethod === "money"
            ? parsedCashChangeFor
            : null,
        items: cart.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
          notes: item.notes,
          unitPrice: getCartItemUnitTotal(item),
          options: item.selectedOptions.map((option) => ({
            optionGroupId: option.groupId,
            optionItemId: option.optionItemId,
            groupName: option.groupName,
            optionName: option.optionName,
            priceDelta: option.priceDelta,
            quantity: option.quantity,
          })),
        })),
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      toast.error(result.error || "Não foi possível enviar o pedido.");
      setSubmittingOrder(false);
      return;
    }

    setCreatedOrderNumber(result.order_number);
    setCart([]);
    setCartOpen(false);
    setCheckoutOpen(false);
    clearCheckoutFields();

    toast.success(`Pedido #${result.order_number} enviado com sucesso!`);

    setSubmittingOrder(false);
  }

  useEffect(() => {
    if (!slug) return;

    const timeoutId = window.setTimeout(() => {
      void getCompany();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [slug]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      resetDeliveryCalculation();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [
    orderType,
    deliveryZipCode,
    deliveryAddress,
    deliveryNumber,
    deliveryNeighborhood,
    deliveryComplement,
    cartTotal,
  ]);

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchCategory =
        selectedCategory === "all" || product.category_id === selectedCategory;

      const matchSearch =
        !normalizedSearch ||
        product.name.toLowerCase().includes(normalizedSearch) ||
        product.description?.toLowerCase().includes(normalizedSearch) ||
        getCategoryName(product).toLowerCase().includes(normalizedSearch);

      return matchCategory && matchSearch;
    });
  }, [products, selectedCategory, search]);

  const visibleMenuBanners = useMemo(() => {
    return menuBanners
      .filter(isMenuBannerVisible)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  }, [menuBanners]);

  const mainMenuBanner = visibleMenuBanners[0] || null;

  const currentDailySpecial = useMemo(() => {
    const currentDay = new Date().getDay();

    const special = dailySpecials
      .filter((item) => Number(item.day_of_week) === currentDay)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))[0];

    if (!special) return null;

    const product = products.find(
      (currentProduct) => currentProduct.id === special.product_id,
    );

    if (!product) return null;

    return {
      ...special,
      product,
      dayLabel: dayLabels[currentDay],
    };
  }, [dailySpecials, products]);

  const featuredProducts = useMemo(() => {
    return products
      .filter((product) => product.id !== currentDailySpecial?.product.id)
      .slice(0, 6);
  }, [products, currentDailySpecial]);

  const groupedProducts = useMemo(() => {
    return categories
      .map((category) => ({
        category,
        products: filteredProducts.filter(
          (product) => product.category_id === category.id,
        ),
      }))
      .filter((group) => group.products.length > 0);
  }, [categories, filteredProducts]);

  const preparationTimeLabel = getPreparationTimeLabel();
  const selectedProductGroups = selectedProduct
    ? getProductOptionGroups(selectedProduct.id)
    : [];
  const selectedProductOptionsTotal = getOptionsTotal(selectedOptions);
  const selectedProductUnitTotal = selectedProduct
    ? Number(selectedProduct.price || 0) + selectedProductOptionsTotal
    : 0;
  const selectedProductTotal =
    selectedProductUnitTotal * selectedProductQuantity;

  if (loading) {
    return (
      <main
        style={getMenuBrandStyle(DEFAULT_BRAND_COLOR)}
        className="min-h-screen bg-[#f7f3ef] text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50"
      >
        <div className="mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center px-4">
          <div className="text-center">
            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-neutral-300 border-t-[var(--menuzi-brand)] dark:border-neutral-800 dark:border-t-[var(--menuzi-brand)]" />

            <p className="mt-4 text-sm font-medium text-neutral-500 dark:text-neutral-400">
              Carregando cardápio...
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (!company) {
    return (
      <main
        style={getMenuBrandStyle(DEFAULT_BRAND_COLOR)}
        className="min-h-screen bg-neutral-100 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50"
      >
        <div className="mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center px-4">
          <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-center shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <Store className="mx-auto h-10 w-10 text-[var(--menuzi-brand-text)]" />

            <h1 className="mt-4 text-2xl font-semibold">
              Cardápio não encontrado
            </h1>

            <p className="mt-2 max-w-sm text-sm leading-6 text-neutral-500 dark:text-neutral-400">
              Verifique se o link está correto ou entre em contato com o
              estabelecimento.
            </p>
          </div>
        </div>
      </main>
    );
  }

  const openNow = isCompanyOpen();
  const brandColor = normalizeBrandColor(company.brand_color);
  const brandStyle = getMenuBrandStyle(brandColor);

  return (
    <main
      style={brandStyle}
      className="min-h-screen bg-[#f7f7f7] text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50"
    >
      <section className="relative">
        <div className="relative h-[230px] overflow-hidden bg-neutral-950 sm:h-[290px]">
          {company.banner_url ? (
            <img
              src={company.banner_url}
              alt={company.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full" style={{ background: getBrandGradient(brandColor) }} />
          )}

          <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/35 to-black/75" />

          <div className="absolute inset-x-0 top-0 z-10 mx-auto flex w-full max-w-3xl items-center justify-between px-4 pt-4">
            {reviewsSummary.total > 0 ? (
              <button
                type="button"
                onClick={() => setReviewsOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-black/45 px-3 text-white backdrop-blur-md transition hover:bg-black/60"
                aria-label="Ver avaliações da loja"
              >
                <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                <span className="text-sm font-bold">
                  {reviewsSummary.average.toLocaleString("pt-BR", {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}
                </span>
                <span className="text-xs text-white/70">
                  ({reviewsSummary.total})
                </span>
              </button>
            ) : (
              <span className="h-10 w-10" />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setInfoOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:bg-black/60"
                aria-label="Informações da loja"
              >
                <Info className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => setOrderHistoryOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:bg-black/60"
                aria-label="Histórico de pedidos"
              >
                <ReceiptText className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="relative flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:bg-black/60"
                aria-label="Abrir carrinho"
              >
                <ShoppingBag className="h-5 w-5" />

                {cartItemsCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--menuzi-brand)] px-1 text-[10px] font-bold text-white ring-2 ring-white">
                    {cartItemsCount > 9 ? "9+" : cartItemsCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="relative z-20 mx-auto -mt-20 w-full max-w-3xl px-4">
          <div className="relative rounded-[1.75rem] bg-white px-4 pb-4 pt-12 shadow-xl shadow-neutral-950/10 ring-1 ring-neutral-200/70 dark:bg-neutral-900 dark:ring-neutral-800 sm:px-6">
            <div className="absolute left-1/2 top-0 flex h-[76px] w-[76px] -translate-x-1/2 -translate-y-1/2 items-center justify-center overflow-hidden rounded-full bg-[var(--menuzi-brand)] p-1 shadow-xl shadow-neutral-950/20 ring-4 ring-white dark:ring-neutral-900">
              {company.logo_url ? (
                <img
                  src={company.logo_url}
                  alt={company.name}
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <Store className="h-8 w-8 text-white" />
              )}
            </div>

            <button
              type="button"
              onClick={() => setInfoOpen(true)}
              className="grid w-full grid-cols-[1fr_auto] items-center gap-3 text-left"
            >
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
                  {company.name}
                </h1>

                <p className="mt-1 truncate text-sm text-neutral-500 dark:text-neutral-400">
                  {[company.address, company.city, company.state]
                    .filter(Boolean)
                    .join(" • ") || "Cardápio digital"}
                </p>
              </div>

              <ChevronLeft className="h-5 w-5 rotate-180 text-neutral-400" />
            </button>

            <div className="mt-4 grid grid-cols-[1fr_auto] items-center gap-3 border-t border-neutral-100 pt-4 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setInfoOpen(true)}
                className="flex min-w-0 items-center gap-2 text-left"
              >
                <Star className="h-4 w-4 fill-neutral-950 text-neutral-950 dark:fill-neutral-50 dark:text-neutral-50" />
                <span className="text-sm font-semibold">Informações</span>
                <span className="truncate text-sm text-neutral-500 dark:text-neutral-400">
                  • {getOpeningStatusText()}
                </span>
              </button>

              <ChevronLeft className="h-5 w-5 rotate-180 text-neutral-400" />
            </div>

            <div
              className={`mt-4 rounded-2xl px-4 py-3 text-center text-xs font-semibold ${
                openNow
                  ? "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400"
                  : "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400"
              }`}
            >
              {openNow
                ? `Aberto para pedidos${preparationTimeLabel ? ` • ${preparationTimeLabel}` : ""}`
                : "Loja fechada no momento"}
            </div>
          </div>
        </div>
      </section>

      {createdOrderNumber && (
        <div className="mx-auto mt-5 max-w-3xl px-4">
          <div className="rounded-3xl border border-green-200 bg-green-50 p-4 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />

              <div>
                <p className="font-semibold">Pedido enviado com sucesso!</p>

                <p className="mt-1 text-sm">
                  Seu número de pedido é #{createdOrderNumber}. Aguarde a
                  confirmação do restaurante.
                </p>

                <button
                  type="button"
                  onClick={() => setOrderHistoryOpen(true)}
                  className="mt-3 inline-flex h-9 items-center justify-center rounded-xl bg-green-600 px-4 text-xs font-bold text-white transition hover:bg-green-700"
                >
                  Acompanhar pedido
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <section className="mx-auto w-full max-w-3xl px-4 pb-28 pt-6">
        {company.public_message && (
          <div className="mb-5 rounded-3xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-[var(--menuzi-brand-text)]" />

              <p className="text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                {company.public_message}
              </p>
            </div>
          </div>
        )}

        <div className="sticky top-0 z-30 -mx-4 border-b border-neutral-200/80 bg-[#f7f7f7]/95 px-4 py-3 backdrop-blur-xl dark:border-neutral-800/80 dark:bg-neutral-950/95">
          <div className="flex items-center gap-2">
            <div className="flex h-12 flex-1 items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
              <Search className="h-4 w-4 shrink-0 text-neutral-400" />

              <input
                type="text"
                placeholder="Buscar no cardápio"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent text-sm outline-none placeholder:text-neutral-400"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                setOrderType(orderType === "pickup" ? "delivery" : "pickup")
              }
              className="inline-flex h-12 shrink-0 items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3 text-sm font-semibold text-neutral-700 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300"
              title="Alternar tipo de pedido"
            >
              {orderType === "delivery" ? (
                <Truck className="h-4 w-4" />
              ) : (
                <ShoppingBag className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {orderType === "delivery" ? "Delivery" : "Retirada"}
              </span>
            </button>
          </div>

          <div className="-mx-4 mt-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex w-max gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                  selectedCategory === "all"
                    ? "bg-neutral-950 text-white shadow-lg shadow-neutral-950/10 dark:bg-neutral-50 dark:text-neutral-950"
                    : "bg-white text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-50 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-neutral-800"
                }`}
              >
                Todos
              </button>

              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setSelectedCategory(category.id)}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                    selectedCategory === category.id
                      ? "bg-neutral-950 text-white shadow-lg shadow-neutral-950/10 dark:bg-neutral-50 dark:text-neutral-950"
                      : "bg-white text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-50 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-neutral-800"
                  }`}
                >
                  {category.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {visibleMenuBanners.length > 0 &&
          selectedCategory === "all" &&
          !search && (
            <div className="mt-5 -mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex gap-3">
                {visibleMenuBanners.slice(0, 4).map((banner) => (
                  <div
                    key={banner.id}
                    className="relative min-w-[86%] overflow-hidden rounded-3xl bg-neutral-950 shadow-sm sm:min-w-[420px]"
                  >
                    {banner.image_url ? (
                      <img
                        src={banner.image_url}
                        alt={banner.title}
                        className="absolute inset-0 h-full w-full object-cover opacity-80"
                      />
                    ) : (
                      <div className="absolute inset-0" style={{ background: getBrandGradient(brandColor) }} />
                    )}

                    <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/10" />

                    <div className="relative min-h-36 p-5 text-white">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wide backdrop-blur">
                        {banner.badge_text || "Promoção"}
                      </span>

                      <h3 className="mt-3 line-clamp-2 max-w-[70%] text-xl font-semibold tracking-tight">
                        {banner.title}
                      </h3>

                      {banner.description && (
                        <p className="mt-1 line-clamp-2 max-w-[72%] text-sm leading-5 text-white/80">
                          {banner.description}
                        </p>
                      )}

                      {banner.button_href && (
                        <a
                          href={banner.button_href}
                          className="mt-4 inline-flex h-9 items-center justify-center rounded-full bg-white px-4 text-xs font-bold text-neutral-950"
                        >
                          {banner.button_text || "Ver agora"}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        {!openNow && (
          <div className="mt-5 rounded-3xl border border-red-200 bg-red-50 p-4 dark:border-red-500/20 dark:bg-red-500/10">
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />

              <div>
                <p className="text-sm font-bold text-red-700 dark:text-red-400">
                  Loja fechada para pedidos agora
                </p>

                <p className="mt-1 text-sm leading-6 text-red-700/80 dark:text-red-300">
                  Você ainda pode consultar o cardápio. Os botões de compra
                  serão liberados quando a loja abrir.
                </p>
              </div>
            </div>
          </div>
        )}

        {currentDailySpecial && selectedCategory === "all" && !search && (
          <div className="mt-7">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold tracking-tight">
                Prato do dia
              </h2>
              <span className="rounded-full bg-[var(--menuzi-brand-soft)] px-3 py-1 text-xs font-bold text-[var(--menuzi-brand-text)] dark:bg-[var(--menuzi-brand-soft)] dark:text-[var(--menuzi-brand-text)]">
                {currentDailySpecial.dayLabel}
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleProductClick(currentDailySpecial.product)}
              disabled={!openNow}
              className="group grid w-full grid-cols-[112px_1fr] gap-4 rounded-3xl border border-[var(--menuzi-brand-border)] bg-white p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60 dark:border-[var(--menuzi-brand-border)] dark:bg-neutral-900"
            >
              <div className="relative h-28 overflow-hidden rounded-2xl bg-neutral-200 dark:bg-neutral-800">
                {currentDailySpecial.product.image_url ? (
                  <img
                    src={currentDailySpecial.product.image_url}
                    alt={currentDailySpecial.product.name}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center"
                    style={getProductImageFallbackStyle(brandColor)}
                  >
                    <ShoppingBag className="h-8 w-8 text-white/70" />
                  </div>
                )}

                <span className="absolute left-2 top-2 rounded-full bg-[var(--menuzi-brand)] px-2 py-1 text-[10px] font-bold uppercase text-white">
                  Hoje
                </span>
              </div>

              <div className="min-w-0 py-1">
                <p className="text-xs font-semibold text-[var(--menuzi-brand-text)] dark:text-[var(--menuzi-brand-text)]">
                  {currentDailySpecial.title || "Especial do dia"}
                </p>

                <h3 className="mt-1 line-clamp-1 font-semibold tracking-tight">
                  {currentDailySpecial.product.name}
                </h3>

                <p className="mt-1 line-clamp-2 text-sm leading-5 text-neutral-500 dark:text-neutral-400">
                  {currentDailySpecial.description ||
                    currentDailySpecial.product.description ||
                    "Produto destacado automaticamente para hoje."}
                </p>

                <p className="mt-2 font-semibold text-neutral-950 dark:text-neutral-50">
                  {formatMoney(currentDailySpecial.product.price)}
                </p>
              </div>
            </button>
          </div>
        )}

        {featuredProducts.length > 0 &&
          selectedCategory === "all" &&
          !search && (
            <div className="mt-7">
              <h2 className="mb-3 text-xl font-semibold tracking-tight">
                Destaques
              </h2>

              <div className="-mx-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div className="flex gap-3">
                  {featuredProducts.map((product, index) => (
                    <FeaturedProductCard
                      key={product.id}
                      product={product}
                      index={index}
                      onAdd={() => handleProductClick(product)}
                      formatMoney={formatMoney}
                      disabled={!openNow}
                      hasOptions={getProductOptionGroups(product.id).length > 0}
                      brandColor={brandColor}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

        <div className="mt-8">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">
                {selectedCategory === "all" && !search
                  ? "Cardápio"
                  : "Resultados"}
              </h2>
              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                {filteredProducts.length} produto(s) encontrado(s)
              </p>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-neutral-300 bg-white p-8 text-center dark:border-neutral-800 dark:bg-neutral-900">
              <Search className="mx-auto h-8 w-8 text-neutral-400" />

              <h3 className="mt-3 font-semibold">Nenhum produto encontrado</h3>

              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                Tente buscar por outro nome ou selecione outra categoria.
              </p>
            </div>
          ) : selectedCategory === "all" && !search ? (
            <div className="space-y-8">
              {groupedProducts.map((group) => (
                <div key={group.category.id}>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold">
                      {group.category.name}
                    </h3>

                    <span className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
                  </div>

                  <div className="space-y-3">
                    {group.products.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onAdd={() => handleProductClick(product)}
                        formatMoney={formatMoney}
                        getCategoryName={getCategoryName}
                        disabled={!openNow}
                        hasOptions={
                          getProductOptionGroups(product.id).length > 0
                        }
                        brandColor={brandColor}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAdd={() => handleProductClick(product)}
                  formatMoney={formatMoney}
                  getCategoryName={getCategoryName}
                  disabled={!openNow}
                  hasOptions={getProductOptionGroups(product.id).length > 0}
                  brandColor={brandColor}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <OrderHistoryModal
        open={orderHistoryOpen}
        onClose={() => setOrderHistoryOpen(false)}
        slug={slug}
        companyName={company.name}
        onReorder={handleReorderFromHistory}
      />

      <PublicStoreReviewsModal
        open={reviewsOpen}
        onClose={() => setReviewsOpen(false)}
        companyName={company.name}
        summary={reviewsSummary}
        reviews={storeReviews}
      />

      {cartItemsCount > 0 && (
        <button
          onClick={() => setCartOpen(true)}
          className="fixed inset-x-4 bottom-4 z-40 mx-auto flex h-14 max-w-xl items-center justify-between rounded-2xl bg-neutral-950 px-5 text-white shadow-2xl shadow-neutral-950/25 ring-1 ring-neutral-800 transition hover:-translate-y-0.5 dark:bg-[var(--menuzi-brand)] dark:ring-[var(--menuzi-brand-ring)] sm:bottom-6"
        >
          <span className="flex items-center gap-2 text-sm font-semibold">
            <ShoppingBag className="h-4 w-4" />
            Ver carrinho
          </span>

          <span className="text-sm font-semibold">
            {cartItemsCount} item(ns) • {formatMoney(cartTotal)}
          </span>
        </button>
      )}

      {selectedProduct && (
        <div className="fixed inset-0 z-50">
          <div
            onClick={closeProductModal}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />

          <div className="absolute inset-x-0 bottom-0 mx-auto max-h-[92vh] w-full max-w-2xl overflow-hidden rounded-t-[2rem] bg-white shadow-2xl dark:bg-neutral-950 sm:bottom-6 sm:rounded-[2rem]">
            <div className="max-h-[92vh] overflow-y-auto">
              <div className="relative h-48 bg-neutral-200 dark:bg-neutral-900">
                {selectedProduct.image_url ? (
                  <img
                    src={selectedProduct.image_url}
                    alt={selectedProduct.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center"
                    style={getProductImageFallbackStyle(brandColor)}
                  >
                    <ShoppingBag className="h-12 w-12 text-white/70" />
                  </div>
                )}

                <button
                  onClick={closeProductModal}
                  className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/90 text-neutral-700 shadow-lg backdrop-blur transition hover:bg-white dark:bg-neutral-950/90 dark:text-neutral-300"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[var(--menuzi-brand-text)] dark:text-[var(--menuzi-brand-text)]">
                      {getCategoryName(selectedProduct)}
                    </p>

                    <h3 className="mt-1 text-2xl font-semibold tracking-tight">
                      {selectedProduct.name}
                    </h3>

                    {selectedProduct.description && (
                      <p className="mt-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                        {selectedProduct.description}
                      </p>
                    )}
                  </div>

                  <p className="shrink-0 text-lg font-semibold text-[var(--menuzi-brand-text)] dark:text-[var(--menuzi-brand-text)]">
                    {formatMoney(selectedProduct.price)}
                  </p>
                </div>

                <div className="mt-5 space-y-4">
                  {selectedProductGroups.map((group) => {
                    const currentGroupOptions = selectedOptions.filter(
                      (option) => option.groupId === group.id,
                    );
                    const minSelect = Number(group.min_select || 0);
                    const maxSelect = Number(group.max_select || 1);

                    return (
                      <div
                        key={group.id}
                        className="rounded-3xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900"
                      >
                        <div className="mb-3 flex items-start justify-between gap-3">
                          <div>
                            <h4 className="font-semibold">{group.name}</h4>

                            {group.description && (
                              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                                {group.description}
                              </p>
                            )}
                          </div>

                          <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-semibold text-neutral-500 ring-1 ring-neutral-200 dark:bg-neutral-950 dark:ring-neutral-800">
                            {minSelect > 0 ? `mín. ${minSelect}` : "opcional"} •
                            máx. {maxSelect}
                          </span>
                        </div>

                        <div className="space-y-2">
                          {(group.product_option_items || []).map((option) => {
                            const isSelected = currentGroupOptions.some(
                              (selectedOption) =>
                                selectedOption.optionItemId === option.id,
                            );

                            return (
                              <button
                                key={option.id}
                                type="button"
                                onClick={() => toggleOption(group, option)}
                                className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition ${
                                  isSelected
                                    ? "border-[var(--menuzi-brand-border)] bg-[var(--menuzi-brand-soft)] dark:border-[var(--menuzi-brand-border)] dark:bg-[var(--menuzi-brand-soft)]"
                                    : "border-neutral-200 bg-white hover:border-[var(--menuzi-brand-border)] hover:bg-[var(--menuzi-brand-soft-hover)] dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-[var(--menuzi-brand-border)]"
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <span
                                    className={`flex h-6 w-6 items-center justify-center rounded-lg border ${
                                      isSelected
                                        ? "border-[var(--menuzi-brand)] bg-[var(--menuzi-brand)] text-white"
                                        : "border-neutral-300 bg-white text-transparent dark:border-neutral-700 dark:bg-neutral-900"
                                    }`}
                                  >
                                    <Check className="h-4 w-4" />
                                  </span>

                                  <div>
                                    <p className="text-sm font-semibold">
                                      {option.name}
                                    </p>

                                    {option.description && (
                                      <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                                        {option.description}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <span className="text-sm font-semibold text-[var(--menuzi-brand-text)] dark:text-[var(--menuzi-brand-text)]">
                                  {Number(option.price_delta || 0) > 0
                                    ? `+ ${formatMoney(option.price_delta)}`
                                    : "Grátis"}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-5 rounded-3xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    Observação
                  </label>

                  <textarea
                    placeholder="Ex: sem açúcar, sem cebola, ponto da carne..."
                    value={selectedProductNotes}
                    onChange={(e) => setSelectedProductNotes(e.target.value)}
                    rows={2}
                    className="w-full resize-none rounded-2xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition placeholder:text-neutral-400 focus:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950"
                  />
                </div>

                <div className="mt-5 flex items-center justify-between gap-4 rounded-3xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedProductQuantity((currentValue) =>
                          Math.max(currentValue - 1, 1),
                        )
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-2xl border border-neutral-300 transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
                    >
                      <Minus className="h-4 w-4" />
                    </button>

                    <span className="min-w-8 text-center font-semibold">
                      {selectedProductQuantity}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setSelectedProductQuantity(
                          (currentValue) => currentValue + 1,
                        )
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-2xl border border-neutral-300 transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Total do item
                    </p>

                    <p className="text-xl font-semibold text-[var(--menuzi-brand-text)] dark:text-[var(--menuzi-brand-text)]">
                      {formatMoney(selectedProductTotal)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddConfiguredProduct}
                  className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--menuzi-brand)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--menuzi-brand-hover)]"
                >
                  Adicionar ao carrinho
                  <ShoppingBag className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {cartOpen && (
        <div className="fixed inset-0 z-50">
          <div
            onClick={() => setCartOpen(false)}
            className="absolute inset-0 bg-black/45 backdrop-blur-sm"
          />

          <div className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[1.75rem] bg-white shadow-2xl dark:bg-neutral-950 sm:bottom-6 sm:rounded-[1.75rem]">
            <div className="flex justify-center pt-3 sm:hidden">
              <span className="h-1.5 w-12 rounded-full bg-neutral-300 dark:bg-neutral-700" />
            </div>

            <div className="border-b border-neutral-200 px-5 pb-4 pt-4 dark:border-neutral-800 sm:px-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="h-5 w-5 text-[var(--menuzi-brand-text)]" />

                    <h3 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
                      Carrinho
                    </h3>

                    {cartItemsCount > 0 && (
                      <span className="rounded-full bg-[var(--menuzi-brand-soft)] px-2.5 py-1 text-xs font-bold text-[var(--menuzi-brand-text)]">
                        {cartItemsCount} {cartItemsCount === 1 ? "item" : "itens"}
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                    Confira seu pedido antes de finalizar.
                  </p>
                </div>

                <button
                  onClick={() => setCartOpen(false)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500 transition hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  aria-label="Fechar carrinho"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-neutral-50/70 p-4 dark:bg-neutral-950 sm:p-5">
              {cart.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-neutral-300 bg-white p-8 text-center dark:border-neutral-800 dark:bg-neutral-900">
                  <ShoppingBag className="mx-auto h-8 w-8 text-neutral-400" />

                  <h4 className="mt-3 font-semibold text-neutral-950 dark:text-neutral-50">
                    Carrinho vazio
                  </h4>

                  <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                    Escolha um produto no cardápio para começar seu pedido.
                  </p>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.cartId}
                    className="rounded-3xl border border-neutral-200 bg-white p-3 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 sm:p-4"
                  >
                    <div className="grid grid-cols-[64px_1fr_auto] gap-3">
                      <div className="h-16 w-16 overflow-hidden rounded-2xl bg-neutral-200 dark:bg-neutral-800">
                        {item.product.image_url ? (
                          <img
                            src={item.product.image_url}
                            alt={item.product.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div
                            className="flex h-full w-full items-center justify-center"
                            style={getProductImageFallbackStyle(brandColor)}
                          >
                            <ShoppingBag className="h-5 w-5 text-white/75" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0">
                        <h4 className="line-clamp-2 text-sm font-semibold leading-5 text-neutral-950 dark:text-neutral-50">
                          {item.product.name}
                        </h4>

                        <p className="mt-1 text-sm font-bold text-[var(--menuzi-brand-text)]">
                          {formatMoney(getCartItemUnitTotal(item))}
                        </p>

                        {item.selectedOptions.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {item.selectedOptions.slice(0, 3).map((option) => (
                              <span
                                key={option.optionItemId}
                                className="rounded-full bg-neutral-100 px-2 py-1 text-[10px] font-semibold text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400"
                              >
                                {option.optionName}
                              </span>
                            ))}

                            {item.selectedOptions.length > 3 && (
                              <span className="rounded-full bg-neutral-100 px-2 py-1 text-[10px] font-semibold text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
                                +{item.selectedOptions.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <button
                        onClick={() => removeCartItem(item.cartId)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-neutral-400 transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10"
                        aria-label={`Remover ${item.product.name}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1 rounded-2xl border border-neutral-200 bg-neutral-50 p-1 dark:border-neutral-800 dark:bg-neutral-950">
                        <button
                          onClick={() => decreaseCartItem(item.cartId)}
                          className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-neutral-700 shadow-sm transition hover:bg-neutral-100 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
                          aria-label="Diminuir quantidade"
                        >
                          <Minus className="h-4 w-4" />
                        </button>

                        <span className="min-w-7 text-center text-sm font-bold text-neutral-950 dark:text-neutral-50">
                          {item.quantity}
                        </span>

                        <button
                          onClick={() => increaseCartItem(item.cartId)}
                          disabled={!openNow}
                          className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-neutral-700 shadow-sm transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
                          aria-label="Aumentar quantidade"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>

                      <p className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
                        {formatMoney(getCartItemTotal(item))}
                      </p>
                    </div>

                    <textarea
                      placeholder="Observação para este item"
                      value={item.notes}
                      onChange={(e) =>
                        updateCartItemNotes(item.cartId, e.target.value)
                      }
                      rows={2}
                      className="mt-3 w-full resize-none rounded-2xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-[var(--menuzi-brand)] dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50"
                    />
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950 sm:p-5">
              <div className="mb-4 space-y-2 rounded-3xl bg-neutral-50 p-4 dark:bg-neutral-900">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-neutral-500 dark:text-neutral-400">
                    Subtotal
                  </span>

                  <span className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
                    {formatMoney(cartTotal)}
                  </span>
                </div>

                <p className="text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                  A taxa de entrega será calculada na próxima etapa, se você
                  escolher delivery.
                </p>
              </div>

              <button
                onClick={() => setCheckoutOpen(true)}
                disabled={cart.length === 0 || !openNow}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--menuzi-brand)] px-4 text-sm font-bold text-white shadow-lg shadow-neutral-950/10 transition hover:bg-[var(--menuzi-brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {openNow ? "Finalizar pedido" : "Loja fechada"}
                {openNow && <ArrowRight className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {checkoutOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain px-3 py-3 sm:px-4 sm:py-8">
          <div
            onClick={() => setCheckoutOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
          />

          <div className="relative z-10 mx-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-hidden rounded-[2rem] bg-white shadow-2xl dark:bg-neutral-950 sm:max-h-[calc(100dvh-4rem)]">
            <div className="border-b border-neutral-200 px-5 pb-4 pt-5 dark:border-neutral-800 sm:px-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <ReceiptText className="h-5 w-5 text-[var(--menuzi-brand-text)]" />

                    <h3 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
                      Finalizar pedido
                    </h3>
                  </div>

                  <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                    Informe seus dados para o restaurante receber seu pedido.
                  </p>
                </div>

                <button
                  onClick={() => setCheckoutOpen(false)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500 transition hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  aria-label="Fechar finalização"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="max-h-[calc(100dvh-10.5rem)] space-y-4 overflow-y-auto bg-neutral-50/70 p-5 dark:bg-neutral-950 sm:max-h-[calc(100dvh-13rem)]">
              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Nome
                </label>

                <input
                  type="text"
                  placeholder="Digite seu nome"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Telefone / WhatsApp
                </label>

                <input
                  type="text"
                  placeholder="Ex: 31999999999"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-neutral-200 bg-white p-4 transition hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800/70">
                <input
                  type="checkbox"
                  checked={whatsappOptIn}
                  onChange={(e) => setWhatsappOptIn(e.target.checked)}
                  className="mt-1 h-5 w-5 rounded border-neutral-300 accent-[var(--menuzi-brand)]"
                />

                <span>
                  <span className="block text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    Receber atualizações pelo WhatsApp
                  </span>

                  <span className="mt-1 block text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                    Avisos sobre confirmação, preparo e entrega do pedido.
                  </span>
                </span>
              </label>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Tipo de pedido
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOrderType("pickup")}
                    className={`h-11 rounded-xl border px-3 text-sm font-semibold transition ${
                      orderType === "pickup"
                        ? "border-[var(--menuzi-brand)] bg-[var(--menuzi-brand)] text-white"
                        : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    }`}
                  >
                    Retirada
                  </button>

                  <button
                    type="button"
                    onClick={() => setOrderType("delivery")}
                    className={`h-11 rounded-xl border px-3 text-sm font-semibold transition ${
                      orderType === "delivery"
                        ? "border-[var(--menuzi-brand)] bg-[var(--menuzi-brand)] text-white"
                        : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    }`}
                  >
                    Delivery
                  </button>
                </div>
              </div>

              {orderType === "pickup" && pickupMinimumOrder > 0 && (
                <div
                  className={`rounded-2xl border p-4 ${
                    pickupMinimumMissing
                      ? "border-yellow-200 bg-yellow-50 dark:border-yellow-500/20 dark:bg-yellow-500/10"
                      : "border-green-200 bg-green-50 dark:border-green-500/20 dark:bg-green-500/10"
                  }`}
                >
                  <p
                    className={`text-sm font-semibold ${
                      pickupMinimumMissing
                        ? "text-yellow-700 dark:text-yellow-400"
                        : "text-green-700 dark:text-green-400"
                    }`}
                  >
                    Pedido mínimo para retirada:{" "}
                    {formatMoney(pickupMinimumOrder)}
                  </p>

                  {pickupMinimumMissing ? (
                    <p className="mt-1 text-sm text-yellow-700/80 dark:text-yellow-300">
                      Faltam {formatMoney(pickupMinimumOrder - cartTotal)} para
                      finalizar como retirada.
                    </p>
                  ) : (
                    <p className="mt-1 text-sm text-green-700/80 dark:text-green-300">
                      Pedido mínimo atingido.
                    </p>
                  )}
                </div>
              )}

              {orderType === "delivery" && (
                <div className="space-y-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      CEP
                    </label>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Ex: 31130000"
                        value={deliveryZipCode}
                        onChange={(e) => {
                          setDeliveryZipCode(e.target.value);
                          resetDeliveryCalculation();
                        }}
                        className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />

                      <button
                        type="button"
                        onClick={handleSearchZipCode}
                        className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-neutral-950 px-4 text-sm font-semibold text-white transition hover:bg-neutral-800 dark:bg-[var(--menuzi-brand)] dark:hover:bg-[var(--menuzi-brand-hover)]"
                      >
                        Buscar
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Rua / Endereço
                    </label>

                    <input
                      type="text"
                      placeholder="Rua / Endereço"
                      value={deliveryAddress}
                      onChange={(e) => {
                        setDeliveryAddress(e.target.value);
                        resetDeliveryCalculation();
                      }}
                      className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                        Número
                      </label>

                      <input
                        type="text"
                        placeholder="Ex: 724"
                        value={deliveryNumber}
                        onChange={(e) => {
                          setDeliveryNumber(e.target.value);
                          resetDeliveryCalculation();
                        }}
                        className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                        Bairro
                      </label>

                      <input
                        type="text"
                        placeholder="Ex: Cachoeirinha"
                        value={deliveryNeighborhood}
                        onChange={(e) => {
                          setDeliveryNeighborhood(e.target.value);
                          resetDeliveryCalculation();
                        }}
                        className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Complemento
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: Apto 202, bloco B"
                      value={deliveryComplement}
                      onChange={(e) => {
                        setDeliveryComplement(e.target.value);
                        resetDeliveryCalculation();
                      }}
                      className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Ponto de referência
                    </label>

                    <input
                      type="text"
                      placeholder="Ex: Próximo ao mercado"
                      value={deliveryReference}
                      onChange={(e) => {
                        setDeliveryReference(e.target.value);
                        resetDeliveryCalculation();
                      }}
                      className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleCalculateDelivery}
                    disabled={calculatingDelivery}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[var(--menuzi-brand)] dark:hover:bg-[var(--menuzi-brand-hover)]"
                  >
                    <Truck className="h-4 w-4" />
                    {calculatingDelivery
                      ? "Calculando entrega..."
                      : "Calcular entrega"}
                  </button>

                  {deliveryCalculated && (
                    <div className="rounded-2xl border border-green-200 bg-green-50 p-4 dark:border-green-500/20 dark:bg-green-500/10">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600 dark:text-green-400" />

                        <div>
                          <p className="text-sm font-semibold text-green-700 dark:text-green-400">
                            Entrega disponível
                          </p>

                          <div className="mt-2 space-y-1 text-sm text-green-700/90 dark:text-green-300">
                            {deliveryDistanceKm !== null && (
                              <p>
                                Distância aproximada:{" "}
                                <strong>
                                  {deliveryDistanceKm.toLocaleString("pt-BR")}{" "}
                                  km
                                </strong>
                              </p>
                            )}

                            {deliveryRuleName && (
                              <p>
                                Faixa: <strong>{deliveryRuleName}</strong>
                              </p>
                            )}

                            <p>
                              Taxa de entrega:{" "}
                              <strong>{formatMoney(deliveryFee)}</strong>
                            </p>

                            {deliveryEstimatedTime && (
                              <p>
                                Tempo estimado:{" "}
                                <strong>{deliveryEstimatedTime}</strong>
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {orderType === "delivery" && (
                <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <div className="mb-3">
                    <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                      Forma de pagamento
                    </p>
                    <p className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                      Informe como o pedido será pago na entrega.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRequestedPaymentMethod("pix")}
                      className={`flex min-h-16 items-center gap-3 rounded-2xl border p-3 text-left transition ${
                        requestedPaymentMethod === "pix"
                          ? "border-[var(--menuzi-brand)] bg-[var(--menuzi-brand-soft)] text-[var(--menuzi-brand-text)] dark:border-[var(--menuzi-brand-border)] dark:bg-[var(--menuzi-brand-soft)] dark:text-[var(--menuzi-brand-text)]"
                          : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                      }`}
                    >
                      <QrCode className="h-5 w-5 shrink-0" />
                      <span className="text-sm font-semibold">Pix</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRequestedPaymentMethod("credit_card")}
                      className={`flex min-h-16 items-center gap-3 rounded-2xl border p-3 text-left transition ${
                        requestedPaymentMethod === "credit_card"
                          ? "border-[var(--menuzi-brand)] bg-[var(--menuzi-brand-soft)] text-[var(--menuzi-brand-text)] dark:border-[var(--menuzi-brand-border)] dark:bg-[var(--menuzi-brand-soft)] dark:text-[var(--menuzi-brand-text)]"
                          : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                      }`}
                    >
                      <CreditCard className="h-5 w-5 shrink-0" />
                      <span className="text-sm font-semibold">
                        Crédito
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRequestedPaymentMethod("debit_card")}
                      className={`flex min-h-16 items-center gap-3 rounded-2xl border p-3 text-left transition ${
                        requestedPaymentMethod === "debit_card"
                          ? "border-[var(--menuzi-brand)] bg-[var(--menuzi-brand-soft)] text-[var(--menuzi-brand-text)] dark:border-[var(--menuzi-brand-border)] dark:bg-[var(--menuzi-brand-soft)] dark:text-[var(--menuzi-brand-text)]"
                          : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                      }`}
                    >
                      <CreditCard className="h-5 w-5 shrink-0" />
                      <span className="text-sm font-semibold">Débito</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRequestedPaymentMethod("money")}
                      className={`flex min-h-16 items-center gap-3 rounded-2xl border p-3 text-left transition ${
                        requestedPaymentMethod === "money"
                          ? "border-[var(--menuzi-brand)] bg-[var(--menuzi-brand-soft)] text-[var(--menuzi-brand-text)] dark:border-[var(--menuzi-brand-border)] dark:bg-[var(--menuzi-brand-soft)] dark:text-[var(--menuzi-brand-text)]"
                          : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                      }`}
                    >
                      <Banknote className="h-5 w-5 shrink-0" />
                      <span className="text-sm font-semibold">Dinheiro</span>
                    </button>
                  </div>

                  {requestedPaymentMethod === "money" && (
                    <div className="mt-4">
                      <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                        Troco para quanto?
                      </label>

                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="Ex: 100,00"
                        value={cashChangeFor}
                        onChange={(e) => setCashChangeFor(e.target.value)}
                        className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                      />

                      <p className="mt-2 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                        Informe o valor que o cliente vai pagar para o motoboy
                        saber quanto troco levar. Se não precisar de troco,
                        informe o valor exato do pedido.
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Observação do pedido
                </label>

                <textarea
                  placeholder={
                    orderType === "delivery"
                      ? "Ex: tocar interfone, entregar na portaria..."
                      : "Ex: retirar no balcão, troco para R$100..."
                  }
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  rows={3}
                  className="w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-neutral-500 dark:text-neutral-400">
                      Subtotal
                    </span>

                    <span className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                      {formatMoney(cartTotal)}
                    </span>
                  </div>

                  {orderType === "delivery" && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-neutral-500 dark:text-neutral-400">
                        Taxa de entrega
                      </span>

                      <span className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        {deliveryCalculated
                          ? formatMoney(deliveryFee)
                          : "Calcule a entrega"}
                      </span>
                    </div>
                  )}

                  {orderType === "delivery" && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-neutral-500 dark:text-neutral-400">
                        Pagamento
                      </span>

                      <span className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        {getRequestedPaymentMethodLabel(requestedPaymentMethod)}
                      </span>
                    </div>
                  )}

                  {orderType === "delivery" &&
                    requestedPaymentMethod === "money" &&
                    cashChangeFor && (
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-neutral-500 dark:text-neutral-400">
                          Troco para
                        </span>

                        <span className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                          {formatMoney(parseMoneyInput(cashChangeFor) || 0)}
                        </span>
                      </div>
                    )}

                  <div className="border-t border-neutral-200 pt-2 dark:border-neutral-800">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-neutral-500 dark:text-neutral-400">
                        Total
                      </span>

                      <span className="text-xl font-semibold text-[var(--menuzi-brand-text)] dark:text-[var(--menuzi-brand-text)]">
                        {formatMoney(checkoutTotal)}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400">
                  {orderType === "delivery"
                    ? "Seu pedido será enviado ao restaurante como entrega."
                    : "Seu pedido será enviado ao restaurante para retirada."}
                </p>
              </div>

              <button
                onClick={handleCreatePanelOrder}
                disabled={
                  submittingOrder ||
                  pickupMinimumMissing ||
                  (orderType === "delivery" && !deliveryCalculated)
                }
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--menuzi-brand)] px-4 text-sm font-bold text-white shadow-xl shadow-black/10 transition hover:-translate-y-0.5 hover:bg-[var(--menuzi-brand-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submittingOrder ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enviando pedido...
                  </>
                ) : (
                  <>
                    Confirmar pedido
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {infoOpen && (
        <div className="fixed inset-0 z-50">
          <div
            onClick={() => setInfoOpen(false)}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />

          <div className="absolute inset-x-4 top-24 mx-auto max-w-md rounded-[2rem] bg-white p-5 shadow-2xl dark:bg-neutral-950">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[var(--menuzi-brand)]">
                  {company.logo_url ? (
                    <img
                      src={company.logo_url}
                      alt={company.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Store className="h-6 w-6 text-white" />
                  )}
                </div>

                <div>
                  <h3 className="text-lg font-semibold">{company.name}</h3>

                  <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                    Informações do estabelecimento.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setInfoOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 transition hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {company.public_message && (
                <div className="rounded-2xl border border-[var(--menuzi-brand-border)] bg-[var(--menuzi-brand-soft)] p-4 dark:border-[var(--menuzi-brand-border)] dark:bg-[var(--menuzi-brand-soft)]">
                  <p className="text-xs text-[var(--menuzi-brand-text)] dark:text-[var(--menuzi-brand-text)]">
                    Mensagem
                  </p>

                  <p className="mt-1 text-sm font-medium text-[var(--menuzi-brand-text)] dark:text-[var(--menuzi-brand-text)]">
                    {company.public_message}
                  </p>
                </div>
              )}

              {company.address && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Endereço
                  </p>

                  <p className="mt-1 text-sm font-medium">{company.address}</p>
                </div>
              )}

              {(company.city || company.state) && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Localização
                  </p>

                  <p className="mt-1 text-sm font-medium">
                    {[company.city, company.state].filter(Boolean).join(" - ")}
                  </p>
                </div>
              )}

              {company.opening_time && company.closing_time && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Horário de funcionamento
                  </p>

                  <p className="mt-1 text-sm font-medium">
                    {formatMenuTime(company.opening_time)} às{" "}
                    {formatMenuTime(company.closing_time)}
                  </p>

                  <p
                    className={`mt-2 text-xs font-semibold ${
                      openNow
                        ? "text-green-600 dark:text-green-400"
                        : "text-red-600 dark:text-red-400"
                    }`}
                  >
                    {getOpeningStatusText()}
                  </p>
                </div>
              )}

              {preparationTimeLabel && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Tempo médio de preparo
                  </p>

                  <p className="mt-1 text-sm font-medium">
                    {preparationTimeLabel}
                  </p>
                </div>
              )}

              {pickupMinimumOrder > 0 && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Pedido mínimo para retirada
                  </p>

                  <p className="mt-1 text-sm font-medium">
                    {formatMoney(pickupMinimumOrder)}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function getOrderHistoryMoney(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function getOrderHistoryDateTime(value: string | null | undefined) {
  if (!value) return "-";

  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getOrderHistoryStatusLabel(status: string | null | undefined) {
  const labels: Record<string, string> = {
    pending: "Aguardando confirmação",
    accepted: "Aceito",
    preparing: "Em preparo",
    ready: "Pronto",
    out_for_delivery: "Saiu para entrega",
    delivered: "Entregue",
    finished: "Finalizado",
    closed: "Finalizado",
    canceled: "Cancelado",
    refused: "Recusado",
  };

  if (!status) return "Aguardando";

  return labels[status] || status;
}

function getOrderHistoryKitchenStatusLabel(status: string | null | undefined) {
  const labels: Record<string, string> = {
    pending: "Aguardando cozinha",
    preparing: "Em preparo",
    ready: "Pronto",
    delivered: "Entregue",
    canceled: "Cancelado",
  };

  if (!status) return null;

  return labels[status] || status;
}

function getOrderHistoryPaymentStatusLabel(status: string | null | undefined) {
  const labels: Record<string, string> = {
    pending: "Pagamento pendente",
    paid: "Pago",
    canceled: "Cancelado",
    refunded: "Estornado",
  };

  if (!status) return null;

  return labels[status] || status;
}

function getOrderHistoryTypeLabel(orderType: string | null | undefined) {
  const labels: Record<string, string> = {
    pickup: "Retirada",
    delivery: "Delivery",
    counter: "Balcão",
    table: "Mesa",
  };

  if (!orderType) return "Pedido";

  return labels[orderType] || orderType;
}


type OrderHistoryTimelineStep = {
  label: string;
  completed: boolean;
  current: boolean;
};

function isPublicHistoryOrderCanceled(order: PublicOrderHistoryOrder) {
  return (
    order.status === "canceled" ||
    order.status === "refused" ||
    order.paymentStatus === "canceled" ||
    order.paymentStatus === "refunded" ||
    order.kitchenStatus === "canceled"
  );
}

function isStatusIn(value: string | null | undefined, statuses: string[]) {
  return Boolean(value && statuses.includes(value));
}

function getOrderHistoryTimelineSteps(
  order: PublicOrderHistoryOrder,
): OrderHistoryTimelineStep[] {
  if (isPublicHistoryOrderCanceled(order)) {
    return [];
  }

  const isDelivery = order.orderType === "delivery";

  const accepted =
    isStatusIn(order.status, [
      "accepted",
      "confirmed",
      "preparing",
      "ready",
      "out_for_delivery",
      "delivered",
      "finished",
      "closed",
    ]) ||
    isStatusIn(order.kitchenStatus, [
      "pending",
      "preparing",
      "ready",
      "delivered",
    ]);

  const preparing =
    isStatusIn(order.status, [
      "preparing",
      "ready",
      "out_for_delivery",
      "delivered",
      "finished",
      "closed",
    ]) || isStatusIn(order.kitchenStatus, ["preparing", "ready", "delivered"]);

  const ready =
    isStatusIn(order.status, [
      "ready",
      "out_for_delivery",
      "delivered",
      "finished",
      "closed",
    ]) || isStatusIn(order.kitchenStatus, ["ready", "delivered"]);

  const outForDelivery = isStatusIn(order.status, [
    "out_for_delivery",
    "delivered",
    "finished",
    "closed",
  ]);

  const finished =
    isStatusIn(order.status, ["delivered", "finished", "closed"]) ||
    order.kitchenStatus === "delivered";

  const baseSteps = isDelivery
    ? [
        {
          label: "Pedido aceito",
          completed: accepted,
        },
        {
          label: "Em preparo",
          completed: preparing,
        },
        {
          label: "Pedido pronto",
          completed: ready,
        },
        {
          label: "Saiu pra entrega",
          completed: outForDelivery,
        },
        {
          label: "Entregue",
          completed: finished,
        },
      ]
    : [
        {
          label: "Pedido aceito",
          completed: accepted,
        },
        {
          label: "Em preparo",
          completed: preparing,
        },
        {
          label: "Pedido pronto",
          completed: ready,
        },
        {
          label: "Finalizado",
          completed: finished,
        },
      ];

  const firstPendingIndex = baseSteps.findIndex((step) => !step.completed);
  const currentIndex =
    firstPendingIndex === -1 ? baseSteps.length - 1 : firstPendingIndex;

  return baseSteps.map((step, index) => ({
    ...step,
    current: index === currentIndex,
  }));
}

function getOrderHistoryCurrentLabel(order: PublicOrderHistoryOrder) {
  if (isPublicHistoryOrderCanceled(order)) {
    if (order.paymentStatus === "refunded") return "Pagamento estornado";
    if (order.status === "refused") return "Pedido recusado";

    return "Pedido cancelado";
  }

  const steps = getOrderHistoryTimelineSteps(order);
  const currentStep = steps.find((step) => step.current);

  return currentStep?.label || getOrderHistoryStatusLabel(order.status);
}

function OrderHistoryStatusTimeline({
  order,
}: {
  order: PublicOrderHistoryOrder;
}) {
  if (isPublicHistoryOrderCanceled(order)) {
    return (
      <div className="mt-4 rounded-3xl border border-red-200 bg-red-50/70 p-4 dark:border-red-500/20 dark:bg-red-500/10">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-red-600 shadow-sm dark:bg-neutral-950 dark:text-red-400">
            <AlertTriangle className="h-5 w-5" />
          </div>

          <div className="min-w-0">
            <p className="text-sm font-semibold text-red-700 dark:text-red-300">
              {getOrderHistoryCurrentLabel(order)}
            </p>

            <p className="mt-1 text-xs leading-5 text-red-700/80 dark:text-red-300/80">
              O pedido não seguirá na linha do tempo. Entre em contato com o
              estabelecimento caso precise de mais informações.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const steps = getOrderHistoryTimelineSteps(order);
  const currentLabel = getOrderHistoryCurrentLabel(order);

  return (
    <div className="mt-4 rounded-3xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-neutral-400">
            Status do pedido
          </p>

          <p className="mt-1 text-base font-semibold text-neutral-950 dark:text-neutral-50">
            {currentLabel}
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--menuzi-brand-soft)] px-3 py-1 text-xs font-bold text-[var(--menuzi-brand-text)]">
          <Clock className="h-3.5 w-3.5" />
          Em tempo real
        </span>
      </div>

      <div className="mt-5 space-y-0">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          const isActive = step.completed || step.current;

          return (
            <div
              key={`${order.id}-premium-status-${step.label}`}
              className="grid grid-cols-[32px_1fr] gap-3"
            >
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full ring-4 ring-white dark:ring-neutral-950 ${
                    step.completed
                      ? "bg-[var(--menuzi-brand)] text-white"
                      : step.current
                        ? "bg-white text-[var(--menuzi-brand-text)] ring-[var(--menuzi-brand-border)] dark:bg-neutral-950"
                        : "bg-neutral-200 text-neutral-400 dark:bg-neutral-800 dark:text-neutral-500"
                  }`}
                >
                  {step.completed ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-current" />
                  )}
                </span>

                {!isLast && (
                  <span
                    className={`h-9 w-px ${
                      isActive
                        ? "bg-[var(--menuzi-brand)]"
                        : "bg-neutral-200 dark:bg-neutral-800"
                    }`}
                  />
                )}
              </div>

              <div className="pb-5">
                <p
                  className={`text-sm font-semibold ${
                    isActive
                      ? "text-neutral-950 dark:text-neutral-50"
                      : "text-neutral-400 dark:text-neutral-600"
                  }`}
                >
                  {step.label}
                </p>

                {step.current && (
                  <p className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                    Essa é a etapa atual do seu pedido.
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}


function getOrderLoyaltyPoints(
  loyalty: PublicOrderHistoryLoyalty | null,
  orderId: string,
) {
  if (!loyalty?.orderPoints?.length) return 0;

  const currentOrder = loyalty.orderPoints.find(
    (orderPoint) => orderPoint.orderId === orderId,
  );

  return Number(currentOrder?.points || 0);
}

function PublicLoyaltySummaryCard({
  loyalty,
  formatMoney,
}: {
  loyalty: PublicOrderHistoryLoyalty;
  formatMoney: (value: number | null | undefined) => string;
}) {
  const pointsToRedeem = Number(loyalty.pointsToRedeem || 0);
  const discountValue = Number(loyalty.discountValue || 0);
  const moneyPerPoint = Number(loyalty.moneyPerPoint || 0);

  return (
    <div className="mt-5 overflow-hidden rounded-3xl border border-[var(--menuzi-brand-border)] bg-white shadow-sm dark:border-[var(--menuzi-brand-border)] dark:bg-neutral-900">
      <div className="bg-[var(--menuzi-brand-soft)] p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[var(--menuzi-brand-text)] shadow-sm dark:bg-neutral-950">
            <Gift className="h-5 w-5" />
          </div>

          <div className="min-w-0">
            <p className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
              Seus pontos de fidelidade
            </p>

            <p className="mt-1 text-xs leading-5 text-neutral-600 dark:text-neutral-300">
              {loyalty.customerFound
                ? "Saldo calculado com base nos pedidos feitos neste telefone."
                : "Você ainda não possui pontos vinculados a este telefone."}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 p-4">
        <div className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-950">
          <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            Saldo
          </p>

          <p className="mt-1 text-lg font-bold text-[var(--menuzi-brand-text)]">
            {Number(loyalty.pointsBalance || 0)} pts
          </p>
        </div>

        <div className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-950">
          <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            Ganhos
          </p>

          <p className="mt-1 text-lg font-bold text-neutral-950 dark:text-neutral-50">
            {Number(loyalty.totalAddedPoints || 0)}
          </p>
        </div>

        <div className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-950">
          <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            Usados
          </p>

          <p className="mt-1 text-lg font-bold text-neutral-950 dark:text-neutral-50">
            {Number(loyalty.totalRedeemedPoints || 0)}
          </p>
        </div>
      </div>

      {(pointsToRedeem > 0 || moneyPerPoint > 0 || loyalty.description) && (
        <div className="border-t border-neutral-100 px-4 py-4 dark:border-neutral-800">
          {loyalty.rewardAvailable ? (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-3 dark:border-green-500/20 dark:bg-green-500/10">
              <p className="text-sm font-semibold text-green-700 dark:text-green-300">
                Você já tem pontos para resgatar.
              </p>

              {discountValue > 0 && (
                <p className="mt-1 text-xs leading-5 text-green-700/80 dark:text-green-300/80">
                  Fale com o restaurante para usar {formatMoney(discountValue)} de desconto.
                </p>
              )}
            </div>
          ) : pointsToRedeem > 0 ? (
            <p className="text-sm leading-6 text-neutral-600 dark:text-neutral-300">
              Faltam{" "}
              <strong className="text-neutral-950 dark:text-neutral-50">
                {Number(loyalty.pointsMissingToRedeem || 0)} pontos
              </strong>{" "}
              para liberar o próximo resgate
              {discountValue > 0 ? ` de ${formatMoney(discountValue)}` : ""}.
            </p>
          ) : null}

          {loyalty.description ? (
            <p className="mt-2 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
              {loyalty.description}
            </p>
          ) : moneyPerPoint > 0 ? (
            <p className="mt-2 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
              A cada {formatMoney(moneyPerPoint)} em compras, você ganha 1 ponto.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

function getDigitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

function PublicStoreReviewsModal({
  open,
  onClose,
  companyName,
  summary,
  reviews,
}: {
  open: boolean;
  onClose: () => void;
  companyName: string;
  summary: PublicStoreReviewSummary;
  reviews: PublicStoreReview[];
}) {
  if (!open) return null;

  const averageLabel = summary.average.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const totalLabel =
    summary.total === 1 ? "1 avaliação" : `${summary.total} avaliações`;

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        aria-label="Fechar avaliações"
      />

      <div className="absolute inset-x-0 bottom-0 mx-auto max-h-[88vh] w-full max-w-2xl overflow-hidden rounded-t-[2rem] bg-white shadow-2xl dark:bg-neutral-950 sm:bottom-6 sm:rounded-[2rem]">
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 p-5 dark:border-neutral-800">
          <div>

            <h2 className="mt-1 text-2xl font-semibold tracking-tight">
              {companyName}
            </h2>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--menuzi-brand-soft)] px-3 py-1.5 text-sm font-bold text-[var(--menuzi-brand-text)] ring-1 ring-[var(--menuzi-brand-border)]">
                <Star className="h-4 w-4 fill-[var(--menuzi-brand)] text-[var(--menuzi-brand)]" />
                {averageLabel}
              </span>

              <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                {totalLabel} verificadas
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-neutral-200 bg-white text-neutral-600 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
            aria-label="Fechar avaliações"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[calc(88vh-120px)] overflow-y-auto p-5">
          {reviews.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-neutral-300 bg-neutral-50 p-8 text-center dark:border-neutral-800 dark:bg-neutral-900">
              <Star className="mx-auto h-8 w-8 text-neutral-400" />

              <h3 className="mt-3 font-semibold">
                Nenhum comentário publicado
              </h3>

              <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                A loja já possui média de avaliação, mas ainda não há comentários
                públicos para exibir.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((review) => (
                <div
                  key={review.id}
                  className="rounded-3xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                        {review.customerDisplayName || "Cliente verificado"}
                      </p>

                      <p className="mt-0.5 text-xs text-neutral-400">
                        {formatPublicReviewDate(review.createdAt)}
                      </p>
                    </div>

                    <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[var(--menuzi-brand-text)] ring-1 ring-neutral-200 dark:bg-neutral-950 dark:ring-neutral-800">
                      Pedido verificado
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, index) => {
                      const starValue = index + 1;

                      return (
                        <Star
                          key={starValue}
                          className={`h-4 w-4 ${
                            starValue <= review.rating
                              ? "fill-[var(--menuzi-brand)] text-[var(--menuzi-brand)]"
                              : "text-neutral-300 dark:text-neutral-700"
                          }`}
                        />
                      );
                    })}
                  </div>

                  <p className="mt-3 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                    {review.comment ||
                      `Cliente avaliou a experiência com ${review.rating} estrela${
                        review.rating === 1 ? "" : "s"
                      }.`}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OrderHistoryModal({
  open,
  onClose,
  slug,
  companyName,
  onReorder,
}: {
  open: boolean;
  onClose: () => void;
  slug: string;
  companyName: string;
  onReorder: (order: PublicOrderHistoryOrder) => void;
}) {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orders, setOrders] = useState<PublicOrderHistoryOrder[]>([]);
  const [loyalty, setLoyalty] = useState<PublicOrderHistoryLoyalty | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const supabase = useMemo(() => createClient(), []);

  async function fetchOrderHistory(silent = false) {
    const name = customerName.trim();
    const phone = customerPhone.trim();
    const normalizedPhone = getDigitsOnly(phone);

    if (name.length < 3 || normalizedPhone.length < 10) {
      return;
    }

    if (!silent) {
      setLoading(true);
    }

    try {
      const response = await fetch("/api/public-orders/history", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          slug,
          name,
          phone,
        }),
      });

      const result = (await response.json()) as PublicOrderHistoryResponse;

      if (!response.ok || !result.success) {
        if (!silent) {
          setErrorMessage(
            result.error || "Não foi possível buscar seus pedidos.",
          );
          setHasSearched(true);
        }

        return;
      }

      setOrders(Array.isArray(result.orders) ? result.orders : []);
      setLoyalty(result.loyalty || null);
      setHasSearched(true);
    } catch {
      if (!silent) {
        setErrorMessage("Erro inesperado ao buscar seus pedidos.");
        setHasSearched(true);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }

  async function handleSearchOrders(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = customerName.trim();
    const phone = customerPhone.trim();
    const normalizedPhone = getDigitsOnly(phone);

    setErrorMessage("");
    setHasSearched(false);
    setOrders([]);
    setLoyalty(null);

    if (name.length < 3) {
      setErrorMessage("Informe o nome usado no pedido.");
      return;
    }

    if (normalizedPhone.length < 10 || normalizedPhone.length > 13) {
      setErrorMessage("Informe um telefone válido com DDD.");
      return;
    }

    await fetchOrderHistory();
  }

  useEffect(() => {
    if (!open || !hasSearched || orders.length === 0) {
      return;
    }

    const currentOrderIds = new Set(orders.map((order) => order.id));

    const channel = supabase
      .channel(`public-menu-order-history-${slug}-${getDigitsOnly(customerPhone)}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
        },
        (payload) => {
          const changedOrder = payload.new as { id?: string } | null;
          const changedOrderId = changedOrder?.id;

          if (changedOrderId && !currentOrderIds.has(changedOrderId)) {
            return;
          }

          void fetchOrderHistory(true);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "order_items",
        },
        () => {
          void fetchOrderHistory(true);
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [open, hasSearched, orders, customerPhone, slug, supabase]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />

      <div className="absolute inset-x-3 top-4 mx-auto flex max-h-[94vh] max-w-2xl flex-col overflow-hidden rounded-[2rem] bg-white shadow-2xl dark:bg-neutral-950 sm:inset-x-4 sm:top-10">
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 bg-neutral-950 p-5 text-white dark:border-neutral-800">
          <div>
            <div className="flex items-center gap-2">
              <ReceiptText className="h-5 w-5 text-[var(--menuzi-brand-text)]" />
              <h3 className="text-lg font-semibold text-white">
                Histórico de pedidos
              </h3>
            </div>

            <p className="mt-1 text-sm leading-6 text-white/65">
              Consulte os pedidos feitos no cardápio digital de{" "}
              <strong>{companyName}</strong>.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/15"
            aria-label="Fechar histórico de pedidos"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5">
          <form
            onSubmit={handleSearchOrders}
            className="rounded-3xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Nome usado no pedido
                </label>

                <div className="flex h-11 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 transition focus-within:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950">
                  <User className="h-4 w-4 shrink-0 text-neutral-400" />

                  <input
                    type="text"
                    value={customerName}
                    onChange={(event) => setCustomerName(event.target.value)}
                    placeholder="Ex: Lucas Henrique"
                    className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Telefone / WhatsApp
                </label>

                <div className="flex h-11 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 transition focus-within:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950">
                  <Phone className="h-4 w-4 shrink-0 text-neutral-400" />

                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(event) => setCustomerPhone(event.target.value)}
                    placeholder="Ex: 31999999999"
                    className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-neutral-50"
                  />
                </div>
              </div>
            </div>

            {errorMessage && (
              <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
                <div className="flex gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--menuzi-brand)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--menuzi-brand-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Buscando pedidos...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  Buscar pedidos
                </>
              )}
            </button>

            <p className="mt-3 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
              Para sua segurança, a busca exige nome e telefone usados no
              pedido. O sistema não exibe endereço ou dados sensíveis.
            </p>
          </form>

          <div className="mt-5">

            {loyalty && (
              <div className="mb-4 rounded-3xl border border-[var(--menuzi-brand-border)] bg-white p-4 shadow-sm dark:border-[var(--menuzi-brand-border)] dark:bg-neutral-900">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-neutral-400">
                      Saldo de fidelidade
                    </p>

                    <p className="mt-1 text-sm leading-5 text-neutral-500 dark:text-neutral-400">
                      Pontos acumulados neste telefone.
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-2xl font-bold text-[var(--menuzi-brand-text)]">
                      {Number(loyalty.pointsBalance || 0)}
                    </p>

                    <p className="text-xs font-semibold text-neutral-400">
                      pontos
                    </p>
                  </div>
                </div>

                {Number(loyalty.pointsToRedeem || 0) > 0 && (
                  <div className="mt-3 rounded-2xl bg-neutral-50 px-3 py-2 text-xs leading-5 text-neutral-600 dark:bg-neutral-950 dark:text-neutral-300">
                    {loyalty.rewardAvailable ? (
                      <span>
                        Você já pode solicitar um resgate ao restaurante.
                      </span>
                    ) : (
                      <span>
                        Faltam{" "}
                        <strong>
                          {Number(loyalty.pointsMissingToRedeem || 0)}
                        </strong>{" "}
                        pontos para liberar o próximo resgate.
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {hasSearched && !loading && orders.length === 0 && (
              <div className="rounded-3xl border border-dashed border-neutral-300 p-6 text-center dark:border-neutral-800">
                <ShoppingBag className="mx-auto h-9 w-9 text-neutral-400" />

                <p className="mt-3 font-semibold text-neutral-950 dark:text-neutral-50">
                  Nenhum pedido encontrado
                </p>

                <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                  Confira se o nome e telefone são os mesmos usados no pedido.
                </p>
              </div>
            )}

            {orders.length > 0 && (
              <div className="space-y-3">
                {orders.map((order) => {
                  const kitchenStatus = getOrderHistoryKitchenStatusLabel(
                    order.kitchenStatus,
                  );
                  const paymentStatus = getOrderHistoryPaymentStatusLabel(
                    order.paymentStatus,
                  );
                  const loyaltyPoints = getOrderLoyaltyPoints(loyalty, order.id);

                  return (
                    <details
                      key={order.id}
                      className="group overflow-hidden rounded-3xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900"
                    >
                      <summary className="flex cursor-pointer list-none items-start justify-between gap-4 p-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-[var(--menuzi-brand-soft)] px-3 py-1 text-xs font-bold text-[var(--menuzi-brand-text)] dark:bg-[var(--menuzi-brand-soft)] dark:text-[var(--menuzi-brand-text)]">
                              Pedido #{order.orderNumber || "-"}
                            </span>

                            <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                              {getOrderHistoryTypeLabel(order.orderType)}
                            </span>
                          </div>

                          <p className="mt-3 font-semibold text-neutral-950 dark:text-neutral-50">
                            {getOrderHistoryCurrentLabel(order)}
                          </p>

                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" />
                              {getOrderHistoryDateTime(order.createdAt)}
                            </span>

                            {kitchenStatus && <span>{kitchenStatus}</span>}
                            {paymentStatus && <span>{paymentStatus}</span>}

                            {loyaltyPoints > 0 && (
                              <span className="font-semibold text-[var(--menuzi-brand-text)]">
                                +{loyaltyPoints} pts
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <p className="font-semibold text-[var(--menuzi-brand-text)] dark:text-[var(--menuzi-brand-text)]">
                            {getOrderHistoryMoney(order.total)}
                          </p>

                          <ChevronDown className="ml-auto mt-2 h-5 w-5 text-neutral-400 transition group-open:rotate-180" />
                        </div>
                      </summary>

                      <div className="border-t border-neutral-100 p-4 dark:border-neutral-800">
                        <OrderHistoryStatusTimeline order={order} />

                        <div className="mt-4 space-y-3">
                          {order.items.map((item) => (
                            <div
                              key={item.id}
                              className="rounded-2xl bg-neutral-50 p-3 dark:bg-neutral-950"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                                    {Number(item.quantity || 0)}x{" "}
                                    {item.productName || "Produto"}
                                  </p>

                                  {item.options.length > 0 && (
                                    <div className="mt-1 space-y-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                                      {item.options.map(
                                        (option, optionIndex) => (
                                          <p key={`${item.id}-${optionIndex}`}>
                                            + {option.optionName}
                                            {Number(option.priceDelta || 0) > 0
                                              ? ` (${getOrderHistoryMoney(option.priceDelta)})`
                                              : ""}
                                          </p>
                                        ),
                                      )}
                                    </div>
                                  )}

                                  {item.notes && (
                                    <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                                      Obs: {item.notes}
                                    </p>
                                  )}
                                </div>

                                <p className="shrink-0 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                                  {getOrderHistoryMoney(item.total)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-950">
                          <div className="flex justify-between text-sm text-neutral-500 dark:text-neutral-400">
                            <span>Subtotal</span>
                            <span>{getOrderHistoryMoney(order.subtotal)}</span>
                          </div>

                          {Number(order.deliveryFee || 0) > 0 && (
                            <div className="mt-2 flex justify-between text-sm text-neutral-500 dark:text-neutral-400">
                              <span>Entrega</span>
                              <span>
                                {getOrderHistoryMoney(order.deliveryFee)}
                              </span>
                            </div>
                          )}

                          {Number(order.discount || 0) > 0 && (
                            <div className="mt-2 flex justify-between text-sm text-neutral-500 dark:text-neutral-400">
                              <span>Desconto</span>
                              <span>
                                - {getOrderHistoryMoney(order.discount)}
                              </span>
                            </div>
                          )}

                          <div className="mt-3 flex justify-between border-t border-neutral-200 pt-3 text-sm font-bold text-neutral-950 dark:border-neutral-800 dark:text-neutral-50">
                            <span>Total</span>
                            <span>{getOrderHistoryMoney(order.total)}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onReorder(order)}
                          className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--menuzi-brand)] px-4 text-sm font-bold text-white transition hover:bg-[var(--menuzi-brand-hover)]"
                        >
                          <ShoppingBag className="h-4 w-4" />
                          Pedir novamente
                        </button>

                        <p className="mt-2 text-center text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                          Os itens serão adicionados ao carrinho com os preços atuais do cardápio.
                        </p>
                      </div>
                    </details>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function FeaturedProductCard({
  product,
  index,
  onAdd,
  formatMoney,
  disabled,
  hasOptions,
  brandColor,
}: {
  product: Product;
  index: number;
  onAdd: () => void;
  formatMoney: (value: number | null | undefined) => string;
  disabled?: boolean;
  hasOptions?: boolean;
  brandColor: string;
}) {
  return (
    <button
      type="button"
      onClick={onAdd}
      disabled={disabled}
      className="group w-[148px] shrink-0 text-left disabled:cursor-not-allowed disabled:opacity-60 sm:w-[172px]"
    >
      <div className="relative aspect-[1/1.08] overflow-hidden rounded-[1.7rem] bg-neutral-200 shadow-sm ring-1 ring-neutral-200 transition group-hover:-translate-y-0.5 group-hover:shadow-xl dark:bg-neutral-800 dark:ring-neutral-800">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center"
            style={getProductImageFallbackStyle(brandColor)}
          >
            <ShoppingBag className="h-8 w-8 text-white/70" />
          </div>
        )}

        <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/65 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 to-transparent" />

        <span className="absolute left-2.5 top-2.5 rounded-full bg-white/90 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-neutral-950 shadow-sm backdrop-blur">
          {index === 0 ? "Mais pedido" : hasOptions ? "Monte" : "Destaque"}
        </span>

        <div className="absolute inset-x-3 bottom-3">
          <p className="line-clamp-2 text-sm font-semibold leading-5 text-white">
            {product.name}
          </p>

          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-white">
              {formatMoney(product.price)}
            </span>

            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--menuzi-brand)] text-white shadow-lg">
              <Plus className="h-4 w-4" />
            </span>
          </div>
        </div>
      </div>

      <div className="mt-2 h-4">
        {hasOptions && (
          <p className="truncate text-[11px] font-semibold leading-4 text-[var(--menuzi-brand-text)]">
            Personalizável
          </p>
        )}
      </div>
    </button>
  );
}

function ProductCard({
  product,
  onAdd,
  formatMoney,
  getCategoryName,
  disabled,
  hasOptions,
  brandColor,
}: {
  product: Product;
  onAdd: () => void;
  formatMoney: (value: number | null | undefined) => string;
  getCategoryName: (product: Product) => string;
  disabled?: boolean;
  hasOptions?: boolean;
  brandColor: string;
}) {
  return (
    <button
      type="button"
      onClick={onAdd}
      disabled={disabled}
      className="group grid w-full grid-cols-[1fr_104px] gap-3 rounded-[1.65rem] border border-neutral-200 bg-white p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--menuzi-brand-border)] hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-800 dark:bg-neutral-900 sm:grid-cols-[1fr_132px] sm:gap-4 sm:p-4"
    >
      <div className="flex min-w-0 flex-col py-0.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="max-w-full truncate text-[11px] font-bold uppercase tracking-wide text-neutral-400">
              {getCategoryName(product)}
            </p>

            {hasOptions && (
              <span className="rounded-full bg-[var(--menuzi-brand-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--menuzi-brand-text)]">
                Personalizar
              </span>
            )}
          </div>

          <h3 className="mt-1.5 line-clamp-2 text-[15px] font-semibold leading-5 tracking-tight text-neutral-950 dark:text-neutral-50 sm:text-base">
            {product.name}
          </h3>

          {product.description && (
            <p className="mt-2 line-clamp-2 text-sm leading-5 text-neutral-500 dark:text-neutral-400">
              {product.description}
            </p>
          )}
        </div>

        <div className="mt-auto pt-3">
          {product.old_price && product.old_price > product.price && (
            <p className="text-xs text-neutral-400 line-through">
              {formatMoney(product.old_price)}
            </p>
          )}

          <div className="flex items-end justify-between gap-2">
            <p className="text-lg font-bold tracking-tight text-[var(--menuzi-brand-text)]">
              {formatMoney(product.price)}
            </p>

            <span className="hidden text-xs font-semibold text-neutral-400 sm:inline">
              tocar para adicionar
            </span>
          </div>
        </div>
      </div>

      <div className="relative h-[116px] overflow-hidden rounded-[1.35rem] bg-neutral-200 dark:bg-neutral-800 sm:h-32">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center"
            style={getProductImageFallbackStyle(brandColor)}
          >
            <ShoppingBag className="h-8 w-8 text-white/70" />
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/55 to-transparent" />

        <span className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-white text-neutral-950 shadow-lg transition group-hover:bg-[var(--menuzi-brand)] group-hover:text-white dark:bg-neutral-950 dark:text-neutral-50">
          <Plus className="h-4 w-4" />
        </span>
      </div>
    </button>
  );
}
