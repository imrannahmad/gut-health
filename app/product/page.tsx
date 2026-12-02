'use client';

import React, { useState, useEffect } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ProductCatalogCard } from '@/components/product/ProductCatalogCard';
import { ProductDetailView } from '@/components/product/ProductDetailView';
import { PRODUCT_CONFIG } from '@/lib/product-config';
import {
  mapApiProductToStorefront,
  selectFeaturedProduct,
  type StorefrontProduct,
} from '@/lib/utils/storefrontProduct';

export default function ProductPage() {
  const [products, setProducts] = useState<StorefrontProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  useEffect(() => {
    let isMounted = true;
    async function loadProducts() {
      try {
        const res = await fetch('/api/v1/products?limit=24');
        if (!res.ok) return;
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && isMounted) {
          const mapped = json.data.map(mapApiProductToStorefront);
          setProducts(mapped);
        }
      } catch (err) {
        console.warn('[ProductCatalogPage] Error loading products:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadProducts();
    return () => {
      isMounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FFFFFF]">
        <AnnouncementBar />
        <Header />
        <main className="flex-grow flex items-center justify-center py-28">
          <div className="flex items-center gap-2.5 text-xs text-[#666666]">
            <Loader2 className="w-4 h-4 animate-spin text-[#111111]" />
            <span>Loading GutGlow collection...</span>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Zero active products -> render flagship view (will display clean Draft pause state)
  if (products.length === 0) {
    return <ProductDetailView slug={PRODUCT_CONFIG.id} showCatalogBreadcrumb={false} />;
  }

  // Single active product -> seamless single-product detail page
  if (products.length === 1) {
    const onlyProduct = products[0];
    return (
      <ProductDetailView
        slug={onlyProduct.slug}
        initialProduct={onlyProduct}
        showCatalogBreadcrumb={false}
      />
    );
  }

  // Multiple active products -> Luxury Adaptive Catalog Grid (2 cards per row on mobile)
  const featuredProduct = selectFeaturedProduct(products);
  const categories = ['All', ...Array.from(new Set(products.map((p) => p.category)))];
  const filteredProducts =
    selectedCategory === 'All'
      ? products
      : products.filter((p) => p.category === selectedCategory);

  const gridColsClass =
    filteredProducts.length === 2
      ? 'grid-cols-2 max-w-4xl mx-auto gap-3 sm:gap-6'
      : filteredProducts.length === 3
      ? 'grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6'
      : 'grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6';

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF]">
      <AnnouncementBar />
      <Header />

      <main className="flex-grow py-10 sm:py-16 lg:py-20 bg-gradient-to-b from-[#FAF8F5] via-[#FFFFFF] to-[#FFFFFF]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 space-y-8 sm:space-y-12">
          {/* Editorial Header */}
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#E6E0D6] text-[10px] font-semibold uppercase tracking-[0.2em] text-[#70675E]">
              <Sparkles className="w-3 h-3 text-[#54232F]" />
              GutGlow Collection · {products.length} Formulations
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#111111] tracking-tight">
              Thoughtful Daily Formulas.
            </h1>
            <p className="text-xs sm:text-sm text-[#666666] leading-relaxed">
              Clean, plant-derived daily rituals crafted for digestive comfort and everyday balance.
            </p>
          </div>

          {/* Category Filter Pills (shown when 2+ categories exist) */}
          {categories.length > 2 && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#210D15] text-[#FAF8F5] shadow-xs'
                      : 'bg-[#FAF8F5] border border-[#E6E0D6] text-[#524B43] hover:border-[#210D15]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {/* Adaptive Product Grid (2-per-row on mobile, balanced on desktop) */}
          <div className={`grid ${gridColsClass}`}>
            {filteredProducts.map((product) => (
              <ProductCatalogCard
                key={product.id}
                product={product}
                isFeaturedFlagship={featuredProduct?.id === product.id}
              />
            ))}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
