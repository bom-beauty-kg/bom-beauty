import { Inject, Injectable } from '@nestjs/common';
import type {
  Brand,
  Category,
  ProductCard,
  ProductDetail,
  ProgramCard,
  ProgramDetail,
  ProgramVariant,
  QuizConfig,
  RoutineStep,
  Sitemap,
} from '@bom/shared';
import type { Env } from '../config/env';
import { ENV } from '../config/env.module';
import { notFound } from '../common/errors';
import {
  fileMediaSelect,
  imageMediaSelect,
  toFileRef,
  toImageRef,
  toVideoRef,
  videoSelect,
} from '../common/media-refs';
import { PrismaService } from '../prisma/prisma.service';
import {
  productCardSelect,
  productOffer,
  productOrder,
  productPriceSelect,
  toProductCard,
  type ProductPriceRow,
} from './catalog.selects';
import { offeredVariants, type VariantPrices } from './program-variants';
import { loadQuizConfig } from './quiz-config';
import { autoRelated, chosenRelatedSelect, programmedWithSelect } from './related-products';

/** The product page also shows «О бренде». */
const brandWithDescription = { select: { name: true, description: true, discountPercent: true } } as const;

const programCardSelect = {
  id: true,
  slug: true,
  title: true,
  symptom: true,
  badge: true,
  priceKgs: true,
  miniPriceKgs: true,
  maxPriceKgs: true,
  inStock: true,
  quizGoal: true,
  quizSkins: true,
  video: { select: videoSelect },
  cover: { select: imageMediaSelect },
  // Every variant's items; toProgramCard splits them.
  items: {
    orderBy: { order: 'asc' },
    select: {
      variant: true,
      product: {
        select: {
          slug: true,
          name: true,
          ...productPriceSelect,
          images: {
            orderBy: { order: 'asc' },
            take: 1,
            select: { alt: true, media: { select: imageMediaSelect } },
          },
        },
      },
    },
  },
} as const;

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async categories(): Promise<Category[]> {
    const rows = await this.prisma.category.findMany({
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
      select: { slug: true, name: true, _count: { select: { products: { where: { published: true } } } } },
    });
    return rows.map((row) => ({ slug: row.slug, name: row.name, count: row._count.products }));
  }

  async products(category?: string): Promise<ProductCard[]> {
    const rows = await this.prisma.product.findMany({
      where: { published: true, ...(category ? { category: { slug: category } } : {}) },
      orderBy: productOrder,
      select: productCardSelect,
    });
    return rows.map(toProductCard);
  }

  async product(slug: string): Promise<ProductDetail> {
    const row = await this.prisma.product.findFirst({
      where: { slug, published: true },
      select: {
        ...productCardSelect,
        brand: brandWithDescription,
        description: true,
        howToUse: true,
        inci: true,
        seoTitle: true,
        seoDescription: true,
        updatedAt: true,
        images: { orderBy: { order: 'asc' }, select: { alt: true, media: { select: imageMediaSelect } } },
        programItems: {
          ...programmedWithSelect,
          select: {
            program: { select: { slug: true, title: true, ...programmedWithSelect.select.program.select } },
          },
        },
        related: chosenRelatedSelect,
      },
    });
    if (!row) throw notFound();
    // «С этим средством ещё берут»: the owner's picks (D49), otherwise the site's.
    const related = row.related.length
      ? row.related.map(({ related: product }) => product)
      : await autoRelated(
          this.prisma,
          row.id,
          row.programItems.flatMap((item) => item.program.items.map(({ product }) => product)),
        );
    const images = row.images.flatMap((image) => {
      const ref = toImageRef(image.media, image.alt || row.name);
      return ref ? [ref] : [];
    });
    return {
      ...toProductCard(row),
      brandDescription: row.brand.description,
      description: row.description,
      howToUse: row.howToUse,
      inci: row.inci,
      images,
      // A product in several variants of one program lists that program once.
      programs: [
        ...new Map(
          row.programItems.map(({ program }) => [program.slug, { slug: program.slug, title: program.title }]),
        ).values(),
      ],
      related: related.map(toProductCard),
      seo: { title: row.seoTitle, description: row.seoDescription },
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async programs(): Promise<ProgramCard[]> {
    const rows = await this.prisma.program.findMany({
      where: { published: true },
      orderBy: [{ order: 'asc' }, { title: 'asc' }],
      select: programCardSelect,
    });
    return rows.map((row) => this.toProgramCard(row));
  }

  async program(slug: string): Promise<ProgramDetail> {
    const row = await this.prisma.program.findFirst({
      where: { slug, published: true },
      select: {
        ...programCardSelect,
        headline: true,
        course: true,
        fit: true,
        description: true,
        seoTitle: true,
        seoDescription: true,
        updatedAt: true,
        protocol: { select: fileMediaSelect },
        items: {
          orderBy: { order: 'asc' },
          select: { variant: true, product: { select: productCardSelect } },
        },
        steps: {
          orderBy: { order: 'asc' },
          select: {
            period: true,
            text: true,
            product: { select: { slug: true, name: true, shortName: true } },
          },
        },
      },
    });
    if (!row) throw notFound();

    const card = this.toProgramCard(row);
    const variants = offeredVariants(row, row.items).map(({ variant, priceKgs, items: rows }) => {
      const items = rows.map((item) => toProductCard(item.product));
      return {
        variant,
        priceKgs,
        itemCount: items.length,
        thumbs: items.map((item) => ({ slug: item.slug, image: item.image })),
        items,
        sumKgs: items.reduce((sum, item) => sum + item.priceKgs, 0),
      };
    });
    const standard = variants.find((v) => v.variant === 'standard');
    const items = standard?.items ?? [];
    const step = (s: (typeof row.steps)[number]): RoutineStep => ({
      productSlug: s.product.slug,
      title: s.product.shortName ?? s.product.name,
      text: s.text,
    });
    return {
      ...card,
      headline: row.headline,
      course: row.course,
      fit: row.fit,
      description: row.description,
      items,
      sumKgs: standard?.sumKgs ?? 0,
      variants,
      steps: {
        am: row.steps.filter((s) => s.period === 'am').map(step),
        pm: row.steps.filter((s) => s.period === 'pm').map(step),
      },
      video: toVideoRef(row.video),
      protocol: toFileRef(row.protocol, this.env.MEDIA_PUBLIC_URL),
      seo: { title: row.seoTitle, description: row.seoDescription },
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  quiz(): Promise<QuizConfig> {
    return loadQuizConfig(this.prisma);
  }

  async brands(): Promise<Brand[]> {
    return this.prisma.brand.findMany({
      where: { products: { some: { published: true } } },
      orderBy: { name: 'asc' },
      select: { slug: true, name: true },
    });
  }

  async sitemap(): Promise<Sitemap> {
    const [programs, products] = await Promise.all([
      this.prisma.program.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
      this.prisma.product.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
    ]);
    const iso = (rows: { slug: string; updatedAt: Date }[]) =>
      rows.map((row) => ({ slug: row.slug, updatedAt: row.updatedAt.toISOString() }));
    return { programs: iso(programs), products: iso(products) };
  }

  private toProgramCard(
    row: VariantPrices & {
      id: string;
      slug: string;
      title: string;
      symptom: string;
      badge: string | null;
      inStock: boolean;
      quizGoal: ProgramCard['quiz']['goal'];
      quizSkins: ProgramCard['quiz']['skins'];
      video: Parameters<typeof toVideoRef>[0];
      cover: Parameters<typeof toImageRef>[0];
      items: {
        variant: ProgramVariant;
        product: ProductPriceRow & {
          slug: string;
          name: string;
          images: { alt: string; media: Parameters<typeof toImageRef>[0] }[];
        };
      }[];
    },
  ): ProgramCard {
    const video = toVideoRef(row.video);
    const variants = offeredVariants(row, row.items).map(({ variant, priceKgs, items }) => ({
      variant,
      priceKgs,
      itemCount: items.length,
      thumbs: items.map(({ product }) => ({
        slug: product.slug,
        image: toImageRef(product.images[0]?.media, product.images[0]?.alt || product.name),
      })),
      // «По отдельности» is what the products cost today, discounts included (D56).
      sumKgs: items.reduce((sum, { product }) => sum + productOffer(product).priceKgs, 0),
    }));
    const standard = variants.find((v) => v.variant === 'standard');
    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      symptom: row.symptom,
      badge: row.badge,
      priceKgs: row.priceKgs,
      inStock: row.inStock,
      itemCount: standard?.itemCount ?? 0,
      thumbs: standard?.thumbs ?? [],
      variants,
      cover: toImageRef(row.cover, row.title),
      video: video ? { durationSec: video.durationSec, poster: video.poster } : null,
      quiz: { goal: row.quizGoal, skins: row.quizSkins },
    };
  }
}
