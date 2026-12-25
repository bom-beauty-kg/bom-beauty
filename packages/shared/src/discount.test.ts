import { describe, expect, it } from 'vitest';
import { discountedKgs, effectiveDiscount, formatDiscount, priceOffer } from './discount';

describe('effectiveDiscount', () => {
  it('uses the brand percent while the product has none', () => {
    expect(effectiveDiscount(null, 15)).toBe(15);
    expect(effectiveDiscount(undefined, 15)).toBe(15);
  });

  it('lets the product percent win, and 0 keeps the product at full price', () => {
    expect(effectiveDiscount(30, 15)).toBe(30);
    expect(effectiveDiscount(0, 15)).toBe(0);
  });

  it('is 0 without discounts and for values out of range', () => {
    expect(effectiveDiscount(null, 0)).toBe(0);
    expect(effectiveDiscount(null, null)).toBe(0);
    expect(effectiveDiscount(95, 0)).toBe(0);
    expect(effectiveDiscount(-5, 20)).toBe(20);
    expect(effectiveDiscount(12.5, 20)).toBe(20);
  });
});

describe('discountedKgs', () => {
  it('rounds the new price down to 10 сом', () => {
    expect(discountedKgs(5900, 10)).toBe(5310);
    expect(discountedKgs(5900, 15)).toBe(5010);
    expect(discountedKgs(1950, 15)).toBe(1650);
    expect(discountedKgs(1100, 15)).toBe(930);
    expect(discountedKgs(1100, 50)).toBe(550);
  });

  it('keeps the price without a discount', () => {
    expect(discountedKgs(5900, 0)).toBe(5900);
    expect(discountedKgs(5900, 120)).toBe(5900);
  });

  it('stays below the full price and above zero for tiny prices', () => {
    expect(discountedKgs(4, 10)).toBe(3);
    expect(discountedKgs(12, 5)).toBe(10);
    expect(discountedKgs(2, 90)).toBe(1);
    expect(discountedKgs(1, 50)).toBe(1);
  });
});

describe('priceOffer', () => {
  it('gives the new price, the old price and the percent', () => {
    expect(priceOffer(5900, 15, 0)).toEqual({ priceKgs: 5010, oldPriceKgs: 5900, discountPercent: 15 });
    expect(priceOffer(2000, null, 20)).toEqual({ priceKgs: 1600, oldPriceKgs: 2000, discountPercent: 20 });
  });

  it('has no old price without a discount', () => {
    expect(priceOffer(5900, null, 0)).toEqual({ priceKgs: 5900, oldPriceKgs: null, discountPercent: null });
    expect(priceOffer(5900, 0, 20)).toEqual({ priceKgs: 5900, oldPriceKgs: null, discountPercent: null });
  });
});

describe('formatDiscount', () => {
  it('uses a real minus sign', () => {
    expect(formatDiscount(15)).toBe('−15%');
  });
});
