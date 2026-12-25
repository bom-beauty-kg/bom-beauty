import { describe, expect, it } from 'vitest';
import { groupProCatalog, moveProCatalogGroup, moveProCatalogItem, orderProCatalog } from './pro-catalog';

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
