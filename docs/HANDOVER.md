# Handover to the client

Runbook for the developer: how every account, payment and key of Bom Beauty moves to the client, in which order, and how
to check each step. The client's own guide (Russian) is `OWNER-GUIDE.md`; how to keep developing is `../CONTRIBUTING.md`;
server operations are `DEPLOY.md`.

The repository is public: never write emails, account ids, server addresses, tokens or card data in this file. Keep the
filled-in copy of §2 and §7 in the password manager.

## 1. Rules

1. **The client owns every account.** It is registered to the client's email and phone and paid with the client's card.
   The developer is an invited member who can be removed with one click.
2. **The client types the card, alone.** Only on the provider's own billing page. Card numbers, CVV and SMS codes are
   never sent to the developer, in a chat, a screenshot or a call. The client's card never goes into an account that
   the developer owns or that also pays for other projects.
3. **No shared logins.** One person, one account, two-factor on. Recovery codes stay with their owner.
4. **Secrets travel through a password manager** (Bitwarden or 1Password, the vault belongs to the client), never
   through WhatsApp, Telegram or email.
5. **One service at a time**, with a check after each. The developer's access is removed last, after §7 is signed.
6. **What the developer has seen is rotated** when the developer leaves (§6).

## 1a. Support mode (decided 2026-12-01)

The developer stays on support and does every step that a provider does not reserve for the owner. The client only:

1. sends one email and a Telegram username (never a card number);
2. accepts the invitations, sets own passwords and two-factor;
3. types the card on the provider's billing page (Cloudflare, Hetzner, Bunny);
4. opens the Hetzner account, because the account holder and the identity check are personal;
5. confirms the ownership of the Telegram bot and group.

So §8 does not run now; it is for the day the support ends. Keys are rotated then, not during the move, except where a step
makes new ones anyway.

## 2. What to collect first

| From the client                                                                                  | For              |
| ------------------------------------------------------------------------------------------------ | ---------------- |
| One email used for all accounts, ideally not a personal one, with two-factor on                  | every account    |
| GitHub username and the name of the organisation the client created                              | §4.1             |
| A Visa or Mastercard open for online payments abroad (not Elcart, not a prepaid or virtual card) | §4.2, §4.3, §4.4 |
| A passport ready: a new Hetzner account may ask for identity verification, so start it first     | §4.3             |
| Telegram account that has written to the order bot                                               | §4.5             |
| Whether the developer stays for support, and with which access                                   | §5               |

| From the developer                                                                                  | Decides          |
| --------------------------------------------------------------------------------------------------- | ---------------- |
| Cloudflare account holds another domain (checked 2026-12-01): way B                                 | §4.2, way A or B |
| Does the Bunny account hold videos that are not on the site? (no public page had one on 2026-12-01) | §4.4             |
| Which uptime monitor and error tracker are used, and in whose account                               | §4.8             |
| Two-step verification in Telegram on for at least 7 days                                            | §4.5             |

## 3. Inventory

Who pays after the handover is always the client.

| Service                               | Cost (check the bill)                   | Today                                         | Target                                     |
| ------------------------------------- | --------------------------------------- | --------------------------------------------- | ------------------------------------------ |
| Domain `bom-beauty.com` (Cloudflare)  | about 11 $ a year, renews 18 October    | developer's account, registrant is the client | client's Cloudflare account, auto-renew on |
| Cloudflare DNS and protection         | free plan                               | developer's account                           | client is Super Administrator              |
| Hetzner server (CX23)                 | about 6-7 $ a month                     | developer's project                           | client's project                           |
| Cloudflare R2 (photos, PDFs, backups) | 0 $ under 10 GB, then 0.015 $ per GB    | client's Cloudflare account (M16)             | same                                       |
| Bunny Stream (videos)                 | from 1 $ a month, prepaid balance       | developer's trial                             | new library in the client's account        |
| GitHub repository, CI, images         | 0 $ while the repository is public      | developer's personal account                  | client's organisation                      |
| Telegram bot and order group          | free                                    | developer                                     | client                                     |
| Finik (online payment)                | commission per payment, no card to link | **already the client's**                      | new key pair when the developer leaves     |
| Admin owner account                   | free                                    | developer's login                             | client's login                             |
| Umami statistics                      | free (on the same server)               | developer's login                             | client's login                             |

## 4. Steps

Order: backup → GitHub → Telegram → Bunny → Hetzner → Cloudflare → secrets. Cloudflare goes last because way B has a
short window without protection. Start the Hetzner account (4.3) on day one: verification can take days.

Before anything: `gh workflow run ops.yml -f task=backup-db`, then `backup-buckets`, then `restore-drill`. Continue only
when all three are green. While the repository is public its Actions logs are public too, and `restore-drill` prints how
many rows each table has (orders included): run it over SSH instead if that should stay private.

### 4.1 GitHub

A personal repository gives collaborators write access at most, so full access means moving it to an organisation.

1. Developer: create a free **organisation** (for example `bom-beauty-kg`) and invite the client's email as **Owner**.
   Client: accept the invitation with a GitHub account of their own, two-factor on. The developer stays a second owner
   while on support, so a lost phone does not lock the shop out.
2. Developer: repository → Settings → Danger Zone → **Transfer ownership** → the organisation.
   Old links redirect. Never create another repository with the old name in the old account: it deletes the redirects.
3. Check what moved: Settings → Secrets and variables → Actions must still show the secrets `DEPLOY_SSH_KEY`,
   `DEPLOY_KNOWN_HOSTS` and the 7 variables of DEPLOY §2.6, and Environments must show `production`. GitHub promises
   this for secrets only, so add whatever is missing.
4. On the server set `GHCR_OWNER=<organisation, lowercase>` in `/opt/bom/.env`. Container images do **not** move with a
   repository; they are built again under the new owner. Until the line is changed, Deploy stops with a clear message
   and the old release keeps running.
5. Run **Deploy** by hand. Then in each of the four new packages (`bom-api`, `bom-web`, `bom-admin`, `bom-backup`):
   Package settings → visibility **Public** (new packages start private, and private ones count against storage).
   Rollback to a commit from before the move is a Deploy run with that commit's SHA, not `IMAGE_TAG` on the server.
6. Protect the project (all off today; free for a public repository in a free organisation):
   - Rulesets → `main`: pull request required, status check `check` required, force pushes and deletion blocked.
   - Environments → `production`: deployment branch `main`, a required reviewer if deploys should wait for approval.
   - Advanced Security: Dependabot alerts and security updates, secret scanning, push protection.
   - Organisation → Authentication security: require two-factor for everyone.
7. When the support ends: the client removes the developer from the owners. GitHub also adds the old owner of the
   repository as a collaborator by itself, so that entry goes too.
8. Developer: `git remote set-url origin https://github.com/<organisation>/bom-beauty.git`; update the badge links at
   the top of `README.md`. After a week without problems delete the four old packages, and the unused
   `GHCR_READ_TOKEN` secret with the token behind it.

**Card:** none needed while the repository is public. Public means anyone can read the code and these documents; there
are no secrets in them. Actions logs are public as well (see the note at the start of this section). Going private needs the Team plan to keep branch protection and the production approval, and the
card then goes into the organisation → Settings → Billing and licensing → Payment information.

### 4.2 Cloudflare and the domain

**Way A: the account holds only Bom Beauty.** No downtime, nothing is rebuilt.

1. Developer: Manage account → Members → Invite → the client's email, role **Super Administrator - All Privileges**.
2. Client: accept, turn two-factor on, Billing → Payment methods → add the client's card. The account takes at most two
   methods; remove the developer's card only after the new one works, because an account with paid services must always
   have one.
3. Check: Domain Registration → Manage → **auto-renew on**, registrant email is the client's and verified.
4. The developer stays **Administrator** (no members, no billing) while on support; the client can remove them.

**Way C (fewest steps for the client): the account holds other projects.** The developer creates a second account
for the shop (account switcher → Create Account), moves the domain and the zone into it as in way B steps 2 to 5 (both
sides are the developer's, so nobody waits for the client), then invites the client as **Super Administrator**. The
client accepts from the email, signs in (Google works) and adds the card under Billing before the renewal on 18 October.
Done on 2026-12-02. Lesson: the registry switches to the new zone's nameservers the moment the move is accepted, while
the new zone is still pending, so public resolvers hand out the server's own address and every visitor is refused until
Cloudflare activates the zone. Press «Check nameservers now» right after accepting; it took 61 seconds here, about
3 minutes of downtime in all. Do it at night.

**Way B: the account holds other projects.** The domain and the zone move to a new account.

1. Client: create a Cloudflare account, two-factor, card, add `bom-beauty.com` as a site (free plan).
2. Developer: export the DNS records (DNS → Import and Export) and import them into the new zone, all **proxied**; turn
   DNSSEC off and release any zone hold; repeat DEPLOY §2.1 steps 3 to 7 in the new account.
3. Pick a quiet hour, away from the nightly backup at 03:30. While the new zone is pending, Cloudflare does not proxy
   it, and the server's firewall admits only Cloudflare, so the site can be unreachable until the zone is active.
4. Developer: Domain Registration → Manage → Configuration → move to another account, with the client's account id.
   Client: accept within **5 days**. Only the registration moves; afterwards it is locked for 30 days.
5. When the zone is Active: create a new Origin CA certificate, put it in `/opt/bom/certs`, restart Caddy, check all
   six hosts, only then revoke the old one. If Turnstile is used, create a new widget.

Afterwards, both ways: delete the API token `bom-beauty-deploy` from the developer's profile.

### 4.3 Hetzner

Hetzner has no documented way to change the owner of a project, and the owner is the one invoiced. Servers and primary
IPs can move to a project of another account; firewalls must be created again. Since M16 (2026-12) the files are in
Cloudflare R2 in the client's Cloudflare account, so only the server moves; the old Hetzner buckets were deleted on
2026-12-04 after a last check that R2 holds every file.

1. Client: account at `accounts.hetzner.com` (currency EUR or USD cannot be changed later), verification, two-factor,
   card. Visa, Mastercard, Amex are charged automatically; PayPal is paid by hand each time. Cards behind Apple Pay
   or similar are not accepted. Create a project `Bom Beauty` and invite the developer as **Admin**.
2. **Server**: take a snapshot and note the IPv4. Developer: server → three dots → **Transfer to project** → the client's
   project; move the primary IPs if they stayed behind. Create the firewall `bom-web` again (DEPLOY §2.2 step 2) and
   attach it at once. Check that the IPv4 is the same and the site, admin and API answer. With the same IP nothing
   changes in Cloudflare or GitHub. Hetzner may refuse a move from a busy location; try again the next day.
   Hetzner does not say whether the server stays on during the move: do it in the quiet hour.
3. Client: server backups on if the budget allows; the developer becomes **Member** or **Restricted**.
4. Developer: delete the API token of the old project.

Late payment: the invoice is due within ten days, then reminders, then the server may be locked, for new customers at an
early stage. Data is not guaranteed to survive a termination, so the card must stay valid.

### 4.4 Bunny

On 2026-12-01 none of the 306 products and 32 programs on the site had a video, nor did the home and wholesale pages, so nothing has to be moved.

Bunny has no email invitations: a team member is created with a password the account owner sets, so the client opens
an account of her own (Google works) and invites nobody until she has recharged it.

1. Client: account at `bunny.net`, two-factor, card, first top-up (from 10 $), **auto-recharge on**. Prepaid and virtual
   cards are refused.
2. New Stream library with the settings of DEPLOY §2.4 (MP4 fallback 720p, webhook). `BUNNY_LIBRARY_ID`, `BUNNY_API_KEY`,
   `BUNNY_CDN_HOST` into `/opt/bom/.env`, `docker compose -f docker-compose.prod.yml up -d`, upload a test video.
3. Client: invite the developer with the **Manage zones** permission only. The developer closes the trial.

If the balance goes negative, services are switched off within about 4 days; after 60 days off **videos are deleted**.
There is a minimum of 1 $ a month while a library exists.

### 4.5 Telegram

1. Developer: two-step verification on for at least 7 days, logged in on the device for more than a day.
2. Client: write `/start` to the bot. Developer: @BotFather → `/mybots` → the bot → **Transfer Ownership** (cannot be
   undone by the developer).
3. Group: make the client an admin, then group → edit → Administrators → the client → **Transfer ownership**.
4. Client: @BotFather → `/token` or `/revoke`, the new token goes into `/opt/bom/.env` (`TELEGRAM_BOT_TOKEN`), `up -d`.
   Set `BACKUP_ALERT_CHAT_ID` to the group. Check: admin → Настройки → Уведомления → «Проверить уведомления».

### 4.6 Finik

The cabinet, the account and the money already belong to the client; no card is linked and Finik keeps its commission
from each payment. Only the signing key passed through the developer's hands. When the developer leaves:

1. Make a new key pair (DEPLOY §2.4), in the cabinet create a new API key with the new public key.
2. Put `FINIK_API_KEY` and `FINIK_PRIVATE_KEY_BASE64` into `.env`, `up -d`, run the 1 сом check in Настройки → Оплата.
3. Delete the old API key in the cabinet and the developer's local `finik/` folder.

### 4.7 Admin and statistics

1. Admin → Настройки → Пользователи: the client's account with the role **owner** and a one-time password passed through
   the vault, changed at the first login. Do not use the Ops task `create-admin` for it while the repository is public:
   the log hides the password but shows the email to anyone.
2. The client invites staff as **manager** (no users, notifications, audit or export).
3. Umami (`stats.bom-beauty.com`): the client's own user, the old `admin` password changed.
4. The developer's admin account is disabled («Отключить») or made manager in §8.

### 4.8 Other

Uptime monitor: to the client's email and Telegram. Search Console and Yandex Webmaster: properties on the client's
Google and Yandex accounts (the site has no verification code set yet). Sentry, only if a DSN is set: the client's
organisation.

## 5. Access after the handover

| Person                | GitHub           | Cloudflare          | Hetzner       | Server SSH      | Admin   |
| --------------------- | ---------------- | ------------------- | ------------- | --------------- | ------- |
| Client                | org owner        | Super Administrator | project owner | no, or own key  | owner   |
| Second trusted person | org owner        | Super Administrator | Admin         | no              | no      |
| Developer, on support | Write / Maintain | Administrator       | Member        | own key         | manager |
| GitHub Actions        | -                | -                   | -             | deploy-only key | -       |

Server keys: every person and GitHub Actions has a **separate** key in `~deploy/.ssh/authorized_keys`. Today one key
serves both the developer's laptop and Actions. Make a new pair for Actions, add it, replace the secret
`DEPLOY_SSH_KEY`, run Deploy, only then remove the old line. `deploy` is in the `docker` group, which equals root: give
it to nobody who does not need it.

## 6. Secrets

| Secret                                                                      | Where it lives            | Rotate                                                                                             |
| --------------------------------------------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------- |
| `SESSION_SECRET`, `REVALIDATE_SECRET`, `IP_HASH_SALT`                       | `.env`                    | when the developer leaves (`SESSION_SECRET` logs everyone out; a new salt only resets IP matching) |
| `POSTGRES_PASSWORD`, `UMAMI_DB_PASSWORD`, `UMAMI_APP_SECRET`                | `.env`                    | with the password inside Postgres changed at the same time                                         |
| S3 and backup keys                                                          | `.env`                    | new at 4.3                                                                                         |
| `BUNNY_API_KEY`, `TELEGRAM_BOT_TOKEN`                                       | `.env`                    | new at 4.4, 4.5                                                                                    |
| `FINIK_API_KEY`, `FINIK_PRIVATE_KEY_BASE64`                                 | `.env`                    | 4.6                                                                                                |
| `DEPLOY_SSH_KEY`                                                            | GitHub, `authorized_keys` | §5                                                                                                 |
| Origin CA certificate and key                                               | `/opt/bom/certs`          | 4.2 way B, else at the next change                                                                 |
| Provider API tokens made for the first deploy (Hetzner, Cloudflare, GitHub) | developer's machine       | revoke after §7; the GHCR token only after a green Deploy without it                               |

On the developer's machine: move what the client needs into the vault, then delete `bom-deploy-secrets.log`, the `finik/`
folder, the production values in the local `.env`, and any database dump.

## 7. Acceptance

- [ ] Backups and restore drill green before and after (4)
- [ ] Repository in the client's organisation, Deploy green, `main` protected, alerts on
- [ ] Domain: auto-renew on, registrant email verified, client's card on file
- [ ] Hetzner: server, IP and firewall in the client's project, client's card, first invoice paid; old buckets deleted (done 2026-12-04)
- [ ] Bunny: client's library, auto-recharge on, a video plays
- [ ] Telegram: client owns the bot and the group, a test order arrives
- [ ] Finik: 1 сом check green, money reached the client's account
- [ ] Client signs in to the admin, Umami, GitHub, Cloudflare, Hetzner, Bunny alone, with two-factor
- [ ] Test order by WhatsApp and online, photo upload, price change appears on the site
- [ ] Client has the vault, the recovery codes and `OWNER-GUIDE.md`
- [ ] Handover record signed: list of accounts, date, rights to the code, support terms

## 8. The developer leaves

Only after §7: rotate §6, remove the developer from GitHub, Cloudflare, Hetzner, Bunny, the Telegram group, the admin and
`authorized_keys`, revoke the developer's tokens, delete local copies of production data, run Deploy and a test order once
more. From then on the client can do every step of `CONTRIBUTING.md` with any other developer.

## 9. If a step goes wrong

| Step             | Way back                                                                                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub transfer  | transfer back from the organisation, restore `GHCR_OWNER`; the running site never stops                                                                                                     |
| R2 switch (M16)  | no quick way back since the Hetzner buckets were deleted: new buckets anywhere S3-compatible, `rclone copy -M` from R2, then the same switch in reverse (`.env`, `UPLOAD_ORIGIN`, `media.`) |
| Server move      | move it back the same way; or a new server from `infra/cloud-init.yml` and `infra/scripts/restore.md`                                                                                       |
| Cloudflare way A | the developer is still a member until §8                                                                                                                                                    |
| Cloudflare way B | before the client accepts, cancel the request; after that the registration is locked for 30 days                                                                                            |
| New token or key | put the previous value back (do not revoke it until the check is green)                                                                                                                     |

## Sources

Checked on 2026-12-01; providers change their rules, so look again on the day.
[GitHub transfer](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository),
[GitHub packages](https://docs.github.com/en/packages/learn-github-packages/about-permissions-for-github-packages),
[GitHub plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans),
[Cloudflare inter-account move](https://developers.cloudflare.com/registrar/account-options/inter-account-transfer/),
[Cloudflare roles](https://developers.cloudflare.com/fundamentals/manage-members/roles/),
[Cloudflare billing](https://developers.cloudflare.com/billing/get-started/update-billing-info/),
[Hetzner moves](https://docs.hetzner.com/general/billing-and-account-management/product-migration),
[Hetzner buckets](https://docs.hetzner.com/storage/object-storage/faq/buckets-objects),
[Hetzner payments](https://docs.hetzner.com/general/billing-and-account-management/billing-at-hetzner/payment-overview),
[Bunny balance](https://bunny.net/docs/billing/negative-balance.md),
[Telegram bots](https://core.telegram.org/bots/features). Not confirmed by an official page: the 7-day rule for Telegram
(third-party guides), Hetzner identity checks and whether a server stays on during a move.
