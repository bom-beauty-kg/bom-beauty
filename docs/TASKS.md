# Tasks

Every milestone ends with the same gate:

> lint · typecheck · tests green → `pnpm dev` starts everything → checked in the browser → conventional commit →
> 5-line status. No milestone starts before the previous one passes its gate.

## M0 Plan and scaffold

Phase 0

- [x] Docs: ARCHITECTURE, DATA-MODEL, API, TASKS, HANDOFF; root CLAUDE.md
- [x] Open questions answered (Node 24, Next 16, design wins, quiz only, Bunny Stream, design seed, WhatsApp +996706304803)
- [x] Design imported: `Bom Beauty Prototype.dc.html`, `BomAdmin.dc.html`, `support.js`, `image-slot.js`, logos, 5 photos
- [x] Design assets: skipped by decision; the owner uploads all media through the admin after deploy

Scaffold

- [x] `.tool-versions` / `.nvmrc` (Node 24), `packageManager` (pnpm 10), `pnpm-workspace.yaml`, `turbo.json`, root scripts
- [x] `.gitignore`, `.editorconfig`, `prettier.config.mjs`, `.prettierignore`, `.gitattributes`
- [x] `packages/config`: tsconfig bases, ESLint flat presets, Prettier config, `styles/site.css` + `styles/admin.css` (Tailwind v4 `@theme`), self-hosted fonts
- [x] `packages/shared`: tsup build, enums, labels, money, currency, theme engine, quiz ranking, WhatsApp messages, phone, plural, slug, Vitest tests
- [x] `backend`: Nest 11, zod env, pino, `/health`, `--worker` entry, `cli.ts` stub, Vitest with SWC
- [x] `frontend`: Next 16 App Router, Tailwind v4 tokens, fonts, `lang="ru"`, theme vars on `<html>`, `/health`, placeholder home in the design's header/hero
- [x] `admin`: Vite 8 + React 19 + React Router 7 + TanStack Query + Tailwind v4 + shadcn/ui setup, placeholder shell with the design's sidebar
- [x] `infra/docker-compose.yml`: postgres 16, redis 7, SeaweedFS S3 + init (buckets, CORS, public read; MinIO images are no longer published), Mailpit
- [x] `infra/.env.example` + zod env validation in each app
- [x] `pnpm dev` = compose up (wait healthy) + shared watch + api (worker runs in-process in dev) + site + admin
- [x] Gate + `chore: scaffold monorepo` → **stop for review**

## M1 Backend core

- [x] Prisma schema per DATA-MODEL, first migration (order number sequence from 1001, CHECKs), indexes
- [x] Idempotent seed from the design data (products, categories, brands, programs, steps, settings, content, demo orders/leads in dev)
- [x] Shared zod schemas: order and lead create, catalog responses, settings and content per key
- [x] Auth: argon2id, DB sessions (hashed ids), cookie, HMAC CSRF token, Origin check, roles guard, login throttling + lockout
- [x] `cli create-admin`, `cli reset-password`
- [x] Public catalog: categories, products, programs (with steps, sums), brands, sitemap, redirects resolve
- [x] `GET /content/:key`, `GET /reviews` (demo logic), `GET /settings/public`
- [x] `POST /orders` (server prices, phone normalisation, clientRef idempotency, honeypot), `POST /leads/quiz` + `POST /leads/wholesale` (quiz recommendation recomputed)
- [x] Throttler with real-IP extraction
- [x] OpenAPI + `pnpm gen:api` + typed fetch client
- [x] Tests: schemas, money/currency, theme vars, quiz ranking parity with the design, phone, order and lead creation, idempotency, auth guards, CSRF
- [x] Gate + `feat(backend): core api, auth, catalog, orders`

## M2 Client site

- [x] Layout: header (logo, currency picker, WhatsApp, tabs), footer, theme vars from settings, sticky bars
- [x] Base components from the design (chips, cards, buttons, sheets, dialogs, stepper, badges); `BbImage`, `Price`
- [x] `content/copy.ts` with every static string and validation text
- [x] Pages: `/`, `/programs`, `/programs/[slug]`, `/catalog`, `/catalog/[slug]`, `/wholesale`, `/delivery`, `/privacy`, `/offer`, not-found, error
- [x] Order sheet (form, validation, keepalive POST + outbox, WhatsApp open, done state, "Открыть ещё раз")
- [x] Quiz overlay (4 steps, ranking, results, WhatsApp hand-off with lead, "К результатам теста" pill)
- [x] Wholesale price sheet (buyer kind, country, ETA, lead + WhatsApp), catalog PDF download, call
- [x] Reviews carousel + lightbox; video player with custom controls and end card (Bunny URLs or placeholder until M5)
- [x] Currency switching from settings rates; UTM + referrer capture
- [x] Desktop layouts (≥ 1024 px) per the desktop references
- [x] SEO: metadata, canonical, sitemap, robots, OG images, JSON-LD
- [x] `/api/revalidate`, redirect lookup on not-found; Umami + optional Meta Pixel
- [x] Empty and error states; no skeleton screens (pages render in < 50 ms and a root `loading.tsx` delayed LCP, see
      `docs/lighthouse/2026-10-17-m2.md`)
- [x] Lighthouse mobile (home, programs, program, catalog, product): Perf ≥ 90, SEO 100, A11y ≥ 95, report in `docs/lighthouse/`
- [x] Playwright flows in `frontend/e2e` (order, program order, quiz, wholesale, currency, 404) on phone and desktop
- [x] Gate + `feat(frontend): client site`

## M3 Admin: orders and overview

- [x] Login, `/auth/me` bootstrap, CSRF header, 401 handling, role-aware nav, sidebar/topbar layout from the design
- [x] Обзор: period tabs, 4 cards, recent orders, orders by program
- [x] Заказы: tabs with counts, search, status select, WhatsApp button, detail drawer with note, CSV export, delete (owner)
- [x] Nav counter polling (15 s) and refetch on focus
- [x] Заявки (quiz, wholesale) list
- [x] Клиенты aggregation
- [x] Tests: status changes, export format, customers aggregation, role restrictions (`backend/test/admin.test.ts`)
- [x] Playwright flows in `admin/e2e` (login error, status change, note and history, leads, customers, logout)
- [x] Gate + `feat(admin): orders, overview, customers`

## M4 Admin: catalog, content, appearance

- [x] Товары: categories (add, delete empty), table with stock toggle, editor (all fields, brand autocomplete, 3 photos, badge, publish, SEO, slug)
- [x] Программы: list (video/protocol/publish status), editor (basics, fit list, ordered items with catalog picker, steps, price with savings, quiz matching, publish/stock, protocol PDF, video slot)
- [x] Оптовикам editor (all `wholesale` content, featured products, delivery table, catalog PDF, video slot)
- [x] Отзывы: multi-upload, drag and drop, order, hide/show, delete, demo banner
- [x] Тексты: home, delivery + FAQ, privacy, offer
- [x] Оформление: presets, header and accent swatches + custom colour, contrast warnings, currencies, live preview
- [x] Настройки: shop, notifications (+ test), SEO/analytics, users, audit log, revoke sessions
- [x] Revalidation of the site on every save (verified end to end); redirects on slug change
- [x] Media slots show current files and processing state; uploading photos, PDFs, videos and review screenshots is wired
      in M5 with the media pipeline, as is the notifications test button
- [x] Tests: `backend/test/admin-catalog.test.ts` (categories, products, programs, reviews, content, settings, users,
      revalidation calls), `admin/e2e` product flow
- [x] Gate + `feat(admin): catalog, content, appearance, settings`

## M5 Media, video and jobs

- [x] Spike: presigned POST + CORS (passed on SeaweedFS; a real Hetzner bucket is re-checked in M7, no account yet)
- [x] BullMQ queues, worker, schedules (Asia/Bishkek), failure logging
- [x] `media.process` (variants, blur, metadata strip, HEIC fallback, PDF publish)
- [x] Bunny Stream: create + TUS signature, admin upload with progress (`tus-js-client`), webhook + `video.sync`, player wiring
- [x] `notify.telegram`, `notify.email`, `uploads.cleanup`, `sessions.cleanup`, `web.revalidate`, `indexnow.submit`
- [x] Admin uploads: product photos, program video and protocol, home and wholesale media, review screenshots, share image, notification test
- [x] Tests: variant generation, EXIF removal (fixture with GPS), Bunny signature, notification formatting
- [x] Gate + `feat(backend): media, video, jobs`

## M6 Hardening

- [x] Anti-spam review (honeypot, limits, optional Turnstile with timeout); site server reads exempt via internal secret, admin limited per session
- [x] Security headers and CSP (Next for the site, build-time meta for the admin, API headers; Caddy part in M7), cookie flags in prod mode, CORS review
- [x] Error pages and empty states audit (admin route error boundary inside the shell)
- [x] Accessibility pass (axe WCAG 2.2 AA in both e2e suites, 44 px targets via `tap`, contrast fixes, keyboard paths for sheet and quiz, label-in-name)
- [x] Playwright e2e: home, catalog filter (with and without JS), product order sheet (WhatsApp mocked), quiz, admin login + status change
- [x] Performance pass: first-load JS 305 → 166 KB gz, admin route chunks, video lazy, API p95 (`docs/lighthouse/2026-10-17-m6.md`)
- [x] Gate + `fix: hardening pass`

## M7 Deploy

- [x] Dockerfiles (multi-stage, non-root): web standalone, api/worker, admin static (BuildKit checks pass; full local image builds pending disk space, CI builds them)
- [x] `docker-compose.prod.yml`, `Caddyfile` (hosts, Cloudflare trusted proxies, origin cert, headers, `/s/*` Umami, media proxy); `caddy validate` passes
- [x] `ci.yml` (lint, typecheck, test with services, build, OpenAPI drift) and `deploy.yml` (GHCR, SSH, migrate, up, health)
- [x] Backups: nightly `pg_dump`, weekly bucket sync, 30-day retention, `infra/scripts/restore.md` tested once (dev stack)
- [x] Umami, optional Uptime Kuma
- [x] `docs/DEPLOY.md`, final `docs/HANDOFF.md`, first production deploy checklist (incl. Hetzner presigned POST + CORS check, Bunny MP4 fallback and webhook URL, Telegram bot)
- [x] First production deploy (2026-10-18, https://bom-beauty.com): Hetzner CX23 fsn1, Cloudflare, buckets, Umami, backups and restore drill; presigned POST + CORS accepted by Hetzner. Still open: Bunny Stream, Telegram bot, SMTP (HANDOFF §4)
- [x] Gate + `chore(infra): production deploy`

## M8 Client revisions (October 2026)

Spec: `design/updates-2026-10/README.md`; design files in `design/` replaced with the revised prototypes.

- [x] Global: «Новинка» label wins over other badges; Состав on products; «протокол» → «схема ухода» everywhere
- [x] Home: 봄 pill, trust rows with the KR flag, two-line quiz CTA; programs grid with 5:4 covers and the quiz banner;
      «Каталог» card with chips; comparison points with title + text on aligned rows; rails Бестселлеры / Новинки /
      Выбор клиник Сеула; entry tiles and hero badge removed
- [x] Quiz: goal, skin, experience, age; ranking with related goals, combo → oily, sensitive bonus (parity test with the
      prototype); «Отлично!» result with alternatives; WhatsApp text lists the offered programs
- [x] Programs: 8 programs in the admin order (3 new, 2 renamed); program page without the AM/PM section; «Схема ухода»
      card: uploaded PDF or one generated on the fly (pdf-lib, Onest), WhatsApp fallback on failure
- [x] Catalog: «По проблеме» and «По типу средства» chips (`?problem=`, `?category=`), program banner, empty state, cart
      bar replacing the quiz bar
- [x] Product: «С этим средством ещё берут» rail, order bar with the cart's other items, Состав section
- [x] Cart and order: `localStorage` cart (products only, 1–20), order sheet in cart and direct modes, `order_lines`
      table, `items[]` API with the old one-item body still accepted, multi-line WhatsApp, Telegram and admin views
- [x] Header: home cart pill stacked with «К результатам теста»; no header cart icon
- [x] Admin: product rail switches and Состав; program cover photo; quiz goals and skins; texts editor for the catalog
      photo and comparison points; orders show lines (list, drawer, CSV, dashboard, customers)
- [x] Migration with guarded demo updates (only rows still equal to the seed); seed for the 3 new programs
- [x] Tests: quiz parity, order lines and legacy body, related products, CSV; e2e for cart order, extras, direct program
      order, problem filter, scheme PDF, new quiz
- [x] Gate + `feat: client revisions (cart, quiz, home rails, care scheme PDF)`

## M9 Online payment (Finik)

Spec: `docs/finik/SPEC.md` (§0 final decisions win); implementation prompt `docs/finik/PROMPT.md`.

- [x] Shared: payment enums and labels, `paymentMethod` on orders, pay page / attempt / Finik status schemas, the
      `payments` setting with the owner's WhatsApp templates, error codes `payment_unavailable` and `payment_failed`
- [x] Data: payment fields on `orders` (method, status, paid at, pay token, adjustment), `payments`, `payment_events`;
      additive migration with CHECKs; existing orders read as WhatsApp / «Не оплачен»
- [x] Finik: own RSA-SHA256 signer (Finik's two published samples as test vectors), client (`/v1/payment`, 302 or 201,
      10 s timeout, nothing secret logged), webhook verification on the raw body, `FINIK_ENV=mock` with a fake page
- [x] API: online `POST /orders`, `GET`/`POST /pay/:token`, `POST /webhooks/finik` (dedupe, row locks, amount check
      against the link and the order's current amount), `payments.expire` every 5 minutes, admin payment status and
      adjustment (row-locked), Finik status and the 1 сом check, CSV columns
- [x] Telegram: one message per situation with the customer's WhatsApp text quoted and a `wa.me` button; review alerts
- [x] Site: «Онлайн» / «WhatsApp» in the order sheet, phone hint, «Оплатить 5 900 сом», 409 → WhatsApp fallback,
      network retry with the same `clientRef`, back-from-Finik screen, unpaid-order banner; `/pay/[token]` page
      (states, polling, «Написать Нурайым»); cart emptied once paid; online wording (D36); pay token kept out of
      analytics; robots
- [x] Admin: payment chip in the list, «Оплата» in the drawer (status with confirmations, link to send, adjustment,
      attempts, history), «Настройки → Оплата» (connection, 1 сом check, switch, default method, link lifetime, Visa,
      unpaid messages, templates)
- [x] Tests: signer vectors, client, env, webhook outcomes, pay page, expiry, admin, mock end to end (backend
      integration); message builders; shared texts; e2e for program, cart and link payments with axe, admin payments
- [x] Docs: ARCHITECTURE (§1, §2, §6, §7.9, §8, §14, D28–D37, risks), DATA-MODEL, API, HANDOFF, DEPLOY, `.env.example`
- [x] Gate + `feat: online payment with Finik (M9)`
- [x] Go-live (2026-10-23): `FINIK_*` on the server, 1 сом check and the first real orders paid through Finik's webhook,
      Telegram bot `@bom_beauty_orders_bot` posting to the shop's group, «Принимать онлайн-оплату на сайте» on.
      Follow-ups (owner): Visa acceptance from Finik, payment wording in the texts (HANDOFF §3), delivery days abroad

## M10 Owner feedback (2026-10-26)

Requests from Нурайым while filling the admin, plus the developer's follow-ups.

- [x] Site catalog: search (`?q=`, every word, Russian endings, works without JS) and «По бренду» (`?brand=`); one
      sticky row with the search and «Фильтры», chip groups in a sheet, chosen filters as pills (D38)
- [x] Admin «Товары»: brand chips and search over the list; delete button with a confirmation in every row
- [x] Product delete: in the editor at the end of the form; also allowed for products in programs, which lose it with
      its steps; the wholesale featured list drops it too (D39)
- [x] Up to 10 photos per product: multi-upload, order arrows, «Сделать главным» (D40)
- [x] «Оптовикам»: second PDF «Готовые протоколы от производителя» (admin slot, site button once uploaded)
- [x] «О бренде» (2026-10-27): one text per brand, edited in the product form above «Описание», shown on every product
      page of the brand (migration `brand_description`, additive) (D41)
- [x] Product video (2026-10-27): «Видео» slot in the product editor (Bunny), play badge on catalog cards, player end
      card «Заказать» (migration `product_video`, additive) (D42); the product gallery has a thumbnail row with the video
      as its last tile (the owner chose mockup «D» of four); the video is the gallery's last slide, swiped to and played in
      place
- [x] Unique categories and brands (2026-10-27): names compared without case, spaces and punctuation; «⋯» on every
      chip to rename, merge into another or delete; a hint lists likely duplicates (D43)
- [x] Admin usability pass (2026-10-27): product checkboxes with a bulk bar (stock, visibility, category, delete),
      quick filters «Без фото» / «Скрытые» / «Нет в наличии», «Сделать копию», rows open the product, phone cards for
      products and orders, lead delete, programs table fits 1280 px (D44)
- [x] Tests: search helper, photo limit, wholesale content defaults, delete with programs and featured list, protocols
      PDF refs; e2e for the filter sheet, brand and search (with and without JS), admin list delete
- [x] Gate + `feat: catalog search and brand filter, product delete, 10 photos, wholesale protocols`

## M11 Program variants and the picker search (2026-11-10)

Design update (`design_handoff_bom_beauty_updates/PROMPT_variants.md` in the Claude Design project, prototype `tiersOf`,
`tierPick`, `recTier`) and an owner request for the admin.

- [x] Admin: search in «Выберите средство из каталога» (name, brand, category; text and focus stay after «Добавить»);
      prices under the name on phones (D46)
- [x] Data: `ProgramVariant` enum, `program_items.variant` (in the key), `programs.mini_price_kgs` / `max_price_kgs`,
      `order_lines.variant`; additive migration with CHECKs, existing rows read as «Стандарт» (D45)
- [x] Shared: variant labels and notes, `recommendVariant` (parity with `recTier`), `pickVariant`, variant-aware order
      labels, order and quiz WhatsApp texts; `variant` on order lines, catalog responses and admin program DTOs
- [x] API: catalog programs list their variants, product pages list a program once, orders price the chosen variant
      (404 when it is no longer offered), admin saves and validates «Мини» / «Максимум»
- [x] Site: Мини / Стандарт / Максимум switch on the program page (list, counts, price card, sticky bar, video end card,
      order, generated scheme follow it); «от …» and count ranges on cards; quiz results and the program page open on
      the suggested variant; problem filter over every variant
- [x] Admin: «Варианты» panel (switches «Добавить «Мини»» / «Добавить «Максимум»», own products with the picker, price,
      «Взять средства «Стандарт»»); variants in the programs list; order lines name the variant
- [x] Seed: the prototype's sample variants in dev only
- [x] Tests: shared (recTier parity, labels, merge per variant, input validation), backend (admin → catalog → orders),
      e2e (switch with keyboard, no switch without variants, variant scheme PDF, quiz pre-selection, admin picker and
      variants)
- [x] Gate + `feat: program variants (Мини, Стандарт, Максимум) and search in the program product picker`

## M12 Quiz goals and skin types as the owner's lists (2026-11-10)

Owner request: add, edit and delete the «Задача» and «Тип кожи» options of «Подбор в тесте»; the full version was chosen
with the design's rules as settings (D47).

- [x] Data: `quiz_goals` and `skin_types` tables filled with the design's lists and rules by the migration; the
      `QuizGoal` / `SkinType` enums dropped, programs keep their keys (goal: FK, set null on delete)
- [x] Shared: `QuizConfig` schemas, `DEFAULT_QUIZ`, `quizQuestions(config)`; ranking, `recommendVariant`, lead labels
      and the quiz WhatsApp text take the config; parity with the prototype kept with the defaults
- [x] API: `GET /catalog/quiz`; `GET`/`PUT /admin/quiz` (whole lists by key, rules checked, programs cleaned on
      delete, audit, revalidation); program saves check keys; leads rank with the lists; Telegram lead labels
- [x] Admin: «Программы → Подбор в тесте» (name, answer, order, delete with a warning when programs use it, related
      goals, skin bonus, «Также подходят программы для», «Не предлагать «Максимум»»); the program editor's select and
      chips come from the lists and link there; leads label answers with them
- [x] Site: quiz questions and ranking from the lists (design lists if the API is down)
- [x] Tests: shared (defaults parity, edited lists, input rules), backend (admin edit, cleanup, validation, leads),
      e2e (admin adds and deletes a skin type)
- [x] Gate + `feat: quiz goals and skin types editable in the admin`

## M13 Owner feedback (2026-11-14)

Requests from Нурайым after adding the first variants, plus the admin checks she asked for.

- [x] Program description shown on the program page as «О программе»; the admin hint says where it appears
- [x] «Программы» headings as owner texts (Тексты → Главная → Программы), page title «Готовые _профессиональные
      программы ухода_» (D50)
- [x] Variant names: Базовый уход, Оптимальный уход, Интенсивный курс (labels only, keys unchanged) (D48)
- [x] Cards on the home grid and the programs list: every variant with its own price and the crossed-out separate price, «Оптимальный уход»
      raised as the main price, rows open the page on that variant (`?variant=`); one-set programs show the crossed-out price too (D48)
- [x] Programs search: sticky like the catalog's, by program and by the products in it, works without JS (D52)
- [x] «С этим средством ещё берут» in the product editor: up to 6 products in order, the site's pick shown while empty
      and taken over in one click (migration `product_related`, additive) (D49)
- [x] Orders: checkboxes, «Выбрать все», bulk status and owner-only delete (D51)
- [x] Tests: shared (names, offers, `?variant=`), backend (card sums, related picks, bulk orders), e2e (card rows,
      admin related products and bulk orders)
- [x] Gate + `feat: owner feedback (variant cards, related products, bulk orders, program headings)`
- [x] Search beyond the exact letters on the site and in the admin: typos, the other alphabet and keyboard layout,
      everyday and ingredient words, ranked results, products found by their programs' problems, «Похожие» when a
      longer query has no full match (D53)
- [x] Search loader on the catalog and the programs list: a spinner in place of the magnifier and faded results from
      the first key until the new results are shown

## M14 Handover to the client (2026-12-01)

Request: the client gets full access to everything, pays every service with the client's own card and can continue with any
developer. Runbook: `HANDOVER.md`; client guide: `OWNER-GUIDE.md`; developer guide: `../CONTRIBUTING.md`.

- [x] Guides: transfer runbook with card, access, secrets and acceptance checklists; client guide in Russian; developer
      guide
- [x] Deploy without a personal token: the server pulls images with the job's own token; image names are lowercased; a
      clear message when `GHCR_OWNER` does not match the repository's owner
- [x] Deploy green with the new workflow (2026-12-01)
- [x] Repository moved to the organisation `bom-beauty-kg`; secrets, variables and the environment came along
- [x] `GHCR_OWNER` changed on the server, Deploy green from the organisation (2026-12-02)
- [x] GitHub: client invited as organisation owner; Dependabot, secret scanning with push protection, `main` rule
- [x] Organisation packages public (2026-12-02; the organisation now allows public packages)
- [x] The unused `GHCR_READ_TOKEN` secret and the token behind it removed (2026-12-02)
- [x] Cloudflare: account «Bom Beauty» with the domain and an identical zone (2026-12-02, way C); client invited as
      Super Administrator. The move caused about 3 minutes of downtime (13:12 to 13:15 Bishkek): the registry switched to
      the new nameservers before the new zone was active
- [x] New Origin CA certificate from the «Bom Beauty» account on the server (2026-12-02; key and CSR made on the server,
      valid until 2041-11-28); the old pair kept as `origin*.pem.old`
- [ ] Telegram, Bunny, Hetzner moved (`HANDOVER.md` §4)
- [ ] Acceptance checklist signed (§7), secrets rotated (§6), developer access removed (§8)

## M15 Video upload clarity (2026-12-02)

After the move to the owner's Bunny account a test upload looked stuck: free encoding takes 10–20 minutes, and the first
upload was never saved to its program.

- [x] Admin video slot: «Нажмите «Сохранить»…» while the editor has unsaved changes, then «Bunny готовит видео, обычно
      10–20 минут. Страницу можно закрыть…» (program, product, home texts, wholesale)
- [x] Programs list: «Ошибка видео» for a failed video instead of «Обрабатываем…» forever
- [x] A removed or replaced video is deleted in Bunny too (`video.release`); never-saved uploads after a day
      (`videos.cleanup`)
- [ ] Audit log for video uploads and deletions (`POST`/`DELETE /admin/videos` write none today)

## M16 Photos and backups on Cloudflare R2 (2026-12-04)

Hetzner Object Storage costs €6.49 a month from its April 2026 price rise; the site's files are well under R2's free
10 GB, and R2 sits in the client's Cloudflare account beside the domain. The server stays on Hetzner (CX23).

- [x] Uploads are a presigned PUT (R2 has no form uploads) with type and exact size signed; `complete` checks the stored
      object again and deletes anything else; SDK checksums only when required (R2 and presigned URLs)
- [x] Backups: rclone dialect per remote (`S3_PROVIDER`, `BACKUP_S3_PROVIDER`); weekly mirrors keep file headers (`-M`)
- [x] `media.` served by the R2 custom domain; the Caddy media proxy and `MEDIA_UPSTREAM` removed
- [x] R2 buckets, CORS and tokens in the client's account; copy every file and compare (`rclone check`: 8203 public,
      1166 private, 8946 backup files, 0 differences)
- [x] Switch `.env`, `UPLOAD_ORIGIN` and `media.` (2026-12-04); last copy; check photos, an upload, `backup-db`,
      `backup-buckets`. The first deploy came up on the old settings (`.env` was edited after it); `up -d` fixed it
- [x] Delete the Hetzner buckets (2026-12-04, the same day at the owner's request, after a last `rclone check`);
      Hetzner keeps the server only

## M17 Copy links for Instagram (2026-12-17)

The owner shares products, programs and the wholesale page on Instagram; copying an address by hand and adding the
UTM tag is fiddly on a phone.

- [x] Shared `shareLink(siteUrl, path)`: the page address with `utm_source=instagram`, keeping the page's own query (test)
- [x] Admin copy-link buttons: product and program rows and editors, «Оптовикам», «Ссылка на каталог», «Ссылка на
      программы», «Ссылка на сайт» in the sidebar and the phone top bar; toast on copy, a warning for hidden pages (D55)
- [x] `OWNER-GUIDE.md`: where the buttons are

## M18 Discounts and the catalog for cosmetologists (2026-12-25)

Owner requests: a discount on a single product and on a whole brand, shown with a label, the old price and the new one;
and a separate catalog of preparations for the cabinet, with descriptions, inside «Оптовикам».

- [x] Shared `priceOffer` (product percent over brand percent, 0 = full price, rounded down to 10 сом) with tests;
      migration `discounts` (additive: `products.discount_percent`, `brands.discount_percent`, range checks)
- [x] API: product cards carry `priceKgs` (to pay), `oldPriceKgs`, `discountPercent`; orders and programs'
      «По отдельности» use the discounted prices; `PUT /admin/brands/:id` takes `discountPercent` (D56)
- [x] Site: «−15%» label on the photo, new price with the old one crossed out on cards, rails and the product page
- [x] Admin: «Скидка» with a live «Цена на сайте» in the product editor, «Скидка на бренд» in the brand settings, the
      percent on brand chips and product rows, quick filter «Со скидкой»
- [x] «Каталог для косметологов» (D57): `proCatalog` in the wholesale content block, the section on `/wholesale` with
      section chips, folding descriptions and «Узнать цену» (price request with the preparation's name,
      `answers.product` on the lead), the admin tab with grouped cards, order arrows and «Ссылка на каталог»
- [x] Tests: shared (discounts, sections, WhatsApp text, stored content), backend (prices on the site, in the admin and
      in orders; brand discount; catalog content and photos; lead with a preparation)
- [x] `OWNER-GUIDE.md`, `HANDOFF.md`: how to set a discount and fill the catalog
- [x] «Выбрать из товаров» (2026-12-26, owner request): a card of the catalog for cosmetologists copied from a shop
      product, then edited on its own; shared `proCatalogItemFromProduct` with tests
- [ ] Owner: add the real preparations (names, descriptions, photos) in «Оптовикам → Каталог для косметологов»
