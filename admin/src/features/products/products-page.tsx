import { filterSearch, formatDiscount, nameKey, type AdminProductRow } from '@bom/shared';
import { useState, type KeyboardEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { useBrands, useCategories, useCreateCategory, useProducts } from '@/api/catalog';
import { CopyLinkButton } from '@/components/copy-link';
import { Button, Card, inputClass, PageHeader, Segmented, TableMessage } from '@/components/ui';
import { copy } from '@/content/copy';
import { BulkBar, ProductList, type Selection } from '@/features/products/product-list';
import { TaxonomyDialog, type TaxonomyChange, type TaxonomyItem } from '@/features/products/taxonomy-dialog';
import { errorText } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Quick filters for filling the catalog: what still lacks a photo, what is hidden, what is out of stock. */
const SHOWS = ['all', 'sale', 'nophoto', 'hidden', 'out'] as const;
type Show = (typeof SHOWS)[number];
const SHOW_FILTERS: Record<Exclude<Show, 'all'>, (product: AdminProductRow) => boolean> = {
  // On sale through its own discount or its brand's (D56).
  sale: (product) => product.discountPercent !== null,
  nophoto: (product) => !product.image,
  hidden: (product) => !product.published,
  out: (product) => !product.inStock,
};

/**
 * Товары (design: isProducts): category chips, add category, table with the stock switch. Brand chips and the search
 * box are ours (owner request 2026-10-26); they filter the loaded list, and the URL keeps them for the way back. The
 * «⋯» on a chip opens its settings: rename, merge into another, delete (2026-10-27).
 */
export function ProductsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? undefined;
  const brand = params.get('brand') ?? undefined;
  const query = params.get('q') ?? '';
  const showParam = params.get('show');
  const show: Show = SHOWS.find((key) => key === showParam) ?? 'all';
  const categories = useCategories();
  const products = useProducts(category ? { category } : {});
  const allProducts = useProducts({});
  const createCategory = useCreateCategory();
  const brandList = useBrands('');
  const [editing, setEditing] = useState<{ kind: 'category' | 'brand'; item: TaxonomyItem } | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const selection: Selection = {
    has: (id) => selected.has(id),
    toggle: (id) =>
      setSelected((current) => {
        const next = new Set(current);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }),
    toggleAll: (ids) =>
      setSelected((current) => {
        const next = new Set(current);
        const all = ids.every((id) => next.has(id));
        for (const id of ids) {
          if (all) next.delete(id);
          else next.add(id);
        }
        return next;
      }),
  };
  // Ticks survive filter changes; products deleted meanwhile drop out.
  const chosen = (allProducts.data ?? []).filter((product) => selected.has(product.id));

  const total = allProducts.data?.length ?? 0;
  const catCount = categories.data?.length ?? 0;
  const setParam = (key: 'category' | 'brand' | 'q' | 'show', value?: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: key === 'q' },
    );
  const setCategory = (id?: string) => setParam('category', id);

  const inCategory = products.data ?? [];
  // The search also reads typos and the other alphabet or layout (D53); the table keeps its order.
  const rows = filterSearch(
    inCategory.filter(
      (product) => (!brand || product.brand === brand) && (show === 'all' || SHOW_FILTERS[show](product)),
    ),
    query,
    (product) => [product.name, product.brand, product.category.name],
  );
  // Every brand, also those without products (so they can be deleted); counts follow the category filter.
  const brandItems: TaxonomyItem[] =
    brandList.data?.map((item) => ({
      id: item.id,
      name: item.name,
      count: item.count,
      discountPercent: item.discountPercent,
    })) ??
    [...new Set((allProducts.data ?? []).map((product) => product.brand))].map((name) => ({
      id: '',
      name,
      count: 0,
    }));
  const brandNames = brandItems.map((item) => item.name).sort((a, b) => a.localeCompare(b, 'ru'));
  const brandChips = [
    { name: undefined, label: copy.products.all, count: inCategory.length, item: null },
    ...brandNames.map((name) => ({
      name,
      label: name,
      count: inCategory.filter((product) => product.brand === name).length,
      item: brandItems.find((item) => item.name === name && item.id) ?? null,
    })),
  ];
  const categoryItems: TaxonomyItem[] = (categories.data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    count: c.count,
  }));
  const filtered = Boolean(brand || query.trim() || show !== 'all');

  const changed = (kind: 'category' | 'brand', item: TaxonomyItem, change: TaxonomyChange) => {
    if (kind === 'category' && item.id === category) {
      if (change.type === 'merged') setCategory(change.into.id);
      if (change.type === 'deleted') setCategory(undefined);
    }
    if (kind === 'brand' && item.name === brand) {
      if (change.type === 'renamed') setParam('brand', change.name);
      if (change.type === 'merged') setParam('brand', change.into.name);
      if (change.type === 'deleted') setParam('brand');
    }
  };

  const addCategory = () => {
    const name = newName.trim();
    if (!name) return setAdding(false);
    createCategory.mutate(name, {
      onSuccess: () => {
        toast.success(copy.products.categoryAdded);
        setNewName('');
        setAdding(false);
      },
      onError: (error) => toast.error(errorText(error)),
    });
  };

  const chips = [
    { id: undefined, name: copy.products.all, count: total },
    ...(categories.data ?? []).map((c) => ({ id: c.id, name: c.name, count: c.count })),
  ];

  return (
    <>
      <PageHeader
        title={copy.products.title}
        lead={allProducts.data && categories.data ? copy.products.count(total, catCount) : undefined}
      >
        <div className="flex flex-wrap items-center gap-2">
          <CopyLinkButton path="/catalog" variant="outline">
            {copy.share.catalog}
          </CopyLinkButton>
          <Button
            onClick={() =>
              void navigate({
                pathname: '/products/new',
                search: new URLSearchParams({
                  ...(category ? { category } : {}),
                  ...(brand ? { brand } : {}),
                }).toString(),
              })
            }
          >
            <PlusIcon />
            {copy.products.add}
          </Button>
        </div>
      </PageHeader>

      <Card className="mt-6 flex flex-col gap-3.5 px-5 py-[18px]">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-base font-semibold">{copy.products.categories}</span>
          <span className="text-[13px] text-muted">{copy.products.categoriesHint}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => {
            const item = categoryItems.find((c) => c.id === chip.id);
            return (
              <FilterChip
                key={chip.id ?? 'all'}
                label={chip.name}
                count={chip.count}
                on={chip.id === category}
                onSelect={() => setCategory(chip.id)}
                {...(item ? { onManage: () => setEditing({ kind: 'category', item }) } : {})}
              />
            );
          })}
          {adding ? (
            <div className="flex items-center gap-1.5">
              <input
                autoFocus
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                onKeyDown={(event: KeyboardEvent) => {
                  if (event.key === 'Enter') addCategory();
                  if (event.key === 'Escape') setAdding(false);
                }}
                placeholder={copy.products.categoryPlaceholder}
                aria-label={copy.products.categoryPlaceholder}
                className="h-[38px] w-[180px] rounded-full border border-ink bg-surface px-3 text-sm outline-none"
              />
              <button
                type="button"
                onClick={addCategory}
                disabled={createCategory.isPending}
                className="h-[38px] rounded-full bg-ink px-3.5 text-sm font-semibold text-white"
              >
                {copy.editor.add}
              </button>
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="h-[38px] px-2.5 text-sm font-semibold text-muted"
              >
                {copy.editor.cancel}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="inline-flex h-[38px] items-center gap-1.5 rounded-full border border-dashed px-3.5 text-sm font-semibold"
            >
              <PlusIcon />
              {copy.products.addCategory}
            </button>
          )}
        </div>
        <DuplicatesNote items={categoryItems} />
        {brandNames.length > 0 && (
          <>
            <span className="mt-1 text-base font-semibold">{copy.products.brands}</span>
            <div className="flex flex-wrap items-center gap-2">
              {brandChips.map((chip) => {
                const item = chip.item;
                return (
                  <FilterChip
                    key={chip.name ?? 'all'}
                    label={chip.label}
                    count={chip.count}
                    {...(item?.discountPercent ? { discountPercent: item.discountPercent } : {})}
                    on={chip.name === brand}
                    onSelect={() => setParam('brand', chip.name)}
                    {...(item ? { onManage: () => setEditing({ kind: 'brand', item }) } : {})}
                  />
                );
              })}
            </div>
            <DuplicatesNote items={brandItems} />
          </>
        )}
      </Card>

      <TaxonomyDialog
        kind={editing?.kind ?? 'category'}
        item={editing?.item ?? null}
        others={(editing?.kind === 'brand' ? brandItems : categoryItems).filter(
          (other) => other.id && other.id !== editing?.item.id,
        )}
        onClose={() => setEditing(null)}
        onChanged={(item, change) => changed(editing?.kind ?? 'category', item, change)}
      />

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <input
          type="search"
          value={query}
          onChange={(event) => setParam('q', event.target.value)}
          placeholder={copy.products.search}
          aria-label={copy.products.search}
          className={cn(inputClass, 'w-full sm:w-[340px]')}
        />
        <Segmented
          label={copy.products.showLabel}
          value={show}
          onChange={(key) => setParam('show', key === 'all' ? undefined : key)}
          options={SHOWS.map((key) => ({
            key,
            label: copy.products.show[key],
            ...(key === 'all' ? {} : { count: inCategory.filter(SHOW_FILTERS[key]).length }),
          }))}
        />
      </div>

      <Card className="mt-4">
        <ProductList
          rows={rows}
          selection={selection}
          footer={
            <>
              {products.isPending && <TableMessage>{copy.loading}</TableMessage>}
              {products.isError && !products.data && <TableMessage>{copy.errors.load}</TableMessage>}
              {products.data && rows.length === 0 && (
                <TableMessage>
                  {filtered ? (
                    <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                      {copy.products.notFound}
                      <button
                        type="button"
                        onClick={() =>
                          setParams((current) => {
                            const next = new URLSearchParams(current);
                            next.delete('brand');
                            next.delete('q');
                            next.delete('show');
                            return next;
                          })
                        }
                        className="font-semibold text-ink underline underline-offset-2"
                      >
                        {copy.products.resetFilters}
                      </button>
                    </span>
                  ) : (
                    copy.products.empty
                  )}
                </TableMessage>
              )}
            </>
          }
        />
      </Card>
      {chosen.length > 0 && (
        <BulkBar chosen={chosen} categories={categoryItems} onClear={() => setSelected(new Set())} />
      )}
    </>
  );
}

/** A filter chip; `onManage` adds the «⋯» that opens the category or brand settings. */
function FilterChip({
  label,
  count,
  discountPercent,
  on,
  onSelect,
  onManage,
}: {
  label: string;
  count: number;
  /** The brand's discount (D56), shown on its chip. */
  discountPercent?: number;
  on: boolean;
  onSelect: () => void;
  onManage?: () => void;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-[38px] items-center rounded-full border text-sm font-semibold',
        onManage ? 'pr-1 pl-3.5' : 'px-3.5',
        on ? 'border-ink bg-ink text-white' : 'border-input bg-surface text-ink',
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={on}
        className={cn('flex h-full items-center gap-1.5', onManage && 'pr-1.5')}
      >
        {label}
        <span className="font-normal opacity-70">{count}</span>
        {discountPercent ? (
          <span
            title={copy.taxonomy.discountChip(discountPercent)}
            className={cn(
              'rounded-full px-1.5 py-0.5 text-xs leading-none font-semibold',
              on ? 'bg-white/20 text-white' : 'bg-red-soft text-red',
            )}
          >
            <span className="sr-only">{copy.taxonomy.discountChip(discountPercent)}</span>
            <span aria-hidden="true">{formatDiscount(discountPercent)}</span>
          </span>
        ) : null}
      </button>
      {onManage && (
        <button
          type="button"
          onClick={onManage}
          aria-label={copy.products.manage(label)}
          title={copy.products.manage(label)}
          className="flex size-[30px] items-center justify-center rounded-full opacity-60 hover:bg-black/10 hover:opacity-100 focus-visible:opacity-100"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="19" cy="12" r="1.8" />
          </svg>
        </button>
      )}
    </span>
  );
}

/** Names that differ only in case, spaces or punctuation («Dr. SGN» / «Dr.SGN»): a hint to merge them. */
function DuplicatesNote({ items }: { items: TaxonomyItem[] }) {
  const groups = new Map<string, string[]>();
  for (const item of items) {
    const key = nameKey(item.name);
    groups.set(key, [...(groups.get(key) ?? []), item.name]);
  }
  const duplicates = [...groups.values()].filter((names) => names.length > 1);
  if (!duplicates.length) return null;
  return (
    <p className="rounded-[14px] border border-amber-border bg-amber-soft px-3.5 py-2.5 text-sm leading-normal text-amber-ink">
      {copy.products.duplicates(
        duplicates.map((names) => names.map((name) => `«${name}»`).join(' и ')).join('; '),
      )}
    </p>
  );
}

export function PlusIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
