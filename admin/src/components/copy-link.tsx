import { shareLink } from '@bom/shared';
import type { ReactNode, SVGProps } from 'react';
import { toast } from 'sonner';
import { copy } from '@/content/copy';
import { env } from '@/env';
import { cn } from '@/lib/utils';

const STYLES = {
  /** Beside «Открыть на сайте» in an editor header. */
  text: 'text-sm font-semibold text-muted hover:text-ink',
  /** Beside a page's main button. */
  outline:
    'inline-flex h-11 items-center gap-2 rounded-control border border-input bg-surface px-[18px] text-[15px] font-semibold whitespace-nowrap hover:border-input-hover',
  /** In a table row or a phone card. */
  icon: 'flex size-[38px] flex-none items-center justify-center rounded-control border border-input bg-surface text-muted hover:border-input-hover hover:text-ink',
} as const;

/** The older copy path, for browsers and frames that refuse the Clipboard API (some in-app browsers). */
function copyWithSelection(text: string): boolean {
  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
  }
}

async function copyLink(path: string, hidden: boolean): Promise<void> {
  const link = shareLink(env.VITE_SITE_URL, path);
  const copied = await Promise.resolve()
    .then(() => navigator.clipboard.writeText(link))
    .then(
      () => true,
      () => copyWithSelection(link),
    );
  if (copied) toast.success(hidden ? copy.share.copiedHidden : copy.share.copied);
  // Never a dead end: the link itself, to copy by hand.
  else toast.error(copy.share.failed, { description: link, duration: 20_000 });
}

/**
 * Copies a site page's address with `utm_source=instagram`, so orders and leads that start from it show the source.
 * A hidden page still copies, with a warning: customers get «не найдено» until it is published.
 */
export function CopyLinkButton({
  path,
  hidden = false,
  variant = 'text',
  name,
  className,
  children,
}: {
  /** Site path, e.g. `/catalog/<slug>`. */
  path: string;
  hidden?: boolean;
  variant?: keyof typeof STYLES;
  /** What the link opens, for the icon button's accessible name. */
  name?: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      title={copy.share.hint}
      aria-label={variant === 'icon' ? copy.share.copyFor(name ?? path) : undefined}
      onClick={() => void copyLink(path, hidden)}
      className={cn(STYLES[variant], className)}
    >
      {variant !== 'text' && <LinkIcon />}
      {variant !== 'icon' && (children ?? copy.share.copy)}
    </button>
  );
}

export function LinkIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
      <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
    </svg>
  );
}
