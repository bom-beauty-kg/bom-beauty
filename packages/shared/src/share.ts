/** `utm_source` of the links the owner copies in the admin to post on Instagram. */
export const SHARE_UTM_SOURCE = 'instagram';

/**
 * A site page's address tagged with where it is posted, so orders and leads that start from it show the source in the
 * admin (the site keeps the first UTM tags of a visit). The page's own query, such as `?variant=mini`, stays.
 */
export function shareLink(siteUrl: string, path: string, source: string = SHARE_UTM_SOURCE): string {
  const url = new URL(path, siteUrl);
  url.searchParams.set('utm_source', source);
  return url.toString();
}
