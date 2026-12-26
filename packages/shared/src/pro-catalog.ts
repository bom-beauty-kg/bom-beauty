import type { ProCatalogItem } from './schemas/content';

// «Каталог для косметологов» on the wholesale page (D57): how the cards fall into sections. The site and the admin
// list group them the same way, so the owner arranges exactly what the visitor sees.

export interface ProCatalogGroup<T> {
  /** The section heading; empty for cards without a section. */
  name: string;
  items: T[];
}

/** The cards under their section headings; sections come in the order they first appear in the list. */
export function groupProCatalog<T extends { group: string }>(items: readonly T[]): ProCatalogGroup<T>[] {
  const groups: ProCatalogGroup<T>[] = [];
  for (const item of items) {
    const name = item.group.trim();
    const group = groups.find((entry) => entry.name === name);
    if (group) group.items.push(item);
    else groups.push({ name, items: [item] });
  }
  return groups;
}

/** The list with every section's cards next to each other, as the page shows them. */
export function orderProCatalog<T extends { group: string }>(items: readonly T[]): T[] {
  return groupProCatalog(items).flatMap((group) => group.items);
}

/**
 * Moves a card one place up or down inside its section (`by` −1 or 1). At the edge of the section nothing changes:
 * a card changes its section in its own form.
 */
export function moveProCatalogItem<T extends { id: string; group: string }>(
  items: readonly T[],
  id: string,
  by: -1 | 1,
): T[] {
  return groupProCatalog(items).flatMap((group) => {
    const from = group.items.findIndex((item) => item.id === id);
    const to = from + by;
    if (from < 0 || to < 0 || to >= group.items.length) return group.items;
    const next = [...group.items];
    const [moved] = next.splice(from, 1);
    if (moved) next.splice(to, 0, moved);
    return next;
  });
}

/** Moves a whole section one place up or down the page. */
export function moveProCatalogGroup<T extends { group: string }>(
  items: readonly T[],
  name: string,
  by: -1 | 1,
): T[] {
  const groups = groupProCatalog(items);
  const from = groups.findIndex((group) => group.name === name);
  const to = from + by;
  if (from < 0 || to < 0 || to >= groups.length) return groups.flatMap((group) => group.items);
  const [moved] = groups.splice(from, 1);
  if (moved) groups.splice(to, 0, moved);
  return groups.flatMap((group) => group.items);
}

/** What a card takes from a shop product (the admin's product detail has all of it). */
export interface ProCatalogSource {
  name: string;
  brandName: string;
  volume: string;
  purpose: string;
  description: string;
  images: readonly { id: string }[];
}

/** Text of a product cut to what a card field holds, never in the middle of a word when a space is near. */
function fit(value: string, max: number): string {
  const text = value.trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.8 ? cut.slice(0, space) : cut).trimEnd();
}

/**
 * A card filled from a shop product (owner request 2026-12-26): the same name, brand, volume, first photo and
 * description, as a copy. The card and the product live apart after that, so the wholesale text can differ.
 */
export function proCatalogItemFromProduct(
  product: ProCatalogSource,
  card: { id: string; group: string },
): ProCatalogItem {
  return {
    id: card.id,
    name: fit(product.name, 120),
    group: card.group.trim(),
    brand: fit(product.brandName, 60),
    volume: fit(product.volume, 60),
    description: fit(product.description || product.purpose, 2000),
    imageMediaId: product.images[0]?.id ?? null,
  };
}

/** Whether the catalog already has a card with this name (cards are copies, so the name is all that links them). */
export function proCatalogHasName(items: readonly { name: string }[], name: string): boolean {
  const wanted = name.trim().toLowerCase();
  return items.some((item) => item.name.trim().toLowerCase() === wanted);
}
