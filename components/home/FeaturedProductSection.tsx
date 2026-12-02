'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Minus, ShoppingBag, ArrowRight, Check } from 'lucide-react';
import { motion } from 'framer-motion';
import { PRODUCT_CONFIG } from '@/lib/product-config';
import { useCart } from '@/lib/cart-context';
import { formatPrice } from '@/lib/utils';
import { PincodeChecker } from '@/components/ui/PincodeChecker';
import { ProductCatalogCard } from '@/components/product/ProductCatalogCard';
import {
  getDefaultPack,
  mapApiProductToStorefront,
  selectFeaturedProduct,
  type StorefrontProduct,
} from '@/lib/utils/storefrontProduct';
import type { PackOption } from '@/types/product';

export function FeaturedProductSection() {
  const router = useRouter();
  const { addItem } = useCart();

  const defaultStorefront = mapApiProductToStorefront({
    ...PRODUCT_CONFIG,
    status: 'active',
    isFeatured: true,
  });

  const [allProducts, setAllProducts] = useState<StorefrontProduct[]>([]);
  const [featuredProduct, setFeaturedProduct] =
    useState<StorefrontProduct>(defaultStorefront);
  const [selectedPack, setSelectedPack] = useState<PackOption>(
    getDefaultPack(defaultStorefront)
  );
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addedNotice, setAddedNotice] = useState(false);
  const [isDraft, setIsDraft] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function loadStorefrontProducts() {
      try {
        const res = await fetch('/api/v1/products?limit=24');
        if (!res.ok) return;
        const json = await res.json();
        if (!json.success || !Array.isArray(json.data) || !isMounted) return;

        const mapped = json.data.map(mapApiProductToStorefront);
        setAllProducts(mapped);

        if (mapped.length === 0) {
          setIsDraft(true);
          return;
        }

        setIsDraft(false);
        const primary = selectFeaturedProduct(mapped);
        if (primary) {
          setFeaturedProduct(primary);
          setSelectedImageIndex(0);
          setSelectedPack(getDefaultPack(primary));
        }
      } catch (err) {
        console.warn('[FeaturedProductSection] Notice fetching live products:', err);
      }
    }

    loadStorefrontProducts();
    return () => {
      isMounted = false;
    };
  }, []);

  const primaryImage = featuredProduct.images[0]?.src || '/images/product-jar-front.jpg';

  const handleAddToCart = () => {
    if (isDraft) return;
    addItem(selectedPack, quantity, {
      productId: featuredProduct.id,
      productName: featuredProduct.name,
      image: primaryImage,
    });
    setAddedNotice(true);
    setTimeout(() => setAddedNotice(false), 2000);
  };

  const handleBuyNow = () => {
    if (isDraft) return;
    addItem(selectedPack, quantity, {
      productId: featuredProduct.id,
      productName: featuredProduct.name,
      image: primaryImage,
    });
    router.push('/checkout');
  };

  const showCollectionGrid = allProducts.length > 1;
  const gridColsClass =
    allProducts.length === 2
      ? 'grid-cols-2 max-w-4xl mx-auto gap-3 sm:gap-6'
      : allProducts.length === 3
      ? 'grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6'
      : 'grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6';

  return (
    <section
      id="product-section"
      className="py-14 sm:py-20 lg:py-28 bg-[#FFFFFF] border-b border-[#E5E5E5]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="mb-8 sm:mb-16">
          <span className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#666666] block mb-2">
            FLAGSHIP PRODUCT
          </span>
          <h2 className="text-2xl min-[360px]:text-3xl sm:text-4xl lg:text-5xl font-bold text-[#111111]">
            Meet GutGlow.
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-start">
          {/* Left Column: Large Product Image + Clean Selector */}
          <motion.div
            initial={{ y: 35 }}
            whileInView={{ y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 space-y-4 will-change-transform"
          >
            <div className="relative aspect-square sm:aspect-[4/3] rounded-xl overflow-hidden bg-[#F5F5F5] border border-[#E5E5E5]">
              <Image
                src={featuredProduct.images[selectedImageIndex]?.src || primaryImage}
                alt={featuredProduct.name}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 680px"
                className="object-cover object-center"
              />
            </div>

            {/* Thumbnails */}
            {featuredProduct.images.length > 1 && (
              <div className="grid grid-cols-5 gap-1.5 sm:gap-3">
                {featuredProduct.images.slice(0, 5).map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImageIndex(idx)}
                    className={`relative aspect-square rounded-lg overflow-hidden bg-[#F5F5F5] border transition-all cursor-pointer ${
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
                      sizes="120px"
                      className="object-cover object-center"
                    />
                  </button>
                ))}
              </div>
            )}
          </motion.div>

          {/* Right Column: Commercial Product Information */}
          <motion.div
            initial={{ y: 35 }}
            whileInView={{ y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.8, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 space-y-6 will-change-transform"
          >
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#666666]">
                {featuredProduct.category}
              </p>
              <h3 className="text-xl sm:text-2xl lg:text-3xl font-bold text-[#111111] mt-1">
                {featuredProduct.name}
              </h3>
            </div>

            {/* Price */}
            <div className="flex flex-wrap items-baseline gap-2 sm:gap-3 pb-4 border-b border-[#E5E5E5]">
              <span className="text-2xl sm:text-3xl font-bold text-[#111111]">
                {formatPrice(selectedPack.price)}
              </span>
              {selectedPack.compareAtPrice && (
                <span className="text-sm text-[#666666] line-through">
                  {formatPrice(selectedPack.compareAtPrice)}
                </span>
              )}
              <span className="text-[11px] sm:text-xs text-[#666666] uppercase tracking-wider font-medium sm:ml-auto w-full sm:w-auto mt-0.5 sm:mt-0">
                Free Express Delivery
              </span>
            </div>

            {/* Short Description */}
            {featuredProduct.shortDescription && (
              <p className="text-sm text-[#666666] leading-relaxed">
                {featuredProduct.shortDescription}
              </p>
            )}

            {/* Pack Size Selector */}
            <div className="space-y-2.5">
              <label className="block text-xs uppercase tracking-[0.14em] font-semibold text-[#111111]">
                Select Supply Pack
              </label>
              <div className="space-y-2">
                {featuredProduct.packOptions.map((pack) => {
                  const isSelected = selectedPack.id === pack.id;
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() => setSelectedPack(pack)}
                      className={`w-full text-left p-3.5 rounded-lg border transition-all flex items-center justify-between cursor-pointer ${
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
                            <span className="text-[9px] uppercase tracking-wider font-semibold bg-[#8BC5FF] text-[#111111] px-2 py-0.5 rounded">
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

            {/* Quantity & Actions */}
            <div className="space-y-3 pt-2">
              {isDraft && (
                <div className="p-3 bg-[#FEF3C7] border border-[#FCD34D] rounded-lg text-xs text-[#92400E] flex flex-col gap-0.5">
                  <span className="font-semibold uppercase tracking-wider text-[10px]">
                    Draft Formulation
                  </span>
                  <span>
                    This product is currently in draft mode (unlisted). Store orders are
                    temporarily paused.
                  </span>
                </div>
              )}

              <div className="flex items-center gap-3">
                {/* Quantity Stepper */}
                <div
                  className={`flex items-center border border-[#E5E5E5] rounded-lg bg-[#F5F5F5] px-3 py-2.5 ${
                    isDraft ? 'opacity-50 pointer-events-none' : ''
                  }`}
                >
                  <button
                    type="button"
                    disabled={isDraft}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="p-1 text-[#666666] hover:text-[#111111] disabled:opacity-50 cursor-pointer"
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
                    className="p-1 text-[#666666] hover:text-[#111111] disabled:opacity-50 cursor-pointer"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Primary: Add to Cart */}
                <button
                  type="button"
                  disabled={isDraft}
                  onClick={handleAddToCart}
                  className={`flex-1 flex items-center justify-center gap-2 py-3.5 px-6 rounded-lg text-xs uppercase tracking-[0.14em] font-semibold transition-colors cursor-pointer ${
                    isDraft
                      ? 'bg-[#E5E5E5] text-[#888888] cursor-not-allowed'
                      : 'bg-[#8BC5FF] text-[#111111] hover:bg-[#7ABBF7]'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{isDraft ? 'Unavailable (Draft)' : 'Add to Cart'}</span>
                </button>
              </div>

              {/* Secondary: Buy Now */}
              <button
                type="button"
                disabled={isDraft}
                onClick={handleBuyNow}
                className={`w-full flex items-center justify-center gap-2 border py-3.5 px-6 rounded-lg text-xs uppercase tracking-[0.14em] font-semibold transition-colors cursor-pointer ${
                  isDraft
                    ? 'border-[#E5E5E5] text-[#888888] bg-[#F5F5F5] cursor-not-allowed'
                    : 'bg-[#FFFFFF] text-[#111111] border-[#E5E5E5] hover:border-[#111111] hover:bg-[#F5F5F5]'
                }`}
              >
                <span>{isDraft ? 'Orders Paused' : 'Buy Now · Direct Checkout'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {addedNotice && (
                <div className="bg-[#3B2418] text-[#FFFFFF] text-xs py-2 px-4 rounded-lg flex items-center justify-center gap-2">
                  <Check className="w-3.5 h-3.5" />
                  <span>Added {selectedPack.name} to your bag</span>
                </div>
              )}
            </div>

            {/* View Details Link */}
            <div className="pt-2 flex items-center justify-between border-t border-[#E5E5E5]">
              <Link
                href={`/product/${featuredProduct.slug}`}
                className="inline-flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-[#111111] hover:text-[#666666] transition-colors group"
              >
                <span>View Full Details & Formulation</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>

            {/* Delivery Pincode Checker */}
            <div className="pt-2">
              <PincodeChecker />
            </div>
          </motion.div>
        </div>

        {/* Option A: Complete Collection Grid (shown automatically when 2+ active products exist) */}
        {showCollectionGrid && (
          <div className="mt-16 sm:mt-24 pt-12 sm:pt-16 border-t border-[#ECE6DE] space-y-8 sm:space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#70675E] block mb-1.5">
                  COMPLETE COLLECTION · {allProducts.length} FORMULATIONS
                </span>
                <h3 className="text-2xl sm:text-3xl font-bold text-[#111111] tracking-tight">
                  Explore the GutGlow Lineup.
                </h3>
              </div>

              <Link
                href="/product"
                className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-[#111111] hover:text-[#54232F] transition-colors group self-start sm:self-auto"
              >
                <span>Shop All Products</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>

            {/* 2 cards per row on mobile, balanced adaptive grid on desktop */}
            <div className={`grid ${gridColsClass}`}>
              {allProducts.map((product) => (
                <ProductCatalogCard
                  key={product.id}
                  product={product}
                  isFeaturedFlagship={product.id === featuredProduct.id}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
