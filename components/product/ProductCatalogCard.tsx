'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ShoppingBag, Check, ArrowUpRight } from 'lucide-react';
import { useCart } from '@/lib/cart-context';
import { formatPrice } from '@/lib/utils';
import { getDefaultPack, type StorefrontProduct } from '@/lib/utils/storefrontProduct';

interface ProductCatalogCardProps {
  product: StorefrontProduct;
  isFeaturedFlagship?: boolean;
}

export function ProductCatalogCard({
  product,
  isFeaturedFlagship = false,
}: ProductCatalogCardProps) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  const defaultPack = getDefaultPack(product);
  const startingPrice = Math.min(...product.packOptions.map((p) => p.price));
  const lowestPack =
    product.packOptions.find((p) => p.price === startingPrice) || defaultPack;
  const primaryImage = product.images[0]?.src || '/images/product-jar-front.jpg';

  const discountPercent =
    lowestPack.compareAtPrice && lowestPack.compareAtPrice > lowestPack.price
      ? Math.round(
          ((lowestPack.compareAtPrice - lowestPack.price) / lowestPack.compareAtPrice) * 100
        )
      : 0;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addItem(defaultPack, 1, {
      productId: product.id,
      productName: product.name,
      image: primaryImage,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  return (
    <div className="group flex flex-col bg-[#FFFFFF] border border-[#E6E0D6] hover:border-[#210D15]/30 rounded-2xl overflow-hidden transition-all duration-300 shadow-[0_2px_12px_-4px_rgba(33,13,21,0.04)] hover:shadow-[0_12px_28px_-8px_rgba(33,13,21,0.12)]">
      {/* Product Image Surface */}
      <Link
        href={`/product/${product.slug}`}
        className="relative aspect-square bg-[#FAF8F5] overflow-hidden block"
      >
        <Image
          src={primaryImage}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 48vw, (max-width: 1024px) 33vw, 28vw"
          className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
        />

        {/* Subtle Luxury Badges */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-start justify-between gap-1.5 pointer-events-none">
          {isFeaturedFlagship ? (
            <span className="px-2 py-0.5 rounded-full bg-[#210D15]/90 backdrop-blur-xs text-[#E8C5A5] text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.12em]">
              Flagship
            </span>
          ) : (
            <span />
          )}

          {discountPercent > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#FFFFFF]/92 backdrop-blur-xs border border-[#E6E0D6] text-[#111111] text-[9px] sm:text-[10px] font-bold">
              {discountPercent}% OFF
            </span>
          )}
        </div>
      </Link>

      {/* Card Body */}
      <div className="flex-1 flex flex-col justify-between p-3 sm:p-5 gap-3">
        <div>
          <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.14em] text-[#70675E] truncate">
            {product.category}
          </p>

          <Link href={`/product/${product.slug}`} className="block mt-1 group/title">
            <h3 className="text-xs sm:text-base font-bold text-[#111111] group-hover/title:text-[#54232F] transition-colors line-clamp-2 leading-snug min-h-[2rem] sm:min-h-[2.75rem]">
              {product.name}
            </h3>
          </Link>

          {product.tagline && (
            <p className="hidden sm:block text-xs text-[#666666] line-clamp-1 mt-1">
              {product.tagline}
            </p>
          )}
        </div>

        {/* Pricing + Pack Count + Actions */}
        <div className="space-y-2.5 pt-2 border-t border-[#F0EBE1]">
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <div className="flex items-baseline gap-1.5">
              <span className="text-sm sm:text-lg font-bold text-[#111111]">
                {formatPrice(lowestPack.price)}
              </span>
              {lowestPack.compareAtPrice && (
                <span className="text-[10px] sm:text-xs text-[#8C827A] line-through">
                  {formatPrice(lowestPack.compareAtPrice)}
                </span>
              )}
            </div>

            {product.packOptions.length > 1 && (
              <span className="text-[9px] sm:text-[10px] text-[#70675E] font-medium">
                {product.packOptions.length} packs
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleQuickAdd}
              className={`w-full inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-[10px] sm:text-xs font-bold uppercase tracking-[0.08em] transition-all cursor-pointer ${
                added
                  ? 'bg-[#111111] text-[#FFFFFF]'
                  : 'bg-[#8BC5FF] hover:bg-[#7ABBF7] text-[#111111]'
              }`}
            >
              {added ? (
                <>
                  <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  <span>Add</span>
                </>
              )}
            </button>

            <Link
              href={`/product/${product.slug}`}
              className="hidden sm:inline-flex items-center justify-center gap-1 py-2 px-2.5 rounded-lg border border-[#D8D0C5] hover:border-[#111111] text-[#111111] text-xs font-semibold uppercase tracking-[0.08em] transition-colors"
            >
              <span>View</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
