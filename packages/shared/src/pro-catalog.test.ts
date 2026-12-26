import { describe, expect, it } from 'vitest';
import {
  groupProCatalog,
  moveProCatalogGroup,
  moveProCatalogItem,
  orderProCatalog,
  proCatalogHasName,
  proCatalogItemFromProduct,
} from './pro-catalog';
import { proCatalogItemSchema } from './schemas/content';

const item = (id: string, group = '') => ({ id, group });
const ids = (items: { id: string }[]) => items.map((entry) => entry.id).join(' ');

describe('pro catalog sections', () => {
  const items = [
    item('a', 'Филлеры'),
    item('b', 'Мезо'),
    item('c', ' Филлеры '),
    item('d'),
    item('e', 'Мезо'),
  ];

  it('groups the cards by section in order of first appearance', () => {
    expect(groupProCatalog(items).map((group) => `${group.name}: ${ids(group.items)}`)).toEqual([
      'Филлеры: a c',
      'Мезо: b e',
      ': d',
    ]);
    expect(ids(orderProCatalog(items))).toBe('a c b e d');
  });

  it('moves a card inside its section only', () => {
    expect(ids(moveProCatalogItem(items, 'c', -1))).toBe('c a b e d');
    expect(ids(moveProCatalogItem(items, 'a', 1))).toBe('c a b e d');
    // Already first in its section: the order stays.
    expect(ids(moveProCatalogItem(items, 'b', -1))).toBe('a c b e d');
    expect(ids(moveProCatalogItem(items, 'd', 1))).toBe('a c b e d');
  });

  it('moves a whole section', () => {
    expect(ids(moveProCatalogGroup(items, 'Мезо', -1))).toBe('b e a c d');
    expect(ids(moveProCatalogGroup(items, 'Мезо', 1))).toBe('a c d b e');
    expect(ids(moveProCatalogGroup(items, 'Филлеры', -1))).toBe('a c b e d');
  });
});

describe('a card from a shop product', () => {
  const id = '0193e0c4-0000-7000-8000-000000000001';
  const product = {
    name: ' Rejuran Healer ',
    brandName: 'Rejuran',
    volume: '2 мл × 1 шприц',
    purpose: 'Восстановление кожи',
    description: 'Полинуклеотиды.\nКурс из трёх процедур.',
    images: [{ id: '0193e0c4-0000-7000-8000-00000000000a' }, { id: '0193e0c4-0000-7000-8000-00000000000b' }],
  };

  it('copies the name, brand, volume, description and the first photo', () => {
    const card = proCatalogItemFromProduct(product, { id, group: ' Биоревитализанты ' });
    expect(card).toEqual({
      id,
      name: 'Rejuran Healer',
      group: 'Биоревитализанты',
      brand: 'Rejuran',
      volume: '2 мл × 1 шприц',
      description: 'Полинуклеотиды.\nКурс из трёх процедур.',
      imageMediaId: '0193e0c4-0000-7000-8000-00000000000a',
    });
    expect(proCatalogItemSchema.parse(card)).toEqual(card);
  });

  it('falls back to the short purpose and to no photo', () => {
    const card = proCatalogItemFromProduct({ ...product, description: '', images: [] }, { id, group: '' });
    expect(card.description).toBe('Восстановление кожи');
    expect(card.imageMediaId).toBeNull();
  });

  it('cuts a description longer than a card holds at a word, so the card still saves', () => {
    const card = proCatalogItemFromProduct(
      { ...product, description: 'слово '.repeat(600) },
      { id, group: '' },
    );
    expect(card.description.length).toBeLessThanOrEqual(2000);
    expect(card.description.endsWith('слово')).toBe(true);
    expect(proCatalogItemSchema.safeParse(card).success).toBe(true);
  });

  it('knows a name that is already in the catalog, whatever the case', () => {
    const items = [{ name: 'Rejuran Healer' }];
    expect(proCatalogHasName(items, ' rejuran healer ')).toBe(true);
    expect(proCatalogHasName(items, 'Rejuran HB')).toBe(false);
  });
});
