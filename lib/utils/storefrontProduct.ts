import { PRODUCT_CONFIG } from '@/lib/product-config';
import type { PackOption, ProductConfig } from '@/types/product';

type StorefrontImage = ProductConfig['images'][number];

export interface StorefrontProduct extends ProductConfig {
  id: string;
  slug: string;
  netWeightGrams: number;
  isFeatured: boolean;
  status: string;
  inventoryStatus?: {
    sku: string;
    quantityAvailable: number;
    isInStock: boolean;
  };
}

/**
 * Maps a raw Firestore product API payload into a clean StorefrontProduct view model.
 * Converts integer paise amounts into rupees and ensures safe image/pack defaults.
 */
export function mapApiProductToStorefront(raw: any): StorefrontProduct {
  const isFlagship = raw?.slug === PRODUCT_CONFIG.id || raw?.id === PRODUCT_CONFIG.id;

  const packOptions: PackOption[] = Array.isArray(raw?.packOptions)
    ? raw.packOptions
        .filter((p: any) => p?.isActive !== false)
        .map((p: any) => {
          const price =
            typeof p.sellingPriceInPaise === 'number'
              ? Math.round(p.sellingPriceInPaise / 100)
              : Number(p.price) || 0;
          const compareAtPrice =
            typeof p.compareAtPriceInPaise === 'number'
              ? Math.round(p.compareAtPriceInPaise / 100)
              : typeof p.mrpInPaise === 'number'
              ? Math.round(p.mrpInPaise / 100)
              : p.compareAtPrice;

          return {
            id: p.id,
            name: p.name || 'Standard Pack',
            subtitle: p.subtitle || `${p.packQuantity || 1} Pack · ${p.servings || 30} Servings`,
            servings: Number(p.servings) || 30,
            durationMonths: Number(p.durationMonths) || 1,
            price,
            compareAtPrice: compareAtPrice && compareAtPrice > price ? compareAtPrice : undefined,
            badge: p.badge || undefined,
            isPopular: Boolean(p.isPopular),
          };
        })
    : [];

  const rawImages = Array.isArray(raw?.images) ? [...raw.images] : [];
  // Keep user displayOrder / array sequence, ensuring any explicitly flagged primary image leads
  rawImages.sort((a: any, b: any) => {
    const aPrimary = a?.isPrimary ? 0 : 1;
    const bPrimary = b?.isPrimary ? 0 : 1;
    if (aPrimary !== bPrimary) return aPrimary - bPrimary;
    return (Number(a?.displayOrder) || 0) - (Number(b?.displayOrder) || 0);
  });

  const images: StorefrontImage[] =
    rawImages.length > 0
      ? rawImages.map((img: any, idx: number) => ({
          src: typeof img === 'string' ? img : img?.src || '/images/product-jar-front.jpg',
          alt: img?.alt || raw?.name || 'GutGlow Product',
          label: img?.label || `View ${idx + 1}`,
        }))
      : [{ src: '/images/product-jar-front.jpg', alt: raw?.name || 'Product', label: 'Primary' }];

  const specs =
    Array.isArray(raw?.specifications) && raw.specifications.length > 0
      ? raw.specifications
      : [
          { label: 'Net Weight', value: `${raw?.netWeightGrams || 200}g` },
          ...(raw?.servingSize ? [{ label: 'Serving Size', value: raw.servingSize }] : []),
          ...(raw?.baseSku ? [{ label: 'SKU', value: raw.baseSku }] : []),
          ...(raw?.hsnCode ? [{ label: 'HSN Code', value: raw.hsnCode }] : []),
        ];

  return {
    id: raw?.id || raw?.slug || PRODUCT_CONFIG.id,
    slug: raw?.slug || raw?.id || PRODUCT_CONFIG.id,
    name: raw?.name || PRODUCT_CONFIG.name,
    tagline: raw?.tagline || '',
    shortDescription: raw?.shortDescription || '',
    fullDescription: raw?.fullDescription || raw?.shortDescription || '',
    category:
      typeof raw?.category === 'string'
        ? raw.category
        : raw?.category?.name || 'Gut Wellness Nutraceuticals',
    servingSize: raw?.servingSize || '',
    netWeightGrams: Number(raw?.netWeightGrams) || 200,
    defaultPrice:
      packOptions[0]?.price ||
      Number(raw?.defaultPrice) ||
      PRODUCT_CONFIG.defaultPrice,
    defaultCompareAtPrice:
      packOptions[0]?.compareAtPrice ||
      raw?.defaultCompareAtPrice ||
      PRODUCT_CONFIG.defaultCompareAtPrice,
    shippingInfo: raw?.shippingInfo || PRODUCT_CONFIG.shippingInfo,
    isFeatured: Boolean(raw?.isFeatured),
    status: raw?.status || 'active',
    packOptions: packOptions.length > 0 ? packOptions : PRODUCT_CONFIG.packOptions,
    images,
    highlights: Array.isArray(raw?.highlights) ? raw.highlights : [],
    features:
      Array.isArray(raw?.features) && raw.features.length > 0
        ? raw.features
        : isFlagship
        ? PRODUCT_CONFIG.features
        : [],
    specifications: specs,
    ingredientsNote:
      raw?.ingredientsNote || (isFlagship ? PRODUCT_CONFIG.ingredientsNote : ''),
    provisionalIngredients:
      Array.isArray(raw?.provisionalIngredients) && raw.provisionalIngredients.length > 0
        ? raw.provisionalIngredients
        : isFlagship
        ? PRODUCT_CONFIG.provisionalIngredients
        : [],
    directions:
      Array.isArray(raw?.directions) && raw.directions.length > 0
        ? raw.directions
        : isFlagship
        ? PRODUCT_CONFIG.directions
        : [],
    safetyInformation:
      Array.isArray(raw?.safetyInformation) && raw.safetyInformation.length > 0
        ? raw.safetyInformation
        : isFlagship
        ? PRODUCT_CONFIG.safetyInformation
        : [],
    storageInstructions:
      raw?.storageInstructions || (isFlagship ? PRODUCT_CONFIG.storageInstructions : ''),
    inventoryStatus: raw?.inventoryStatus,
  };
}

/**
 * Picks the primary flagship product from a list of active products.
 * Prioritizes: 1) isFeatured === true, 2) gutglow-daily-wellness, 3) first active product.
 */
export function selectFeaturedProduct(products: StorefrontProduct[]): StorefrontProduct | null {
  if (!products || products.length === 0) return null;
  return (
    products.find((p) => p.isFeatured) ||
    products.find((p) => p.slug === PRODUCT_CONFIG.id) ||
    products[0]
  );
}

/**
 * Returns the recommended/starting pack option for quick-add and preview pricing.
 */
export function getDefaultPack(product: StorefrontProduct): PackOption {
  return (
    product.packOptions.find((p) => p.isPopular) ||
    product.packOptions[0] ||
    PRODUCT_CONFIG.packOptions[0]
  );
}
