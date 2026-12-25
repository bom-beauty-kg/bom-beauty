import { z } from '../zod';
import { WHOLESALE_COUNTRIES } from '../enums';
import { productCardSchema } from './catalog';
import { fileRefSchema, imageRefSchema, videoRefSchema } from './common';

// Owner-editable content blocks (docs/DATA-MODEL.md §4). Fields added after launch use `.default()` so stored rows
// written before them still parse. In titles, `*word*` marks the accent word
// (italic, accent colour), as in the design's "Время *расцвета* и сияния вашей кожи".

const text = (max = 500) => z.string().trim().max(max);
const titledText = z.object({ title: text(120), text: text(400) });
const stat = z.object({ value: text(40), label: text(120) });
/**
 * A point of "Профессиональный уход vs масс-маркет": a short title over one line of text (design 2026-10). Rows saved
 * before then hold plain strings; they read as titles without text.
 */
const comparisonPoint = z.preprocess(
  (value) => (typeof value === 'string' ? { title: value, text: '' } : value),
  z.object({ title: text(80), text: text(200) }),
);
const comparisonSide = z.object({
  eyebrow: text(60),
  title: text(80),
  points: z.array(comparisonPoint).max(5),
});

/**
 * Headings of the programs (owner request 2026-11-14, D50): the «Программы» page title and lead, the home section
 * title and lead. The page title and lead are the owner's wording; the home ones are the design's.
 */
export const PROGRAMS_TEXT_DEFAULTS = {
  pageTitle: 'Готовые *профессиональные программы ухода*',
  pageLead: 'К каждой программе прилагается протокол с подробной схемой ухода.',
  homeTitle: 'Готовые программы ухода',
  homeLead: 'Полный уход под вашу проблему кожи — в одном наборе',
};

export const homeContentSchema = z.object({
  heroTitle: text(160),
  heroSubtitle: text(200),
  /** Нурайым's photo in the hero; tapping it plays the greeting video when there is one. */
  heroPhotoMediaId: z.uuid().nullable().default(null),
  greetingVideoId: z.uuid().nullable(),
  /** 2:1 photo on top of the «Каталог» card. */
  catalogImageMediaId: z.uuid().nullable().default(null),
  comparison: z.object({ title: text(120), subtitle: text(200), mass: comparisonSide, pro: comparisonSide }),
  about: z.object({
    caption: text(80),
    text: text(1500),
    stats: z.array(stat).max(4),
    photoMediaId: z.uuid().nullable().default(null),
  }),
  reviewsTitle: text(80),
  reviewsSubtitle: text(200),
  programs: z
    .object({ pageTitle: text(160), pageLead: text(300), homeTitle: text(120), homeLead: text(200) })
    .default(PROGRAMS_TEXT_DEFAULTS),
});

/** How many preparations «Каталог для косметологов» holds. */
export const PRO_CATALOG_MAX = 80;

/**
 * One preparation of «Каталог для косметологов» on the wholesale page (owner request 2026-12-25, D57): a card with a
 * photo and a description, no price and no order. «Узнать цену» opens the price request with its name.
 */
export const proCatalogItemSchema = z.object({
  /** Made in the admin when the card is added; keeps list rows stable while the owner reorders them. */
  id: z.uuid(),
  name: z.string().trim().min(1, 'pro.name.required').max(120, 'text.too_long'),
  /** Heading the cards are grouped under («Биоревитализанты»); empty for a catalog without sections. */
  group: text(60),
  /** Manufacturer or brand, above the name. */
  brand: text(60),
  /** Volume or pack («1 мл × 2 шприца»). */
  volume: text(60),
  description: text(2000),
  imageMediaId: z.uuid().nullable(),
});
export type ProCatalogItem = z.infer<typeof proCatalogItemSchema>;

export const PRO_CATALOG_DEFAULTS = {
  title: 'Каталог для *косметологов*',
  lead: 'Препараты для кабинета. Цены и условия пришлю лично в WhatsApp.',
  items: [],
} as const;

export const wholesaleContentSchema = z.object({
  /** Phone for calls; empty until Нурайым confirms the number. */
  phone: text(40),
  /** Overrides the shop WhatsApp for price requests when set. */
  whatsapp: text(40).nullable(),
  eyebrow: text(120),
  title: text(200),
  subtitle: text(300),
  facts: z.array(text(60)).max(3),
  quote: text(400),
  intro: z.array(text(800)).max(4),
  stats: z.array(stat).max(4),
  expertise: z.array(text(60)).max(6),
  featuredProductIds: z.array(z.uuid()).max(20),
  benefits: z.array(titledText).max(4),
  steps: z.array(titledText).max(4),
  stockNote: text(200),
  delivery: z
    .array(
      z.object({
        region: text(120),
        flags: z.array(z.enum(WHOLESALE_COUNTRIES)),
        airDays: text(20),
        seaDays: text(20),
      }),
    )
    .max(6),
  catalogMediaId: z.uuid().nullable(),
  /** «Готовые протоколы от производителя» PDF; its button shows only once uploaded (owner request 2026-10-26). */
  protocolsMediaId: z.uuid().nullable().default(null),
  /** Portrait in the "Обо мне" block, shown until a video is uploaded. */
  portraitMediaId: z.uuid().nullable().default(null),
  videoId: z.uuid().nullable(),
  /** «Каталог для косметологов» (D57); the section shows once it has a card. */
  proCatalog: z
    .object({
      title: text(120),
      lead: text(300),
      items: z.array(proCatalogItemSchema).max(PRO_CATALOG_MAX, 'pro.items.max'),
    })
    .default({ ...PRO_CATALOG_DEFAULTS, items: [] }),
});

export const deliveryContentSchema = z.object({
  /** Rows under the program price ("Доставка по Бишкеку" · "в день оплаты"). */
  programFacts: z.array(z.object({ label: text(80), value: text(80) })).max(5),
  markdown: text(20000),
  faq: z.array(z.object({ q: text(300), a: text(3000) })).max(40),
});

export const markdownContentSchema = z.object({ markdown: text(100000) });

export const CONTENT_SCHEMAS = {
  home: homeContentSchema,
  wholesale: wholesaleContentSchema,
  delivery: deliveryContentSchema,
  privacy: markdownContentSchema,
  offer: markdownContentSchema,
} as const;
export type ContentKey = keyof typeof CONTENT_SCHEMAS;
export type ContentValue<K extends ContentKey> = z.infer<(typeof CONTENT_SCHEMAS)[K]>;
export const CONTENT_KEYS = Object.keys(CONTENT_SCHEMAS) as ContentKey[];

/** GET /content/:key. `data` matches CONTENT_SCHEMAS[key]; `refs` resolves the ids it mentions. */
export const contentResponseSchema = z.object({
  key: z.enum(['home', 'wholesale', 'delivery', 'privacy', 'offer']),
  data: z.record(z.string(), z.unknown()),
  refs: z.object({
    images: z.record(z.string(), imageRefSchema),
    videos: z.record(z.string(), videoRefSchema),
    files: z.record(z.string(), fileRefSchema),
    products: z.array(productCardSchema),
  }),
  updatedAt: z.iso.datetime(),
});
export type ContentResponse = z.infer<typeof contentResponseSchema>;
