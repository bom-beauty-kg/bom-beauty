import { describe, expect, it } from 'vitest';
import { shareLink } from './share';

const SITE = 'https://bom-beauty.com';

describe('shareLink', () => {
  it('tags a page with the Instagram source', () => {
    expect(shareLink(SITE, '/catalog/ampula-azulen-blue-ampoule')).toBe(
      'https://bom-beauty.com/catalog/ampula-azulen-blue-ampoule?utm_source=instagram',
    );
    expect(shareLink(SITE, '/')).toBe('https://bom-beauty.com/?utm_source=instagram');
  });

  it("keeps the page's own query", () => {
    expect(shareLink(SITE, '/programs/acne?variant=mini')).toBe(
      'https://bom-beauty.com/programs/acne?variant=mini&utm_source=instagram',
    );
  });

  it('replaces a source instead of adding a second one', () => {
    expect(shareLink(SITE, '/wholesale?utm_source=whatsapp')).toBe(
      'https://bom-beauty.com/wholesale?utm_source=instagram',
    );
  });

  it('takes another source and a site address with a trailing slash', () => {
    expect(shareLink(`${SITE}/`, '/programs', 'whatsapp')).toBe(
      'https://bom-beauty.com/programs?utm_source=whatsapp',
    );
  });
});
