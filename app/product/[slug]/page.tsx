import React from 'react';
import { ProductDetailView } from '@/components/product/ProductDetailView';

export default async function DynamicProductPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  return <ProductDetailView slug={decodeURIComponent(slug)} showCatalogBreadcrumb={true} />;
}
