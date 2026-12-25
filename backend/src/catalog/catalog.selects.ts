import { displayBadge, priceOffer, type PriceOffer, type ProductCard } from '@bom/shared';
import type { Prisma } from '../generated/prisma/client';
import { imageMediaSelect, toImageRef, toVideoRef, videoSelect } from '../common/media-refs';

export const productCardSelect = {
  id: true,
  slug: true,
  name: true,
  shortName: true,
  volume: true,
  purpose: true,
  priceKgs: true,
  discountPercent: true,
  badge: true,
  inStock: true,
  bestseller: true,
  seoulChoice: true,
  isNew: true,
  brand: { select: { name: true, discountPercent: true } },
  category: { select: { slug: true, name: true } },
  images: { orderBy: { order: 'asc' }, take: 1, select: { alt: true, media: { select: imageMediaSelect } } },
  video: { select: videoSelect },
} satisfies Prisma.ProductSelect;
export type ProductCardRow = Prisma.ProductGetPayload<{ select: typeof productCardSelect }>;

/** What pricing a product needs: its full price, its own discount and its brand's (D56). */
export const productPriceSelect = {
  priceKgs: true,
  discountPercent: true,
  brand: { select: { discountPercent: true } },
} satisfies Prisma.ProductSelect;
export type ProductPriceRow = Prisma.ProductGetPayload<{ select: typeof productPriceSelect }>;

/** The product's price after its discount: what the site shows and what an order charges. */
export function productOffer(row: ProductPriceRow): PriceOffer {
  return priceOffer(row.priceKgs, row.discountPercent, row.brand.discountPercent);
}

export function toProductCard(row: ProductCardRow): ProductCard {
  const main = row.images[0];
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    shortName: row.shortName ?? row.name,
    brand: row.brand.name,
    category: row.category,
    volume: row.volume,
    purpose: row.purpose,
    ...productOffer(row),
    badge: displayBadge(row),
    inStock: row.inStock,
    bestseller: row.bestseller,
    seoulChoice: row.seoulChoice,
    isNew: row.isNew,
    image: toImageRef(main?.media, main?.alt || row.name),
    video: toVideoRef(row.video),
  };
}

/** Catalog order: category order, then the product's own order, then name. */
export const productOrder = [
  { category: { order: 'asc' } },
  { order: 'asc' },
  { name: 'asc' },
] satisfies Prisma.ProductOrderByWithRelationInput[];
