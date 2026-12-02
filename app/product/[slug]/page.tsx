import React, { Suspense } from 'react';
import { ProductDetailView } from '@/components/product/ProductDetailView';

async function DynamicProductContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ProductDetailView slug={decodeURIComponent(slug)} showCatalogBreadcrumb={true} />;
}

export default function DynamicProductPage(props: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FFFFFF] text-xs text-[#666666]">
          Loading formulation...
        </div>
      }
    >
      <DynamicProductContent params={props.params} />
    </Suspense>
  );
}
