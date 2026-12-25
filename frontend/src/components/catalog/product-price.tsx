import type { ProductCard } from '@bom/shared';
import { formatDiscount } from '@bom/shared/web';
import { copy } from '@/content/copy';
import { cn } from '@/lib/cn';
import { Price } from '../currency';

type Priced = Pick<ProductCard, 'priceKgs' | 'oldPriceKgs'>;

/**
 * A product's price. While a discount applies (owner request 2026-12-25, D56) the full price follows it crossed out
 * and grey, as the programs' «По отдельности» does; on a narrow card it wraps under the new price. Through <Price>,
 * so the currency switch applies to both.
 */
export function ProductPrice({
  product,
  className,
  oldClassName = 'text-[13px]',
}: {
  product: Priced;
  /** Size and weight of the price the customer pays. */
  className?: string;
  oldClassName?: string;
}) {
  const old = product.oldPriceKgs;
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={cn('whitespace-nowrap', className)}>
        {old !== null && <span className="sr-only">{copy.product.salePrice} </span>}
        <Price kgs={product.priceKgs} />
      </span>
      {old !== null && (
        <span
          className={cn(
            'leading-[1.25] font-normal tracking-normal whitespace-nowrap text-muted',
            oldClassName,
          )}
        >
          <span className="sr-only">{copy.product.oldPrice} </span>
          <s>
            <Price kgs={old} />
          </s>
        </span>
      )}
    </span>
  );
}

/** «−15%» in the accent colour: on the product photo and next to the price on the product page (D56). */
export function DiscountBadge({ percent, className }: { percent: number; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 flex-none items-center rounded-full bg-accent px-2 text-xs font-semibold whitespace-nowrap text-white',
        className,
      )}
    >
      <span className="sr-only">{copy.product.discount} </span>
      {formatDiscount(percent)}
    </span>
  );
}
