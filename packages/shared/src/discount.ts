// Discounts (owner request 2026-12-25, D56): a percent on a product or on a whole brand. The product's own percent
// wins over its brand's, and 0 on the product keeps it at full price while the brand is on sale. The site shows the
// new price, the old one crossed out and a «−15%» label; orders are priced the same way on the server.

export const DISCOUNT_PERCENT_MAX = 90;

const validPercent = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= DISCOUNT_PERCENT_MAX;

/** The percent that applies to a product: its own when set (0 switches the brand's off), otherwise the brand's. */
export function effectiveDiscount(
  productPercent: number | null | undefined,
  brandPercent: number | null | undefined,
): number {
  if (validPercent(productPercent)) return productPercent;
  return validPercent(brandPercent) ? brandPercent : 0;
}

/**
 * The price after a discount, rounded down to 10 сом like the shop's other prices (5 900 − 15% = 5 010, not 5 015):
 * down, so the customer never gets less than the label promises. Always at least 1 сом and, for a real discount,
 * below the full price.
 */
export function discountedKgs(priceKgs: number, percent: number): number {
  if (!validPercent(percent) || percent === 0 || priceKgs < 2) return priceKgs;
  const exact = (priceKgs * (100 - percent)) / 100;
  const rounded = Math.floor(exact / 10) * 10;
  if (rounded >= 1 && rounded < priceKgs) return rounded;
  return Math.min(priceKgs - 1, Math.max(1, Math.floor(exact)));
}

export interface PriceOffer {
  /** What the customer pays. */
  priceKgs: number;
  /** The full price, crossed out next to it; null without a discount. */
  oldPriceKgs: number | null;
  /** The percent on the «−15%» label; null without a discount. */
  discountPercent: number | null;
}

/** A product's price as the site shows it and as orders charge it. */
export function priceOffer(
  basePriceKgs: number,
  productPercent: number | null | undefined,
  brandPercent: number | null | undefined,
): PriceOffer {
  const percent = effectiveDiscount(productPercent, brandPercent);
  const priceKgs = discountedKgs(basePriceKgs, percent);
  return priceKgs < basePriceKgs
    ? { priceKgs, oldPriceKgs: basePriceKgs, discountPercent: percent }
    : { priceKgs: basePriceKgs, oldPriceKgs: null, discountPercent: null };
}

/** «−15%» */
export function formatDiscount(percent: number): string {
  return `\u2212${percent}%`;
}
