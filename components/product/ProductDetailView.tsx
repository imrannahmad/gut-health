'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Minus,
  ShoppingBag,
  ArrowRight,
  Check,
  ShieldCheck,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { PRODUCT_CONFIG } from '@/lib/product-config';
import { useCart } from '@/lib/cart-context';
import { formatPrice } from '@/lib/utils';
import { PincodeChecker } from '@/components/ui/PincodeChecker';
import { Accordion } from '@/components/ui/Accordion';
import { ProductCatalogCard } from '@/components/product/ProductCatalogCard';
import {
  getDefaultPack,
  mapApiProductToStorefront,
  selectFeaturedProduct,
  type StorefrontProduct,
} from '@/lib/utils/storefrontProduct';
import type { PackOption } from '@/types/product';

interface ProductDetailViewProps {
  slug: string;
  initialProduct?: StorefrontProduct;
  showCatalogBreadcrumb?: boolean;
}

export function ProductDetailView({
  slug,
  initialProduct,
  showCatalogBreadcrumb = true,
}: ProductDetailViewProps) {
  const router = useRouter();
  const { addItem } = useCart();

  const isFlagshipSlug = slug === PRODUCT_CONFIG.id;

  const [productData, setProductData] = useState<StorefrontProduct>(
    initialProduct ||
      mapApiProductToStorefront({
        ...PRODUCT_CONFIG,
        status: 'active',
        isFeatured: isFlagshipSlug,
      })
  );
  const [selectedPack, setSelectedPack] = useState<PackOption>(
    getDefaultPack(productData)
  );
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addedNotice, setAddedNotice] = useState(false);
  const [loading, setLoading] = useState(!initialProduct);
  const [notFound, setNotFound] = useState(false);
  const [isDraft, setIsDraft] = useState(false);
  const [relatedProducts, setRelatedProducts] = useState<StorefrontProduct[]>([]);
  const [featuredId, setFeaturedId] = useState<string | null>(null);
  const [inventoryStatus, setInventoryStatus] = useState<{
    isInStock: boolean;
    quantityAvailable: number;
  }>({
    isInStock: initialProduct?.inventoryStatus?.isInStock ?? true,
    quantityAvailable: initialProduct?.inventoryStatus?.quantityAvailable ?? 1500,
  });

  useEffect(() => {
    let isMounted = true;
    async function fetchLiveProduct() {
      if (!initialProduct) setLoading(true);
      try {
        const res = await fetch(`/api/v1/products/${encodeURIComponent(slug)}`);
        if (res.status === 404) {
          if (!isMounted) return;
          if (isFlagshipSlug) {
            setIsDraft(true);
          } else {
            setNotFound(true);
          }
          return;
        }
        if (!res.ok) return;

        const json = await res.json();
        if (json.success && json.data && isMounted) {
          const mapped = mapApiProductToStorefront(json.data);
          setIsDraft(mapped.status !== 'active');
          setNotFound(false);
          setProductData(mapped);
          setSelectedImageIndex(0);

          setSelectedPack((current) => {
            const matched = mapped.packOptions.find((p) => p.id === current.id);
            return matched || getDefaultPack(mapped);
          });

          if (mapped.inventoryStatus) {
            setInventoryStatus({
              isInStock: mapped.inventoryStatus.isInStock,
              quantityAvailable: mapped.inventoryStatus.quantityAvailable,
            });
          }
        }
      } catch (err) {
        console.info('[ProductDetailView] Error fetching live product:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchLiveProduct();

    async function fetchRelatedProducts() {
      try {
        const res = await fetch('/api/v1/products?limit=12');
        if (!res.ok) return;
        const json = await res.json();
        if (!json.success || !Array.isArray(json.data) || !isMounted) return;

        const all: StorefrontProduct[] = json.data.map(mapApiProductToStorefront);
        const featured = selectFeaturedProduct(all);
        if (featured) setFeaturedId(featured.id);

        const currentProd = all.find((p) => p.slug === slug);
        const currentCategory = currentProd?.category || productData.category;

        const others = all.filter((p) => p.slug !== slug);
        // Prioritize same category first, then flagship / remaining products
        others.sort((a, b) => {
          const aSameCat = a.category === currentCategory ? 0 : 1;
          const bSameCat = b.category === currentCategory ? 0 : 1;
          if (aSameCat !== bSameCat) return aSameCat - bSameCat;
          return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
        });

        setRelatedProducts(others.slice(0, 4));
      } catch (err) {
        console.info('[ProductDetailView] Error fetching related products:', err);
      }
    }

    fetchRelatedProducts();
    return () => {
      isMounted = false;
    };
  }, [slug, isFlagshipSlug, initialProduct]);

  const primaryImage = productData.images[0]?.src || '/images/product-jar-front.jpg';

  const handleAddToCart = () => {
    if (isDraft) return;
    addItem(selectedPack, quantity, {
      productId: productData.id,
      productName: productData.name,
      image: primaryImage,
    });
    setAddedNotice(true);
    setTimeout(() => setAddedNotice(false), 2000);
  };

  const handleBuyNow = () => {
    if (isDraft) return;
    addItem(selectedPack, quantity, {
      productId: productData.id,
      productName: productData.name,
      image: primaryImage,
    });
    router.push('/checkout');
  };

  const accordionItems = [
    {
      id: 'details-overview',
      title: 'Formula Overview & Specs',
      content: (
        <div className="space-y-3">
          {productData.fullDescription && (
            <p className="text-xs text-[#666666] leading-relaxed whitespace-pre-line">
              {productData.fullDescription}
            </p>
          )}
          {productData.specifications.length > 0 && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              {productData.specifications.map((spec, idx) => (
                <div key={idx} className="bg-[#F5F5F5] p-2.5 rounded-lg border border-[#E5E5E5]">
                  <span className="text-[10px] uppercase tracking-wider text-[#666666] block font-medium">
                    {spec.label}
                  </span>
                  <span className="text-xs font-semibold text-[#111111]">
                    {spec.value}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ),
    },
    ...(productData.provisionalIngredients.length > 0
      ? [
          {
            id: 'details-ingredients',
            title: 'Ingredients & Formulation',
            content: (
              <div className="space-y-3">
                {productData.ingredientsNote && (
                  <p className="text-xs text-[#666666] italic pb-1">
                    {productData.ingredientsNote}
                  </p>
                )}
                <div className="space-y-2.5">
                  {productData.provisionalIngredients.map((cat, idx) => (
                    <div key={idx} className="border-b border-[#E5E5E5] pb-2 last:border-b-0">
                      <span className="text-xs font-semibold text-[#111111] block">
                        {cat.category}
                      </span>
                      <span className="text-xs text-[#666666] block mt-0.5">
                        {cat.items.join(' · ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ),
          },
        ]
      : []),
    ...(productData.directions.length > 0
      ? [
          {
            id: 'details-directions',
            title: 'Directions For Use',
            content: (
              <div className="space-y-2.5">
                {productData.directions.map((step, idx) => (
                  <div key={idx} className="flex gap-2.5 text-xs">
                    <span className="w-5 h-5 rounded-full bg-[#111111] text-[#FFFFFF] flex items-center justify-center text-[10px] font-bold shrink-0">
                      {idx + 1}
                    </span>
                    <div>
                      <span className="font-semibold text-[#111111] block">
                        {step.step}
                      </span>
                      <span className="text-[#666666]">{step.instruction}</span>
                    </div>
                  </div>
                ))}
              </div>
            ),
          },
        ]
      : []),
    ...(productData.safetyInformation.length > 0 || productData.storageInstructions
      ? [
          {
            id: 'details-safety',
            title: 'Safety & Storage',
            content: (
              <div className="space-y-2 text-xs text-[#666666]">
                {productData.safetyInformation.length > 0 && (
                  <ul className="list-disc list-inside space-y-1">
                    {productData.safetyInformation.map((info, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {info}
                      </li>
                    ))}
                  </ul>
                )}
                {productData.storageInstructions && (
                  <p className="pt-2 text-[11px] font-medium text-[#111111]">
                    Storage: {productData.storageInstructions}
                  </p>
                )}
              </div>
            ),
          },
        ]
      : []),
    {
      id: 'details-policy',
      title: 'Replacement & Safety Policy',
      content: (
        <div className="space-y-2 text-xs text-[#666666] leading-relaxed">
          <p>
            <strong className="text-[#111111]">Non-Returnable Consumable Product:</strong> In
            accordance with strict FSSAI food safety and hygiene protocols, GutGlow ingestible
            formulations are non-returnable once successfully delivered.
          </p>
          <p>
            <strong className="text-[#111111]">100% Free Replacement Guarantee:</strong> If your
            parcel suffers courier transit damage, broken tamper seals, or incorrect fulfillment,
            report it on our portal within 48 hours of delivery with photo proof for an expedited,
            100% free fresh replacement.
          </p>
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FFFFFF]">
        <AnnouncementBar />
        <Header />
        <main className="flex-grow flex items-center justify-center py-24">
          <div className="flex items-center gap-2.5 text-xs text-[#666666]">
            <Loader2 className="w-4 h-4 animate-spin text-[#111111]" />
            <span>Loading formulation details...</span>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FFFFFF]">
        <AnnouncementBar />
        <Header />
        <main className="flex-grow flex items-center justify-center px-4 py-24">
          <div className="max-w-md w-full text-center space-y-4">
            <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#70675E]">
              Formulation Unavailable
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#111111]">
              Product Not Found
            </h1>
            <p className="text-xs sm:text-sm text-[#666666] leading-relaxed">
              This formulation may currently be in draft mode or unlisted. Explore our active
              wellness lineup below.
            </p>
            <div className="pt-2">
              <Link
                href="/product"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#8BC5FF] hover:bg-[#7ABBF7] text-[#111111] text-xs font-bold uppercase tracking-[0.14em] transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Explore Formulations</span>
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF]">
      <AnnouncementBar />
      <Header />

      <main className="flex-grow py-8 pb-24 lg:py-16 lg:pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <nav className="text-[11px] uppercase tracking-wider text-[#666666] mb-6 sm:mb-8 flex flex-wrap items-center gap-2">
            <Link href="/" className="hover:text-[#111111] transition-colors">
              Home
            </Link>
            {showCatalogBreadcrumb && (
              <>
                <span>/</span>
                <Link href="/product" className="hover:text-[#111111] transition-colors">
                  Shop
                </Link>
              </>
            )}
            <span>/</span>
            <span className="text-[#111111] font-semibold truncate max-w-[220px] sm:max-w-none">
              {productData.name}
            </span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16">
            {/* Left: Product Gallery */}
            <div className="lg:col-span-7 space-y-4">
              {/* Mobile Swipeable Gallery */}
              <div className="lg:hidden">
                <div className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar gap-3 -mx-4 px-4 pb-2">
                  {productData.images.map((img, idx) => (
                    <div
                      key={idx}
                      className="shrink-0 w-[88vw] snap-start relative aspect-square rounded-2xl overflow-hidden bg-[#F5F5F5] border border-[#E5E5E5]"
                    >
                      <Image
                        src={img.src}
                        alt={img.alt}
                        fill
                        priority={idx === 0}
                        sizes="90vw"
                        className="object-cover"
                      />
                      <div className="absolute bottom-3 right-3 bg-[#FFFFFF]/90 px-2 py-0.5 rounded text-[10px] font-semibold text-[#111111]">
                        {idx + 1} / {productData.images.length}
                      </div>
                    </div>
                  ))}
                </div>
                {productData.images.length > 1 && (
                  <div className="flex justify-center gap-1.5 pt-2">
                    {productData.images.map((_, idx) => (
                      <div key={idx} className="w-1.5 h-1.5 rounded-full bg-[#111111]/30" />
                    ))}
                  </div>
                )}
              </div>

              {/* Desktop Large Image */}
              <div className="hidden lg:block relative aspect-square rounded-2xl overflow-hidden bg-[#F5F5F5] border border-[#E5E5E5]">
                <Image
                  src={productData.images[selectedImageIndex]?.src || primaryImage}
                  alt={productData.name}
                  fill
                  priority
                  sizes="650px"
                  className="object-cover"
                />
              </div>

              {/* Desktop Thumbnails */}
              {productData.images.length > 1 && (
                <div className="hidden lg:grid grid-cols-5 gap-2.5">
                  {productData.images.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedImageIndex(idx)}
                      className={`relative aspect-square rounded-xl overflow-hidden bg-[#F5F5F5] border transition-all cursor-pointer ${
                        selectedImageIndex === idx
                          ? 'border-[#111111] ring-1 ring-[#111111]'
                          : 'border-[#E5E5E5] opacity-80 hover:opacity-100'
                      }`}
                      aria-label={`View ${img.label}`}
                    >
                      <Image
                        src={img.src}
                        alt={img.alt}
                        fill
                        sizes="140px"
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Trust Badges Bar */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3 pt-2 sm:pt-4">
                <div className="p-2.5 sm:p-3 bg-[#F5F5F5] rounded-xl border border-[#E5E5E5] text-center">
                  <p className="text-[11px] sm:text-xs font-bold text-[#111111]">Clean Actives</p>
                  <p className="text-[9px] sm:text-[10px] text-[#666666]">Plant-derived</p>
                </div>
                <div className="p-2.5 sm:p-3 bg-[#F5F5F5] rounded-xl border border-[#E5E5E5] text-center">
                  <p className="text-[11px] sm:text-xs font-bold text-[#111111]">Lab Verified</p>
                  <p className="text-[9px] sm:text-[10px] text-[#666666]">ISO & GMP facility</p>
                </div>
                <div className="p-2.5 sm:p-3 bg-[#F5F5F5] rounded-xl border border-[#E5E5E5] text-center">
                  <p className="text-[11px] sm:text-xs font-bold text-[#111111]">Zero Fillers</p>
                  <p className="text-[9px] sm:text-[10px] text-[#666666]">Daily formulation</p>
                </div>
              </div>
            </div>

            {/* Right: Product Actions */}
            <div className="lg:col-span-5 space-y-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#666666]">
                    {productData.category}
                  </p>
                  {inventoryStatus.isInStock ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#2E7D32] animate-pulse" />
                      In Stock · Ships in 24h
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FFEBEE] text-[#C62828] border border-[#FFCDD2]">
                      Backorder
                    </span>
                  )}
                </div>
                <h1 className="text-2xl sm:text-4xl font-bold text-[#111111] mt-1.5">
                  {productData.name}
                </h1>
                {productData.tagline && (
                  <p className="text-xs text-[#666666] mt-1">{productData.tagline}</p>
                )}
              </div>

              {/* Price */}
              <div className="flex flex-wrap items-baseline gap-3 pb-4 border-b border-[#E5E5E5]">
                <span className="text-3xl font-bold text-[#111111]">
                  {formatPrice(selectedPack.price)}
                </span>
                {selectedPack.compareAtPrice && (
                  <span className="text-sm text-[#666666] line-through">
                    {formatPrice(selectedPack.compareAtPrice)}
                  </span>
                )}
                <span className="text-xs text-[#666666] uppercase tracking-wider font-medium ml-auto">
                  Free Express Delivery
                </span>
              </div>

              {/* Short Description */}
              {productData.shortDescription && (
                <p className="text-xs sm:text-sm text-[#666666] leading-relaxed">
                  {productData.shortDescription}
                </p>
              )}

              {/* Highlights Pills */}
              {productData.highlights.length > 0 && (
                <ul className="space-y-1.5">
                  {productData.highlights.map((h, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-[#333333]">
                      <Check className="w-3.5 h-3.5 text-[#2E7D32] shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              )}

              {/* Pack Selector */}
              <div className="space-y-2.5">
                <label className="block text-xs uppercase tracking-[0.14em] font-semibold text-[#111111]">
                  Select Supply Pack
                </label>
                <div className="space-y-2">
                  {productData.packOptions.map((pack) => {
                    const isSelected = selectedPack.id === pack.id;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => setSelectedPack(pack)}
                        className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                          isSelected
                            ? 'border-[#111111] bg-[#F5F5F5] ring-1 ring-[#111111]'
                            : 'border-[#E5E5E5] bg-[#FFFFFF] hover:border-[#111111]/40'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#111111]">
                              {pack.name}
                            </span>
                            {pack.badge && (
                              <span className="text-[9px] uppercase tracking-wider font-semibold bg-[#8BC5FF] text-[#111111] px-2 py-0.5 rounded-full">
                                {pack.badge}
                              </span>
                            )}
                          </div>
                          {pack.subtitle && (
                            <span className="text-[11px] text-[#666666]">{pack.subtitle}</span>
                          )}
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-bold text-[#111111]">
                            {formatPrice(pack.price)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quantity Stepper & Add to Cart */}
              <div className="space-y-3 pt-2">
                {isDraft && (
                  <div className="p-3 bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] rounded-lg text-xs flex items-center gap-2 mb-2">
                    <span className="font-semibold">Draft Formulation:</span>
                    <span>
                      This product is currently in draft mode (unlisted). Store orders are
                      temporarily paused.
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <div className="flex items-center border border-[#E5E5E5] rounded-lg bg-[#F5F5F5] px-3 py-2.5">
                    <button
                      type="button"
                      disabled={isDraft}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="p-1 text-[#666666] hover:text-[#111111] disabled:opacity-40 cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 text-xs font-semibold text-[#111111] min-w-[20px] text-center">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      disabled={isDraft}
                      onClick={() => setQuantity((q) => q + 1)}
                      className="p-1 text-[#666666] hover:text-[#111111] disabled:opacity-40 cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isDraft}
                    onClick={handleAddToCart}
                    className="flex-1 flex items-center justify-center gap-2 bg-[#8BC5FF] text-[#111111] py-3.5 px-6 rounded-lg text-xs uppercase tracking-[0.14em] font-semibold hover:bg-[#7ABBF7] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{isDraft ? 'Unavailable (Draft)' : 'Add to Cart'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isDraft}
                  onClick={handleBuyNow}
                  className="w-full flex items-center justify-center gap-2 bg-[#FFFFFF] text-[#111111] border border-[#E5E5E5] py-3.5 px-6 rounded-lg text-xs uppercase tracking-[0.14em] font-semibold hover:border-[#111111] hover:bg-[#F5F5F5] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span>{isDraft ? 'Orders Paused' : 'Buy Now · Direct Checkout'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-2 pt-1 text-[11px] text-[#70675E]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#54232F] shrink-0" />
                  <span>
                    Non-Returnable (Consumable Food Hygiene) • Free Replacement on Transit Damage
                  </span>
                </div>

                {addedNotice && (
                  <div className="bg-[#3B2418] text-[#FFFFFF] text-xs py-2 px-4 rounded-lg flex items-center justify-center gap-2">
                    <Check className="w-3.5 h-3.5" />
                    <span>Added {selectedPack.name} to your bag</span>
                  </div>
                )}
              </div>

              {/* Pincode Checker */}
              <div className="pt-2">
                <PincodeChecker />
              </div>

              {/* Accordion Tabs */}
              <div className="pt-2">
                <Accordion items={accordionItems} defaultOpenId="details-overview" />
              </div>
            </div>
          </div>

          {/* Related Formulations / You May Also Like */}
          {relatedProducts.length > 0 && (
            <section className="mt-16 sm:mt-24 pt-12 sm:pt-16 border-t border-[#ECE6DE] space-y-6 sm:space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#70675E] block mb-1.5">
                    DISCOVER MORE
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#111111] tracking-tight">
                    You May Also Like.
                  </h2>
                </div>

                <Link
                  href="/product"
                  className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-[#111111] hover:text-[#54232F] transition-colors group self-start sm:self-auto"
                >
                  <span>Explore All Formulations</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>

              <div
                className={`grid gap-3 sm:gap-6 ${
                  relatedProducts.length === 1
                    ? 'grid-cols-2 lg:grid-cols-4'
                    : relatedProducts.length === 2
                    ? 'grid-cols-2 lg:grid-cols-4'
                    : relatedProducts.length === 3
                    ? 'grid-cols-2 lg:grid-cols-3'
                    : 'grid-cols-2 lg:grid-cols-4'
                }`}
              >
                {relatedProducts.map((item) => (
                  <ProductCatalogCard
                    key={item.id}
                    product={item}
                    isFeaturedFlagship={featuredId === item.id}
                  />
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sticky Mobile Add to Cart Bar */}
        <div className="lg:hidden fixed bottom-0 inset-x-0 bg-[#FFFFFF]/95 backdrop-blur-md border-t border-[#E5E5E5] p-3.5 z-30 flex items-center justify-between gap-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
          <div>
            <span className="text-[10px] text-[#666666] block line-clamp-1">
              {selectedPack.name}
            </span>
            <span className="text-sm font-bold text-[#111111]">
              {formatPrice(selectedPack.price)}
            </span>
          </div>

          <button
            type="button"
            disabled={isDraft}
            onClick={handleAddToCart}
            className="flex-1 max-w-[200px] flex items-center justify-center gap-2 bg-[#8BC5FF] text-[#111111] py-2.5 px-4 rounded-lg text-xs uppercase tracking-[0.14em] font-semibold hover:bg-[#7ABBF7] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{isDraft ? 'Draft' : 'Add to Cart'}</span>
          </button>
        </div>
      </main>

      <Footer />
    </div>
  );
}
