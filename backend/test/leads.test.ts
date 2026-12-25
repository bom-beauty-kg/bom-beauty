import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, request, type TestContext } from './app';

const meta = () => ({ clientRef: randomUUID(), message: 'm', pageUrl: 'http://localhost:3100/' });

describe('POST /v1/leads/*', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());

  it('stores the quiz answers with the server ranking', async () => {
    const res = await request<{ id: string }>(ctx.url('/v1/leads/quiz'), {
      method: 'POST',
      json: { ...meta(), answers: { goal: 'pigment', skin: 'sens', exp: 'pro', age: '35' } },
    });
    expect(res.status).toBe(201);
    const row = await ctx.prisma.lead.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(row).toMatchObject({
      kind: 'quiz',
      choose: true,
      recommended: ['pigmentation', 'sensitive-skin', 'recovery'],
    });
  });

  it('ranks only published programs', async () => {
    await ctx.prisma.program.update({ where: { slug: 'pigmentation' }, data: { published: false } });
    const res = await request<{ id: string }>(ctx.url('/v1/leads/quiz'), {
      method: 'POST',
      json: { ...meta(), answers: { goal: 'pigment', skin: 'sens', exp: 'some', age: '25' } },
    });
    const row = await ctx.prisma.lead.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(row.recommended).toEqual(['sensitive-skin', 'recovery']);
    await ctx.prisma.program.update({ where: { slug: 'pigmentation' }, data: { published: true } });
  });

  it('stores a wholesale request and is idempotent', async () => {
    const body = { ...meta(), answers: { buyer: 'salon', country: 'kz' } };
    const first = await request<{ id: string }>(ctx.url('/v1/leads/wholesale'), {
      method: 'POST',
      json: body,
    });
    const second = await request<{ id: string }>(ctx.url('/v1/leads/wholesale'), {
      method: 'POST',
      json: body,
    });
    expect(first.status).toBe(201);
    expect(second.body).toEqual(first.body);
    expect(await ctx.prisma.lead.count({ where: { kind: 'wholesale' } })).toBe(1);
  });

  it('stores which preparation of «Каталог для косметологов» a wholesale request asks about (D57)', async () => {
    const res = await request<{ id: string }>(ctx.url('/v1/leads/wholesale'), {
      method: 'POST',
      json: { ...meta(), answers: { buyer: 'cosmo', product: '  Биоревитализант 2 мл ' } },
    });
    expect(res.status).toBe(201);
    const row = await ctx.prisma.lead.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(row.answers).toEqual({ buyer: 'cosmo', product: 'Биоревитализант 2 мл' });
  });

  it('validates answers', async () => {
    for (const answers of [
      { goal: 'Не ключ', skin: 'oily', exp: 'pro', age: '25' },
      { goal: 'acne', skin: 'oily', exp: 'always', age: '25' },
    ]) {
      const res = await request(ctx.url('/v1/leads/quiz'), { method: 'POST', json: { ...meta(), answers } });
      expect(res.status).toBe(400);
    }
    // A goal the owner deleted after the page was cached still reaches her (D47): the lead is kept.
    const stale = await request(ctx.url('/v1/leads/quiz'), {
      method: 'POST',
      json: { ...meta(), answers: { goal: 'barrier', skin: 'oily', exp: 'pro', age: '25' } },
    });
    expect(stale.status).toBe(201);
  });
});
