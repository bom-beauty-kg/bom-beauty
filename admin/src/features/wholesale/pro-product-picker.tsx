import {
  PRO_CATALOG_MAX,
  proCatalogHasName,
  proCatalogItemFromProduct,
  rankSearch,
  type AdminMedia,
  type AdminProductRow,
  type ProCatalogItem,
} from '@bom/shared';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import { toast } from 'sonner';
import { useLoadProduct } from '@/api/catalog';
import { Button, CloseIcon, inputClass } from '@/components/ui';
import { MediaPreview } from '@/components/ui/media';
import { copy } from '@/content/copy';

/**
 * «Выбрать из товаров» of the catalog for cosmetologists (owner request 2026-12-26): a preparation that the shop
 * already sells is not typed twice. «Добавить» copies the product's name, brand, volume, first photo and description
 * into a new card; the card is then edited on its own, so the wholesale text can differ from the shop's. The window
 * stays open and keeps the search, so several products go in quickly.
 */
export function ProProductPicker({
  products,
  items,
  group,
  onAdd,
}: {
  products: AdminProductRow[] | undefined;
  items: ProCatalogItem[];
  /** The section new cards go to. */
  group: string;
  onAdd: (item: ProCatalogItem, photo: AdminMedia | null) => void;
}) {
  const [query, setQuery] = useState('');
  // One product is copied at a time: every copy builds on the list as it is.
  const [loading, setLoading] = useState<string | null>(null);
  const loadProduct = useLoadProduct();
  const full = items.length >= PRO_CATALOG_MAX;
  // Best matches first; typos and the other alphabet or layout count too (D53).
  const found = rankSearch(products ?? [], query, (p) => [p.name, p.brand, p.category.name], 0).found;

  const add = async (row: AdminProductRow) => {
    setLoading(row.id);
    try {
      const product = await loadProduct(row.id);
      onAdd(
        proCatalogItemFromProduct(product, { id: crypto.randomUUID(), group }),
        product.images[0] ?? null,
      );
    } catch {
      toast.error(copy.pro.pickFailed);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
        <div className="flex items-start justify-between gap-3">
          <Dialog.Title className="text-lg font-semibold">{copy.pro.pickTitle}</Dialog.Title>
          <Dialog.Close
            aria-label={copy.pro.close}
            className="-mt-1 -mr-1.5 flex size-9 flex-none items-center justify-center rounded-full text-muted hover:bg-bg hover:text-ink"
          >
            <CloseIcon />
          </Dialog.Close>
        </div>
        <Dialog.Description className="text-sm leading-normal text-muted">
          {copy.pro.pickLead}
        </Dialog.Description>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            // Escape clears the search first; the second one closes the window.
            if (event.key === 'Escape' && query) {
              event.preventDefault();
              event.stopPropagation();
              setQuery('');
            }
          }}
          autoFocus
          placeholder={copy.pro.pickSearch}
          aria-label={copy.pro.pickSearch}
          className={inputClass}
        />
      </div>

      <ul
        className="mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto border-y border-line"
        aria-live="polite"
      >
        {found.map((product) => {
          const added = proCatalogHasName(items, product.name);
          return (
            <li
              key={product.id}
              className="flex items-center gap-3 border-b border-line-2 px-5 py-2.5 last:border-b-0 sm:px-6"
            >
              <MediaPreview
                image={product.image}
                label={copy.media.photo}
                size={160}
                className="size-12 flex-none rounded-[10px]"
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[15px] leading-snug font-semibold">{product.name}</span>
                <span className="truncate text-[13px] text-muted">
                  {[product.brand, product.volume].filter(Boolean).join(' · ')}
                </span>
              </span>
              {added ? (
                <span className="flex h-[38px] flex-none items-center gap-1.5 text-sm font-semibold text-green">
                  <CheckIcon />
                  {copy.pro.pickAdded}
                </span>
              ) : (
                <Button
                  variant="outline"
                  aria-label={`${copy.editor.add}: ${product.name}`}
                  disabled={full || loading !== null}
                  onClick={() => void add(product)}
                  className="h-[38px] flex-none px-3.5 text-sm"
                >
                  {loading === product.id ? copy.pro.pickAdding : copy.editor.add}
                </Button>
              )}
            </li>
          );
        })}
        {products && found.length === 0 && (
          <li className="px-5 py-6 text-sm text-muted sm:px-6">
            {products.length ? copy.pro.pickNothing : copy.pro.pickNoProducts}
          </li>
        )}
        {!products && <li className="px-5 py-6 text-sm text-muted sm:px-6">{copy.loading}</li>}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-4 sm:px-6">
        <span className="min-w-0 flex-1 text-sm leading-normal text-muted">
          {full ? copy.pro.full(PRO_CATALOG_MAX) : copy.pro.pickCount(items.length, PRO_CATALOG_MAX)}
        </span>
        <Dialog.Close asChild>
          <Button className="flex-none">{copy.pro.done}</Button>
        </Dialog.Close>
      </div>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
