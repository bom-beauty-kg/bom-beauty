import type { ContentValue, ImageRef, ProCatalogItem } from '@bom/shared';
import { groupProCatalog } from '@bom/shared/web';
import { BbImage, PhotoPlaceholder } from '@/components/bb-image';
import { ChevronDownIcon } from '@/components/icons';
import { AccentTitle, card, outlineButton, SectionTitle } from '@/components/ui';
import { copy } from '@/content/copy';
import { cn } from '@/lib/cn';
import { ProductPriceButton } from './wholesale-client';

type ProCatalogData = ContentValue<'wholesale'>['proCatalog'];

/** Anchor of the section, for the link the owner copies in the admin. */
export const PRO_CATALOG_ID = 'pro-catalog';

/** Descriptions longer than this start folded under «Читать полностью». */
const LONG_DESCRIPTION = 170;

/**
 * «Каталог для косметологов» on the wholesale page (owner request 2026-12-25, D57; not in the design, built from its
 * cards): preparations for the cabinet with a photo and a description. No prices and no orders here: «Узнать цену»
 * opens the price request with the preparation's name. Hidden while the owner has added no cards.
 */
export function ProCatalog({
  data,
  images,
  className,
}: {
  data: ProCatalogData;
  images: Record<string, ImageRef>;
  className?: string;
}) {
  if (data.items.length === 0) return null;
  const groups = groupProCatalog(data.items);
  const named = groups.filter((group) => group.name);
  return (
    <section id={PRO_CATALOG_ID} className={cn('flex scroll-mt-24 flex-col gap-3.5', className)}>
      <SectionTitle
        title={<AccentTitle text={data.title || copy.header.tabs.wholesale} />}
        {...(data.lead ? { lead: data.lead } : {})}
      />
      {named.length > 1 && (
        <nav aria-label={copy.wholesale.proSections}>
          <ul className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
            {groups.map((group, index) =>
              group.name ? (
                <li key={group.name} className="flex-none">
                  <a
                    href={`#${PRO_CATALOG_ID}-${index}`}
                    className="inline-flex h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-[15px] font-semibold whitespace-nowrap text-ink hover:border-line-hover"
                  >
                    {group.name}
                    <span className="font-normal text-muted">{group.items.length}</span>
                  </a>
                </li>
              ) : null,
            )}
          </ul>
        </nav>
      )}
      {groups.map((group, index) => (
        <div
          key={group.name || 'ungrouped'}
          id={`${PRO_CATALOG_ID}-${index}`}
          className="flex scroll-mt-24 flex-col gap-2.5"
        >
          {group.name && (
            <h3 className="px-1 pt-2 text-[19px] leading-[1.3] font-semibold tracking-[-0.01em]">
              {group.name}
            </h3>
          )}
          <ul className="grid gap-2.5 lg:grid-cols-2 lg:gap-4">
            {group.items.map((item) => (
              <ProCard
                key={item.id}
                item={item}
                image={item.imageMediaId ? (images[item.imageMediaId] ?? null) : null}
                grouped={Boolean(group.name)}
              />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function ProCard({
  item,
  image,
  grouped,
}: {
  item: ProCatalogItem;
  image: ImageRef | null;
  /** Under a section heading the card's name is one level deeper. */
  grouped: boolean;
}) {
  const Name = grouped ? 'h4' : 'h3';
  const meta = [item.brand, item.volume].filter(Boolean).join(' · ');
  return (
    <li className={cn(card, 'flex flex-col p-3.5')}>
      <div className="flex items-start gap-3.5">
        <span className="relative flex size-[92px] flex-none items-center justify-center overflow-hidden rounded-[calc(var(--rc)-8px)] bg-surface-2 lg:size-[112px]">
          <BbImage
            image={image}
            sizes="(min-width: 1024px) 112px, 92px"
            width={224}
            alt={item.name}
            placeholder={<PhotoPlaceholder label={copy.common.photo} />}
          />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1 pt-0.5">
          {meta && <span className="text-[13px] leading-[1.35] text-muted">{meta}</span>}
          <Name className="text-[17px] leading-[1.3] font-semibold [overflow-wrap:anywhere]">
            {item.name}
          </Name>
        </div>
      </div>
      {item.description && <Description id={item.id} text={item.description} />}
      {/* Cards of one row are equally tall on desktop: the button stays at the bottom of each. */}
      <span className="flex-1" />
      <ProductPriceButton name={item.name} className={cn(outlineButton, 'tap mt-3.5 h-11 text-[15px]')}>
        {copy.wholesale.proAskPrice}
      </ProductPriceButton>
    </li>
  );
}

/**
 * The description, folded to four lines when long. The fold is a checkbox and CSS, so «Читать полностью» works
 * without JavaScript and the whole text stays in the page for search engines.
 */
function Description({ id, text }: { id: string; text: string }) {
  const textClass = 'text-[15px] leading-[1.5] text-pretty whitespace-pre-line text-muted';
  const long = text.length > LONG_DESCRIPTION || text.split('\n').length > 4;
  if (!long) return <p className={cn(textClass, 'mt-3')}>{text}</p>;
  const toggleId = `pro-more-${id}`;
  return (
    <div className="mt-3 flex flex-col items-start">
      <input id={toggleId} type="checkbox" className="peer sr-only" />
      <p className={cn(textClass, 'line-clamp-4 peer-checked:line-clamp-none')}>{text}</p>
      <label
        htmlFor={toggleId}
        className="group mt-1 inline-flex h-11 cursor-pointer items-center gap-1 rounded-md text-[15px] font-semibold text-accent-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent peer-checked:[&>.less]:inline peer-checked:[&>.more]:hidden peer-checked:[&>svg]:rotate-180"
      >
        <span className="more">{copy.wholesale.proMore}</span>
        <span className="less hidden">{copy.wholesale.proLess}</span>
        <ChevronDownIcon size={16} className="flex-none transition-transform" />
      </label>
    </div>
  );
}
