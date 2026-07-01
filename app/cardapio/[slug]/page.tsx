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
  Check,
  CheckCircle2,
  Banknote,
  CreditCard,
  QrCode,
  ChevronLeft,
  ChevronDown,
  Clock,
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

type PublicOrderHistoryResponse = {
  success: boolean;
  error?: string;
  orders?: PublicOrderHistoryOrder[];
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
            <ChevronLeft className="h-5 w-5" />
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
                        <Sparkles className="h-3.5 w-3.5" />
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

              <div className="grid grid-cols-3 gap-3">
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
                  <div className="mb-3 flex items-center gap-2">
                    <h3 className="text-lg font-semibold">
                      {group.category.name}
                    </h3>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-neutral-500 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
                      {group.products.length}
                    </span>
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
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />

          <div className="absolute inset-x-0 bottom-0 mx-auto max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-t-[2rem] bg-white shadow-2xl dark:bg-neutral-950 sm:bottom-6 sm:rounded-[2rem]">
            <div className="flex items-center justify-between border-b border-neutral-200 p-5 dark:border-neutral-800">
              <div>
                <h3 className="text-lg font-semibold">Seu pedido</h3>

                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  Revise os produtos antes de enviar.
                </p>
              </div>

              <button
                onClick={() => setCartOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 transition hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[55vh] space-y-3 overflow-y-auto p-5">
              {cart.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-neutral-300 p-8 text-center dark:border-neutral-800">
                  <ShoppingBag className="mx-auto h-8 w-8 text-neutral-400" />

                  <h4 className="mt-3 font-semibold">Carrinho vazio</h4>

                  <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                    Adicione produtos para montar seu pedido.
                  </p>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.cartId}
                    className="rounded-3xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h4 className="font-semibold">{item.product.name}</h4>

                        <p className="mt-1 text-sm text-[var(--menuzi-brand-text)] dark:text-[var(--menuzi-brand-text)]">
                          {formatMoney(getCartItemUnitTotal(item))}
                        </p>

                        {item.selectedOptions.length > 0 && (
                          <div className="mt-2 space-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                            {item.selectedOptions.map((option) => (
                              <p key={option.optionItemId}>
                                + {option.optionName}
                                {option.priceDelta > 0
                                  ? ` (${formatMoney(option.priceDelta)})`
                                  : ""}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        onClick={() => removeCartItem(item.cartId)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-red-500 transition hover:bg-red-50 dark:hover:bg-red-500/10"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => decreaseCartItem(item.cartId)}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-300 bg-white transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:hover:bg-neutral-800"
                        >
                          <Minus className="h-4 w-4" />
                        </button>

                        <span className="min-w-6 text-center text-sm font-semibold">
                          {item.quantity}
                        </span>

                        <button
                          onClick={() => increaseCartItem(item.cartId)}
                          disabled={!openNow}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-300 bg-white transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-neutral-700 dark:bg-neutral-950 dark:hover:bg-neutral-800"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>

                      <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                        {formatMoney(getCartItemTotal(item))}
                      </p>
                    </div>

                    <textarea
                      placeholder="Observação. Ex: sem cebola, sem molho..."
                      value={item.notes}
                      onChange={(e) =>
                        updateCartItemNotes(item.cartId, e.target.value)
                      }
                      rows={2}
                      className="mt-4 w-full resize-none rounded-2xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition placeholder:text-neutral-400 focus:border-[var(--menuzi-brand)] dark:border-neutral-700 dark:bg-neutral-950"
                    />
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-neutral-200 p-5 dark:border-neutral-800">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                  Total
                </span>

                <span className="text-2xl font-semibold text-[var(--menuzi-brand-text)] dark:text-[var(--menuzi-brand-text)]">
                  {formatMoney(cartTotal)}
                </span>
              </div>

              <button
                onClick={() => setCheckoutOpen(true)}
                disabled={cart.length === 0 || !openNow}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--menuzi-brand)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--menuzi-brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {openNow ? "Finalizar pedido" : "Loja fechada"}
              </button>

              <p className="mt-3 text-center text-xs text-neutral-500 dark:text-neutral-400">
                O pedido será enviado diretamente para o painel do restaurante.
              </p>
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

          <div className="relative z-10 mx-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-[2rem] bg-white p-5 shadow-2xl dark:bg-neutral-950 sm:max-h-[calc(100dvh-4rem)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold">Finalizar pedido</h3>

                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  Informe seus dados para enviar o pedido ao restaurante.
                </p>
              </div>

              <button
                onClick={() => setCheckoutOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 transition hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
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

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-green-200 bg-green-50 p-4 transition hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:hover:bg-green-500/15">
                <input
                  type="checkbox"
                  checked={whatsappOptIn}
                  onChange={(e) => setWhatsappOptIn(e.target.checked)}
                  className="mt-1 h-5 w-5 rounded border-green-300 accent-green-600"
                />

                <span>
                  <span className="block text-sm font-semibold text-green-800 dark:text-green-300">
                    Quero receber atualizações deste pedido pelo WhatsApp.
                  </span>

                  <span className="mt-1 block text-xs leading-5 text-green-700/80 dark:text-green-300/80">
                    O restaurante poderá enviar avisos como pedido aceito, em preparo, pronto e saiu para entrega.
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
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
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
                className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-[var(--menuzi-brand)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--menuzi-brand-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submittingOrder ? "Enviando pedido..." : "Confirmar pedido"}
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

  const confirmed =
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

  const paymentApproved =
    order.paymentStatus === "paid" ||
    isStatusIn(order.status, ["delivered", "finished", "closed"]);

  const prepared =
    isStatusIn(order.kitchenStatus, ["preparing", "ready", "delivered"]) ||
    isStatusIn(order.status, [
      "preparing",
      "ready",
      "out_for_delivery",
      "delivered",
      "finished",
      "closed",
    ]);

  const dispatched = isDelivery
    ? isStatusIn(order.status, ["out_for_delivery", "delivered", "finished", "closed"])
    : isStatusIn(order.kitchenStatus, ["ready", "delivered"]) ||
      isStatusIn(order.status, ["ready", "delivered", "finished", "closed"]);

  const finished =
    isStatusIn(order.status, ["delivered", "finished", "closed"]) ||
    order.kitchenStatus === "delivered";

  const baseSteps = [
    {
      label: "Pedido confirmado",
      completed: confirmed,
    },
    {
      label: "Pagamento aprovado",
      completed: paymentApproved,
    },
    {
      label: "Pedido preparado",
      completed: prepared,
    },
    {
      label: isDelivery ? "Enviando pedido" : "Pedido pronto",
      completed: dispatched,
    },
    {
      label: isDelivery ? "Entregar pedido" : "Finalizar pedido",
      completed: finished,
    },
  ];

  const currentIndex = Math.max(
    0,
    baseSteps.findIndex((step) => !step.completed),
  );

  return baseSteps.map((step, index) => ({
    ...step,
    current:
      baseSteps.every((currentStep) => currentStep.completed) &&
      index === baseSteps.length - 1
        ? true
        : index === currentIndex,
  }));
}

function OrderHistoryStatusTimeline({
  order,
}: {
  order: PublicOrderHistoryOrder;
}) {
  if (isPublicHistoryOrderCanceled(order)) {
    return (
      <div className="mt-4 border border-red-200 bg-white px-5 py-5 dark:border-red-500/20 dark:bg-neutral-950">
        <p className="text-xs font-bold uppercase tracking-[0.34em] text-neutral-800 dark:text-neutral-100">
          Status do pedido
        </p>

        <div className="mt-5 flex items-start gap-2 text-sm text-red-700 dark:text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />

          <div>
            <p className="font-semibold">
              {getOrderHistoryStatusLabel(order.status)}
            </p>

            <p className="mt-1 text-xs leading-5">
              Entre em contato com o estabelecimento caso precise de mais
              informações sobre este pedido.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const steps = getOrderHistoryTimelineSteps(order);

  return (
    <div className="mt-4 border border-neutral-200 bg-white px-5 py-6 dark:border-neutral-800 dark:bg-neutral-950">
      <p className="text-xs font-bold uppercase tracking-[0.34em] text-neutral-800 dark:text-neutral-100">
        Status do pedido
      </p>

      <div className="mt-9 overflow-x-auto pb-2">
        <div className="flex min-w-[820px] items-start px-2">
          {steps.map((step, index) => {
            const isLast = index === steps.length - 1;
            const isActive = step.completed || step.current;
            const nextStep = steps[index + 1];
            const nextIsActive = Boolean(nextStep?.completed || nextStep?.current);

            return (
              <div
                key={`${order.id}-status-timeline-page-${step.label}`}
                className="flex min-w-0 flex-1 items-start"
              >
                <div className="flex w-[122px] shrink-0 flex-col items-center text-center">
                  <span
                    className={`relative flex h-5 w-5 items-center justify-center rounded-full ${
                      isActive
                        ? "bg-[var(--menuzi-brand)]"
                        : "bg-neutral-300 dark:bg-neutral-700"
                    }`}
                  >
                    {step.current && (
                      <span className="absolute -inset-[5px] rounded-full border-2 border-[var(--menuzi-brand)]" />
                    )}
                  </span>

                  <span
                    className={`mt-7 block max-w-[112px] text-sm font-medium leading-5 ${
                      isActive
                        ? "text-neutral-800 dark:text-neutral-100"
                        : "text-neutral-300 dark:text-neutral-600"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>

                {!isLast && (
                  <div
                    className={`mt-2.5 h-px flex-1 ${
                      nextIsActive
                        ? "bg-[var(--menuzi-brand)]"
                        : "bg-neutral-200 dark:bg-neutral-800"
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}


function getDigitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

function OrderHistoryModal({
  open,
  onClose,
  slug,
  companyName,
}: {
  open: boolean;
  onClose: () => void;
  slug: string;
  companyName: string;
}) {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orders, setOrders] = useState<PublicOrderHistoryOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  if (!open) return null;

  async function handleSearchOrders(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = customerName.trim();
    const phone = customerPhone.trim();
    const normalizedPhone = getDigitsOnly(phone);

    setErrorMessage("");
    setHasSearched(false);
    setOrders([]);

    if (name.length < 3) {
      setErrorMessage("Informe o nome usado no pedido.");
      return;
    }

    if (normalizedPhone.length < 10 || normalizedPhone.length > 13) {
      setErrorMessage("Informe um telefone válido com DDD.");
      return;
    }

    setLoading(true);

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
        setErrorMessage(
          result.error || "Não foi possível buscar seus pedidos.",
        );
        setLoading(false);
        setHasSearched(true);
        return;
      }

      setOrders(Array.isArray(result.orders) ? result.orders : []);
      setHasSearched(true);
      setLoading(false);
    } catch {
      setErrorMessage("Erro inesperado ao buscar seus pedidos.");
      setLoading(false);
      setHasSearched(true);
    }
  }

  return (
    <div className="fixed inset-0 z-50">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />

      <div className="absolute inset-x-4 top-8 mx-auto flex max-h-[92vh] max-w-2xl flex-col overflow-hidden rounded-[2rem] bg-white shadow-2xl dark:bg-neutral-950 sm:top-14">
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 p-5 dark:border-neutral-800">
          <div>
            <div className="flex items-center gap-2">
              <ReceiptText className="h-5 w-5 text-[var(--menuzi-brand-text)]" />
              <h3 className="text-lg font-semibold text-neutral-950 dark:text-neutral-50">
                Histórico de pedidos
              </h3>
            </div>

            <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
              Consulte os pedidos feitos no cardápio digital de{" "}
              <strong>{companyName}</strong>.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 transition hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800"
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
                            {getOrderHistoryStatusLabel(order.status)}
                          </p>

                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" />
                              {getOrderHistoryDateTime(order.createdAt)}
                            </span>

                            {kitchenStatus && <span>{kitchenStatus}</span>}
                            {paymentStatus && <span>{paymentStatus}</span>}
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
      className="group min-w-0 text-left disabled:cursor-not-allowed disabled:opacity-60"
    >
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-neutral-200 shadow-sm transition group-hover:-translate-y-0.5 group-hover:shadow-lg dark:bg-neutral-800">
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

        <div className="absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/50 to-transparent" />

        <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-1 text-[9px] font-bold uppercase text-white backdrop-blur">
          {index === 0 ? "Mais pedido" : hasOptions ? "Monte" : "Destaque"}
        </span>
      </div>

      <div className="mt-2 min-w-0">
        <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
          {formatMoney(product.price)}
        </p>

        {product.old_price && product.old_price > product.price && (
          <p className="text-[11px] text-neutral-400 line-through">
            {formatMoney(product.old_price)}
          </p>
        )}

        {hasOptions && (
          <p className="mt-0.5 text-[11px] font-semibold text-purple-600 dark:text-purple-400">
            Personalizável
          </p>
        )}

        <h3 className="mt-1 line-clamp-2 text-sm leading-5 text-neutral-700 dark:text-neutral-300">
          {product.name}
        </h3>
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
      className="group grid w-full grid-cols-[1fr_112px] gap-4 rounded-3xl border border-neutral-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-800 dark:bg-neutral-900 sm:grid-cols-[1fr_132px]"
    >
      <div className="flex min-w-0 flex-col">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-neutral-400">
            {getCategoryName(product)}
          </p>

          <h3 className="mt-1 line-clamp-2 font-semibold leading-5 tracking-tight text-neutral-950 dark:text-neutral-50">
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

          <div className="flex items-center gap-2">
            <p className="text-base font-semibold text-[var(--menuzi-brand-text)] dark:text-[var(--menuzi-brand-text)]">
              {formatMoney(product.price)}
            </p>

            {hasOptions && (
              <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-bold text-purple-700 dark:bg-purple-500/10 dark:text-purple-400">
                Acréscimos
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="relative h-28 overflow-hidden rounded-2xl bg-neutral-200 dark:bg-neutral-800 sm:h-32">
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

        <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-neutral-950 shadow-lg transition group-hover:bg-[var(--menuzi-brand-hover)] group-hover:text-white dark:bg-neutral-950 dark:text-neutral-50">
          <Plus className="h-4 w-4" />
        </span>
      </div>
    </button>
  );
}
