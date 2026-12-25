import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  nameKey,
  productInputSchema,
  slugify,
  type AdminBrand,
  type AdminCategory,
  type AdminProduct,
  type AdminProductRow,
  type BrandInput,
  type CategoryInput,
  type ProductBulkInput,
  type ProductBulkResult,
} from '@bom/shared';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service';
import { ApiException, invalidField, notFound } from '../common/errors';
import {
  adminMediaSelect,
  adminVideoSelect,
  imageMediaSelect,
  toAdminMedia,
  toAdminVideo,
  toImageRef,
} from '../common/media-refs';
import type { Env } from '../config/env';
import { ENV } from '../config/env.module';
import type { Prisma } from '../generated/prisma/client';
import { productOffer } from '../catalog/catalog.selects';
import { autoRelatedOf } from '../catalog/related-products';
import { JobsService } from '../jobs/jobs.service';
import { PrismaService } from '../prisma/prisma.service';
import { RevalidateService, SITE_TAGS } from '../revalidate/revalidate.service';
import { redirectSlug, resolveSlug } from './slugs';

export interface Actor {
  userId: string;
  ip: string | null;
}

type ProductData = z.output<typeof productInputSchema>;

const rowSelect = {
  id: true,
  slug: true,
  name: true,
  volume: true,
  priceKgs: true,
  discountPercent: true,
  badge: true,
  inStock: true,
  published: true,
  brand: { select: { name: true, discountPercent: true } },
  category: { select: { id: true, name: true } },
  images: { orderBy: { order: 'asc' }, take: 1, select: { media: { select: imageMediaSelect } } },
  // One row per program variant that lists the product; programCount counts programs.
  programItems: { select: { programId: true } },
} satisfies Prisma.ProductSelect;

const detailSelect = {
  id: true,
  slug: true,
  name: true,
  shortName: true,
  categoryId: true,
  volume: true,
  priceKgs: true,
  discountPercent: true,
  purpose: true,
  description: true,
  howToUse: true,
  inci: true,
  badge: true,
  inStock: true,
  published: true,
  bestseller: true,
  seoulChoice: true,
  isNew: true,
  seoTitle: true,
  seoDescription: true,
  updatedAt: true,
  brand: { select: { name: true, description: true, discountPercent: true } },
  images: { orderBy: { order: 'asc' }, select: { media: { select: adminMediaSelect } } },
  video: { select: adminVideoSelect },
  programItems: { select: { program: { select: { id: true, title: true } } } },
  related: { orderBy: { order: 'asc' }, select: { relatedId: true } },
} satisfies Prisma.ProductSelect;

const brandSelect = {
  id: true,
  slug: true,
  name: true,
  description: true,
  discountPercent: true,
} satisfies Prisma.BrandSelect;

// Product changes show on product pages, program pages (item lists) and the wholesale block.
const productTags = (...slugs: string[]) => [
  SITE_TAGS.products,
  SITE_TAGS.programs,
  SITE_TAGS.content,
  ...slugs.map(SITE_TAGS.product),
];

@Injectable()
export class AdminProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly revalidator: RevalidateService,
    private readonly jobs: JobsService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Videos the products no longer show are deleted, here and in Bunny, unless something else shows them. */
  private releaseVideos(previous: (string | null)[], next: string | null = null): void {
    const videoIds = previous.filter((id): id is string => Boolean(id) && id !== next);
    if (videoIds.length) void this.jobs.addSafely('video.release', { videoIds });
  }

  // Categories

  async categories(): Promise<AdminCategory[]> {
    const rows = await this.prisma.category.findMany({
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
      select: { id: true, slug: true, name: true, order: true, _count: { select: { products: true } } },
    });
    return rows.map(({ _count, ...row }) => ({ ...row, count: _count.products }));
  }

  async createCategory(input: CategoryInput, actor: Actor): Promise<AdminCategory> {
    await this.assertCategoryNameFree(input.name);
    const slug = await resolveSlug('', input.name, async (candidate) =>
      Boolean(await this.prisma.category.findUnique({ where: { slug: candidate }, select: { id: true } })),
    );
    const last = await this.prisma.category.aggregate({ _max: { order: true } });
    const row = await this.prisma.category.create({
      data: { name: input.name, slug, order: (last._max.order ?? -1) + 1 },
      select: { id: true, slug: true, name: true, order: true },
    });
    await this.audit.log({
      ...this.actorEntry(actor),
      entity: 'category',
      entityId: row.id,
      action: 'create',
    });
    this.revalidator.revalidate([SITE_TAGS.categories]);
    return { ...row, count: 0 };
  }

  async renameCategory(id: string, input: CategoryInput, actor: Actor): Promise<AdminCategory> {
    await this.assertCategoryNameFree(input.name, id);
    const row = await this.prisma.category
      .update({
        where: { id },
        data: { name: input.name },
        select: { id: true, slug: true, name: true, order: true, _count: { select: { products: true } } },
      })
      .catch(() => null);
    if (!row) throw notFound('Категория не найдена');
    await this.audit.log({ ...this.actorEntry(actor), entity: 'category', entityId: id, action: 'update' });
    this.revalidator.revalidate([SITE_TAGS.categories, SITE_TAGS.products]);
    const { _count, ...rest } = row;
    return { ...rest, count: _count.products };
  }

  /** Only an empty category can go (design: "Удалить можно пустую категорию"). */
  async deleteCategory(id: string, actor: Actor): Promise<void> {
    const count = await this.prisma.product.count({ where: { categoryId: id } });
    if (count > 0) {
      throw new ApiException('conflict', HttpStatus.CONFLICT, 'В категории есть товары', {
        id: 'category.not_empty',
      });
    }
    const deleted = await this.prisma.category.deleteMany({ where: { id } });
    if (deleted.count === 0) throw notFound('Категория не найдена');
    await this.audit.log({ ...this.actorEntry(actor), entity: 'category', entityId: id, action: 'delete' });
    this.revalidator.revalidate([SITE_TAGS.categories]);
  }

  /** Moves every product of the category into another one, then deletes it (fixes duplicates). */
  async mergeCategory(id: string, intoId: string, actor: Actor): Promise<AdminCategory> {
    if (id === intoId) throw invalidField('intoId', 'merge.same');
    const [from, into] = await Promise.all([
      this.prisma.category.findUnique({ where: { id }, select: { name: true } }),
      this.prisma.category.findUnique({ where: { id: intoId }, select: { name: true } }),
    ]);
    if (!from || !into) throw notFound('Категория не найдена');
    const [moved] = await this.prisma.$transaction([
      this.prisma.product.updateMany({ where: { categoryId: id }, data: { categoryId: intoId } }),
      this.prisma.category.delete({ where: { id } }),
    ]);
    await this.audit.log({
      ...this.actorEntry(actor),
      entity: 'category',
      entityId: id,
      action: 'merge',
      diff: { from: from.name, into: into.name, products: moved.count },
    });
    this.revalidator.revalidate([SITE_TAGS.categories, SITE_TAGS.products]);
    const target = (await this.categories()).find((category) => category.id === intoId);
    if (!target) throw notFound('Категория не найдена');
    return target;
  }

  private async assertCategoryNameFree(name: string, exceptId?: string): Promise<void> {
    const key = nameKey(name);
    const rows = await this.prisma.category.findMany({ select: { id: true, name: true } });
    if (rows.some((row) => row.id !== exceptId && nameKey(row.name) === key)) {
      throw new ApiException('conflict', HttpStatus.CONFLICT, 'Такая категория уже есть', {
        name: 'category.name.taken',
      });
    }
  }

  // Brands: created by product saves, managed (rename, merge, delete) from the products page.

  async brands(q?: string): Promise<AdminBrand[]> {
    const rows = await this.prisma.brand.findMany({
      where: q ? { name: { contains: q, mode: 'insensitive' } } : {},
      orderBy: { name: 'asc' },
      select: { ...brandSelect, _count: { select: { products: true } } },
    });
    return rows.map(({ _count, ...row }) => ({ ...row, count: _count.products }));
  }

  /** Renames the brand and, when the request carries one, sets its discount (D56). */
  async renameBrand(id: string, input: BrandInput, actor: Actor): Promise<AdminBrand> {
    const same = await this.brandByKey(input.name, id);
    if (same) {
      throw new ApiException('conflict', HttpStatus.CONFLICT, 'Такой бренд уже есть', {
        name: 'brand.name.taken',
      });
    }
    const before = await this.prisma.brand.findUnique({ where: { id }, select: { discountPercent: true } });
    if (!before) throw notFound('Бренд не найден');
    const discountPercent = input.discountPercent ?? before.discountPercent;
    await this.prisma.brand.update({
      where: { id },
      data: { name: input.name, discountPercent },
      select: { id: true },
    });
    const repriced = discountPercent !== before.discountPercent;
    await this.audit.log({
      ...this.actorEntry(actor),
      entity: 'brand',
      entityId: id,
      action: 'update',
      ...(repriced
        ? { diff: { discountPercent: { from: before.discountPercent, to: discountPercent } } }
        : {}),
    });
    // A brand discount changes its products' prices, and with them the programs' «По отдельности».
    this.revalidator.revalidate([
      SITE_TAGS.products,
      SITE_TAGS.content,
      ...(repriced ? [SITE_TAGS.programs] : []),
    ]);
    return this.brand(id);
  }

  /** Only a brand without products can go; merge it into another one first. */
  async deleteBrand(id: string, actor: Actor): Promise<void> {
    const count = await this.prisma.product.count({ where: { brandId: id } });
    if (count > 0) {
      throw new ApiException('conflict', HttpStatus.CONFLICT, 'У бренда есть товары', {
        id: 'brand.not_empty',
      });
    }
    const deleted = await this.prisma.brand.deleteMany({ where: { id } });
    if (deleted.count === 0) throw notFound('Бренд не найден');
    await this.audit.log({ ...this.actorEntry(actor), entity: 'brand', entityId: id, action: 'delete' });
    this.revalidator.revalidate([SITE_TAGS.products, SITE_TAGS.content]);
  }

  /** Moves every product to another brand (keeping «О бренде» if the target has none), then deletes the brand. */
  async mergeBrand(id: string, intoId: string, actor: Actor): Promise<AdminBrand> {
    if (id === intoId) throw invalidField('intoId', 'merge.same');
    const [from, into] = await Promise.all([
      this.prisma.brand.findUnique({ where: { id }, select: { name: true, description: true } }),
      this.prisma.brand.findUnique({ where: { id: intoId }, select: { name: true, description: true } }),
    ]);
    if (!from || !into) throw notFound('Бренд не найден');
    const [moved] = await this.prisma.$transaction([
      this.prisma.product.updateMany({ where: { brandId: id }, data: { brandId: intoId } }),
      ...(!into.description && from.description
        ? [this.prisma.brand.update({ where: { id: intoId }, data: { description: from.description } })]
        : []),
      this.prisma.brand.delete({ where: { id } }),
    ]);
    await this.audit.log({
      ...this.actorEntry(actor),
      entity: 'brand',
      entityId: id,
      action: 'merge',
      diff: { from: from.name, into: into.name, products: moved.count },
    });
    // The moved products take the target brand's discount (D56).
    this.revalidator.revalidate([SITE_TAGS.products, SITE_TAGS.content, SITE_TAGS.programs]);
    return this.brand(intoId);
  }

  private async brand(id: string): Promise<AdminBrand> {
    const row = await this.prisma.brand.findUnique({
      where: { id },
      select: { ...brandSelect, _count: { select: { products: true } } },
    });
    if (!row) throw notFound('Бренд не найден');
    const { _count, ...rest } = row;
    return { ...rest, count: _count.products };
  }

  /**
   * The brand whose name matches up to case, spaces and punctuation. Of duplicates saved before names were compared
   * this way, the one with the most products wins.
   */
  private async brandByKey(name: string, exceptId?: string): Promise<{ id: string } | null> {
    const key = nameKey(name);
    const rows = await this.prisma.brand.findMany({
      select: { id: true, name: true, _count: { select: { products: true } } },
    });
    const same = rows
      .filter((row) => row.id !== exceptId && nameKey(row.name) === key)
      .sort((a, b) => b._count.products - a._count.products);
    return same[0] ?? null;
  }

  // Products

  async list(query: { category?: string; q?: string }): Promise<AdminProductRow[]> {
    const q = query.q?.trim();
    const rows = await this.prisma.product.findMany({
      where: {
        ...(query.category ? { categoryId: query.category } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { brand: { name: { contains: q, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      orderBy: [{ category: { order: 'asc' } }, { order: 'asc' }, { name: 'asc' }],
      select: rowSelect,
    });
    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      brand: row.brand.name,
      category: row.category,
      volume: row.volume,
      ...productOffer(row),
      badge: row.badge,
      inStock: row.inStock,
      published: row.published,
      image: toImageRef(row.images[0]?.media, row.name),
      programCount: new Set(row.programItems.map((item) => item.programId)).size,
    }));
  }

  async detail(id: string): Promise<AdminProduct> {
    const row = await this.prisma.product.findUnique({ where: { id }, select: detailSelect });
    if (!row) throw notFound('Товар не найден');
    const auto = await autoRelatedOf(this.prisma, id);
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      shortName: row.shortName,
      brandName: row.brand.name,
      brandDescription: row.brand.description,
      categoryId: row.categoryId,
      volume: row.volume,
      priceKgs: row.priceKgs,
      discountPercent: row.discountPercent,
      brandDiscountPercent: row.brand.discountPercent,
      purpose: row.purpose,
      description: row.description,
      howToUse: row.howToUse,
      inci: row.inci,
      badge: row.badge as AdminProduct['badge'],
      inStock: row.inStock,
      published: row.published,
      bestseller: row.bestseller,
      seoulChoice: row.seoulChoice,
      isNew: row.isNew,
      images: row.images.map((image) => toAdminMedia(image.media, this.env.MEDIA_PUBLIC_URL)),
      video: row.video ? toAdminVideo(row.video) : null,
      seoTitle: row.seoTitle,
      seoDescription: row.seoDescription,
      programs: [...new Map(row.programItems.map(({ program }) => [program.id, program])).values()],
      relatedIds: row.related.map((item) => item.relatedId),
      relatedAutoIds: auto.map((product) => product.id),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async create(input: ProductData, actor: Actor): Promise<AdminProduct> {
    const slug = await resolveSlug(input.slug, input.name, (candidate) => this.slugTaken(candidate));
    await this.checkImages(input.imageIds);
    await this.checkVideo(input.videoId);
    await this.checkRelated(input.relatedIds);
    const brandId = await this.brandId(input.brandName);
    const brandText = await this.setBrandDescription(brandId, input.brandDescription);
    const last = await this.prisma.product.aggregate({
      where: { categoryId: input.categoryId },
      _max: { order: true },
    });
    const row = await this.prisma.product.create({
      data: {
        ...this.fields(input),
        slug,
        brandId,
        order: (last._max.order ?? -1) + 1,
        images: { create: input.imageIds.map((mediaId, order) => ({ mediaId, order })) },
        related: { create: input.relatedIds.map((relatedId, order) => ({ relatedId, order })) },
      },
      select: { id: true },
    });
    await this.audit.log({
      ...this.actorEntry(actor),
      entity: 'product',
      entityId: row.id,
      action: 'create',
      diff: { slug, ...(brandText ? { brandDescription: input.brandName } : {}) },
    });
    this.revalidator.revalidate([...productTags(slug), SITE_TAGS.categories]);
    this.revalidator.indexNow([`/catalog/${slug}`, '/catalog']);
    return this.detail(row.id);
  }

  async update(id: string, input: ProductData, actor: Actor): Promise<AdminProduct> {
    const current = await this.prisma.product.findUnique({
      where: { id },
      select: { slug: true, videoId: true },
    });
    if (!current) throw notFound('Товар не найден');
    const slug =
      input.slug && input.slug !== current.slug
        ? await resolveSlug(input.slug, input.name, (candidate) => this.slugTaken(candidate, id))
        : current.slug;
    await this.checkImages(input.imageIds);
    await this.checkVideo(input.videoId);
    await this.checkRelated(input.relatedIds, id);
    const brandId = await this.brandId(input.brandName);
    const brandText = await this.setBrandDescription(brandId, input.brandDescription);
    await this.prisma.$transaction([
      this.prisma.productImage.deleteMany({ where: { productId: id } }),
      this.prisma.productRelated.deleteMany({ where: { productId: id } }),
      this.prisma.product.update({
        where: { id },
        data: {
          ...this.fields(input),
          slug,
          brandId,
          images: { create: input.imageIds.map((mediaId, order) => ({ mediaId, order })) },
          related: { create: input.relatedIds.map((relatedId, order) => ({ relatedId, order })) },
        },
      }),
    ]);
    await redirectSlug(this.prisma, '/catalog', current.slug, slug);
    this.releaseVideos([current.videoId], input.videoId);
    await this.audit.log({
      ...this.actorEntry(actor),
      entity: 'product',
      entityId: id,
      action: 'update',
      ...(slug !== current.slug || brandText
        ? {
            diff: {
              ...(slug !== current.slug ? { slug: { from: current.slug, to: slug } } : {}),
              ...(brandText ? { brandDescription: input.brandName } : {}),
            },
          }
        : {}),
    });
    this.revalidator.revalidate([
      ...productTags(current.slug, slug),
      SITE_TAGS.categories,
      ...(slug !== current.slug ? [SITE_TAGS.redirects] : []),
    ]);
    this.revalidator.indexNow([`/catalog/${current.slug}`, `/catalog/${slug}`]);
    return this.detail(id);
  }

  async patch(id: string, change: { inStock?: boolean; published?: boolean }, actor: Actor) {
    const row = await this.prisma.product
      .update({ where: { id }, data: change, select: { slug: true } })
      .catch(() => null);
    if (!row) throw notFound('Товар не найден');
    await this.audit.log({
      ...this.actorEntry(actor),
      entity: 'product',
      entityId: id,
      action: 'update',
      diff: change,
    });
    this.revalidator.revalidate([...productTags(row.slug), SITE_TAGS.categories]);
    if (change.published !== undefined) this.revalidator.indexNow([`/catalog/${row.slug}`, '/catalog']);
    return this.detail(id);
  }

  /**
   * Deletes the product everywhere it is shown: its programs lose it (with its routine steps; program prices stay as
   * the owner set them) and the wholesale page stops featuring it. Ordered products keep their history (order lines
   * hold the title and price).
   */
  async remove(id: string, actor: Actor): Promise<void> {
    const row = await this.prisma.product.findUnique({
      where: { id },
      select: {
        slug: true,
        videoId: true,
        programItems: { select: { program: { select: { slug: true } } } },
      },
    });
    if (!row) throw notFound('Товар не найден');
    const programs = row.programItems.map((item) => item.program.slug);
    await this.prisma.$transaction(async (tx) => {
      await tx.programItem.deleteMany({ where: { productId: id } });
      await tx.product.delete({ where: { id } });
      await this.unfeature(tx, [id]);
    });
    this.releaseVideos([row.videoId]);
    await this.audit.log({
      ...this.actorEntry(actor),
      entity: 'product',
      entityId: id,
      action: 'delete',
      diff: { slug: row.slug, ...(programs.length ? { programs } : {}) },
    });
    this.revalidator.revalidate([
      ...productTags(row.slug),
      SITE_TAGS.categories,
      ...programs.map(SITE_TAGS.program),
    ]);
    this.revalidator.indexNow([
      `/catalog/${row.slug}`,
      '/catalog',
      ...programs.map((slug) => `/programs/${slug}`),
    ]);
  }

  /**
   * Bulk actions on the products ticked in the list: one request, one revalidation. Deleting follows `remove`
   * (programs and the wholesale featured list lose them); unknown ids are skipped.
   */
  async bulk(input: ProductBulkInput, actor: Actor): Promise<ProductBulkResult> {
    const rows = await this.prisma.product.findMany({
      where: { id: { in: [...new Set(input.ids)] } },
      select: {
        id: true,
        slug: true,
        videoId: true,
        programItems: { select: { program: { select: { slug: true } } } },
      },
    });
    if (!rows.length) return { count: 0 };
    const ids = rows.map((row) => row.id);
    const slugs = rows.map((row) => row.slug);
    const where = { id: { in: ids } };
    switch (input.action) {
      case 'delete':
        await this.prisma.$transaction(async (tx) => {
          await tx.programItem.deleteMany({ where: { productId: { in: ids } } });
          await tx.product.deleteMany({ where });
          await this.unfeature(tx, ids);
        });
        this.releaseVideos(rows.map((row) => row.videoId));
        break;
      case 'category':
        if (!input.categoryId || !(await this.prisma.category.count({ where: { id: input.categoryId } }))) {
          throw invalidField('categoryId', 'product.category.required');
        }
        await this.prisma.product.updateMany({ where, data: { categoryId: input.categoryId } });
        break;
      case 'show':
      case 'hide':
        await this.prisma.product.updateMany({ where, data: { published: input.action === 'show' } });
        break;
      case 'inStock':
      case 'outOfStock':
        await this.prisma.product.updateMany({ where, data: { inStock: input.action === 'inStock' } });
        break;
    }
    for (const row of rows) {
      await this.audit.log({
        ...this.actorEntry(actor),
        entity: 'product',
        entityId: row.id,
        action: input.action === 'delete' ? 'delete' : 'update',
        diff: {
          bulk: input.action,
          slug: row.slug,
          ...(input.categoryId ? { categoryId: input.categoryId } : {}),
        },
      });
    }
    const programs = [...new Set(rows.flatMap((row) => row.programItems.map((item) => item.program.slug)))];
    this.revalidator.revalidate([
      ...productTags(...slugs),
      SITE_TAGS.categories,
      ...(input.action === 'delete' ? programs.map(SITE_TAGS.program) : []),
    ]);
    if (input.action === 'delete' || input.action === 'show' || input.action === 'hide') {
      this.revalidator.indexNow(['/catalog', ...slugs.map((slug) => `/catalog/${slug}`)]);
    }
    return { count: rows.length };
  }

  /** Drops deleted products from the wholesale page's featured list, which would otherwise refuse to save. */
  private async unfeature(tx: Prisma.TransactionClient, productIds: string[]): Promise<void> {
    const block = await tx.contentBlock.findUnique({ where: { key: 'wholesale' }, select: { data: true } });
    const data = block?.data;
    if (!data || typeof data !== 'object' || Array.isArray(data)) return;
    const featured = data.featuredProductIds;
    if (
      !Array.isArray(featured) ||
      !featured.some((item) => typeof item === 'string' && productIds.includes(item))
    )
      return;
    await tx.contentBlock.update({
      where: { key: 'wholesale' },
      data: {
        data: {
          ...data,
          featuredProductIds: featured.filter(
            (item) => !(typeof item === 'string' && productIds.includes(item)),
          ),
        },
      },
    });
  }

  private fields(input: ProductData) {
    return {
      name: input.name,
      shortName: input.shortName,
      categoryId: input.categoryId,
      volume: input.volume,
      priceKgs: input.priceKgs,
      discountPercent: input.discountPercent,
      purpose: input.purpose,
      description: input.description,
      howToUse: input.howToUse,
      inci: input.inci,
      badge: input.badge,
      inStock: input.inStock,
      published: input.published,
      bestseller: input.bestseller,
      seoulChoice: input.seoulChoice,
      isNew: input.isNew,
      seoTitle: input.seoTitle,
      seoDescription: input.seoDescription,
      videoId: input.videoId,
    };
  }

  private async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    const row = await this.prisma.product.findUnique({ where: { slug }, select: { id: true } });
    return Boolean(row && row.id !== exceptId);
  }

  private async brandId(name: string): Promise<string> {
    const existing = await this.brandByKey(name);
    if (existing) return existing.id;
    const slug = await resolveSlug('', name, async (candidate) =>
      Boolean(await this.prisma.brand.findUnique({ where: { slug: candidate }, select: { id: true } })),
    );
    const created = await this.prisma.brand.create({
      data: { name, slug: slug || slugify(name) },
      select: { id: true },
    });
    return created.id;
  }

  /**
   * «О бренде» lives on the brand: a product save that sends it rewrites it for every product of the brand (the
   * `products` tag the save revalidates covers their pages). Returns whether the text changed.
   */
  private async setBrandDescription(brandId: string, description: string | null): Promise<boolean> {
    if (description === null) return false;
    const changed = await this.prisma.brand.updateMany({
      where: { id: brandId, description: { not: description } },
      data: { description },
    });
    return changed.count > 0;
  }

  private async checkVideo(id: string | null): Promise<void> {
    if (id && !(await this.prisma.video.count({ where: { id } })))
      throw invalidField('videoId', 'video.not_found');
  }

  /** «С этим средством ещё берут»: existing products, each once, never the product itself. */
  private async checkRelated(ids: string[], selfId?: string): Promise<void> {
    if (new Set(ids).size !== ids.length) throw invalidField('relatedIds', 'product.related.duplicate');
    if (selfId && ids.includes(selfId)) throw invalidField('relatedIds', 'product.related.self');
    if (!ids.length) return;
    const count = await this.prisma.product.count({ where: { id: { in: ids } } });
    if (count !== ids.length) throw invalidField('relatedIds', 'product.not_found');
  }

  private async checkImages(ids: string[]): Promise<void> {
    if (new Set(ids).size !== ids.length) throw invalidField('imageIds', 'media.duplicate');
    if (!ids.length) return;
    const count = await this.prisma.media.count({ where: { id: { in: ids }, kind: 'image' } });
    if (count !== ids.length) throw invalidField('imageIds', 'media.not_found');
  }

  private actorEntry(actor: Actor) {
    return { userId: actor.userId, ip: actor.ip };
  }
}
