# The Himalayan Compass

A Next.js travel website for The Himalayan Compass, a Himachal Pradesh-focused
tour operator. It presents destinations and packages, lets visitors plan a
trip through a shared planner modal, and routes enquiries by email to the
operator. Content, images and prices are managed in Payload CMS, which runs
inside the same Next.js process and stores data in SQLite (Postgres is
supported as a configuration switch).

## Tech stack

- Next.js (App Router, server components)
- Payload CMS 3 (admin, content storage, media)
- SQLite by default, Postgres optional
- React
- TypeScript
- Tailwind CSS
- Zod (enquiry validation)
- Resend (transactional email)
- Vitest (unit tests)

## Requirements

- Node 24 (see `.nvmrc`)
- npm 11.9.0 (pinned via `packageManager` in `package.json`)

`.npmrc` sets `engine-strict=true`, so npm refuses to install on an
unsupported Node/npm version.

## Getting started

```bash
git clone <repository-url>
cd the-himalayan-compass
npm ci
cp .env.example .env.local   # then fill in the values, see below
mkdir -p data media
npm run payload migrate
npm run cms:seed
npm run dev
```

Open http://localhost:3000 to view the site. For local development set
`NEXT_PUBLIC_SITE_URL=http://localhost:3000` in `.env.local`; the admin only
accepts requests from that origin, so the login does not stick otherwise.

## Environment variables

`.env.example` lists the variables the app reads; copy it to `.env.local` and
fill in real values (`.env.local` is ignored by git via `.gitignore`).

| Variable | Purpose |
| --- | --- |
| `RESEND_API_KEY` | API key used to send enquiry emails through Resend. Without it (or the sender) no email is sent; enquiries are still stored. |
| `RESEND_FROM_EMAIL` | Verified sender address the enquiry emails are sent from. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key for the enquiry forms (see Enquiry pipeline). Inlined at build time, so rebuild after changing it. |
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile secret key; the CAPTCHA is on only when both Turnstile keys are set. |
| `TRIP_ENQUIRY_EMAIL` | Fallback recipient when the admin's notification settings have no addresses for a source (see Notifications). |
| `NEXT_PUBLIC_SITE_URL` | Public base URL used for metadata, sitemap, canonical links and the CMS origin checks (defaults to `https://thehimalayancompass.in`). Set it to the dev origin, e.g. `http://localhost:3000`, for local development. |
| `PAYLOAD_SECRET` | Required. Signing secret for CMS sessions, at least 32 random characters (`openssl rand -hex 32`). The server refuses to start without it. |
| `DATABASE_ADAPTER` | `sqlite` (default) or `postgres`. |
| `DATABASE_URL` | Required. `file:./data/cms.db` for SQLite, `postgres://user:password@host:5432/db` for Postgres. |
| `MEDIA_DIR` | Directory where uploaded images and videos are stored (default `media`, relative to the repository root). Use an absolute path outside the checkout in production. |
| `UPLOAD_TEMP_DIR` | Optional. Directory where request bodies with files are streamed while they are processed (default `thc-uploads` in the OS temp directory; created when missing). It needs room for a few 100 MB uploads. |
| `NEXT_DIST_DIR` | Set by `scripts/deploy.sh` to build into `.next-build` (default `.next`). Do not set it yourself (see Deployment). |
| `PAYLOAD_ADMIN_EMAIL` | Email of the first admin account, created only while there are no users. |
| `PAYLOAD_ADMIN_PASSWORD` | Password of the first admin account, at least 12 characters. Remove it from the environment once the account exists. |

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server (site and CMS). |
| `npm run build` | Build the production bundle. Reads the database, which must contain published content. |
| `npm start` | Serve the production build (run `npm run build` first). |
| `npm run lint` | Run ESLint with zero warnings allowed. |
| `npm run typecheck` | Run `tsc --noEmit`. |
| `npm test` | Run the Vitest suite. |
| `npm run images:optimize` | Re-optimize images in `public/images` (see Images below). |
| `npm run payload migrate` | Apply the committed database migrations (`src/cms/migrations/<adapter>/`). |
| `npm run payload migrate:create <name>` | Generate a migration after a collection or field change. |
| `npm run generate:types` | Regenerate `src/cms/payload-types.ts` from the CMS config. |
| `npm run generate:importmap` | Regenerate the admin import map after adding admin components. |
| `npm run cms:seed` | Fill empty collections with the bundled content and create the first admin (see Content management). |
| `npm run cms:seed -- --overwrite` | Reset every seeded item to the bundled content, reverting editor changes; asks for confirmation (`--yes` skips it). |
| `npm run cms:prune-enquiries` | Optional, not part of the retention policy: delete stored enquiries older than a number of months (24 if none is passed). Enquiries are otherwise kept and deleted on request (see Backups). |
| `npm run cms:set-password -- --email <addr>` | Set a user's password from `NEW_PASSWORD` (see "Recovering the admin account"). |
| `scripts/deploy.sh` | Install, migrate, seed, build and restart on the server (see Deployment). |

CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm run lint`,
`npm run typecheck`, `npm test`, then migrates and seeds a throwaway SQLite
database, fails if the CMS config needs a migration that is not committed
(`migrate:create --skip-empty` must create nothing), and runs
`npm run build` against it, on every push and pull request. The CI build only proves the code builds; it is not what gets
deployed. Dependabot (`.github/dependabot.yml`) opens weekly pull requests for
npm minor and patch updates (grouped) and GitHub Actions; major versions of
Next.js, React and Payload are ignored and need a planned manual upgrade.

## Project structure

Public routes live under `src/app/(frontend)` and the CMS routes under
`src/app/(payload)`; the CMS configuration is `src/payload.config.ts` plus
`src/cms` (collections, globals, access rules, migrations and the seed
content), and the site reads it through the typed data layer in
`src/lib/cms`. Components are in `src/components`, images in
`public/images`, and scripts in `scripts/`. See
[`docs/FOLDER_STRUCTURE.md`](docs/FOLDER_STRUCTURE.md) for the full layout
and a one-line purpose per directory.

## Content management

The admin interface is served by the site itself at a private admin URL
that the owner knows; it is deliberately not written in any documentation,
`robots.txt`, the sitemap or `llms.txt`, and its pages send `noindex`.

### Roles

- **Editors** create, edit, publish and delete packages, destinations,
  testimonials, gallery items, experiences, announcements, job openings
  and media, edit the pricing tables, and read stored enquiries.
- **Admins** can do everything editors can, and additionally manage user
  accounts, edit the site settings (phone, WhatsApp, email, social links,
  tagline), the legal settings (grievance officer, data contact email,
  effective date, deletion window, retention statement shown on `/privacy`
  and `/terms`), the notification settings (see Notifications) and the
  analytics settings (see Analytics and consent), and delete enquiries.
- New accounts are editors unless an admin chooses otherwise. Logins lock
  for 15 minutes after 5 failed attempts.
- Every user can change their own password in the admin; only admins can
  change anyone's email address or role, so an editor cannot promote
  themselves.

### First admin

There is no public sign-up screen. When the Users collection is empty, the
server (on start) and `npm run cms:seed` create the first admin from
`PAYLOAD_ADMIN_EMAIL` and `PAYLOAD_ADMIN_PASSWORD`; until both are set, the
admin shows a "not initialised" message. The values are never printed.
Once the account exists, remove the password from the environment and
change it in the admin.

### Recovering the admin account

If the admin password is lost (or the account is locked after failed
logins), set a new one from the server, where the database is reachable:

```bash
NEW_PASSWORD='a-new-password-of-12-or-more' npm run cms:set-password -- --email owner@example.com
```

The script reads `.env.local` like the seed, takes the password only from
the `NEW_PASSWORD` environment variable (never as an argument, so it stays
out of the process list), refuses passwords shorter than 12 characters,
clears any login lockout and prints only `Password updated for <email>`.
It works for any user, not just admins. Prefix the command with a space or
clear the shell history afterwards so the password is not kept there.

### What is editable and what is code

- Editable in the CMS: package content, itineraries, prices (base price per
  adult, per-vehicle rates and optional per-package stay and meal
  options), destinations (including whether a destination uses its
  dedicated layout or the shared one), testimonials, gallery images and
  videos, experiences (text and icon name), the default stay, meal and vehicle
  pricing tables, site contact details, and all images.
- Stay and meal options are priced in rupees per booking per night (added
  once, regardless of the number of adults): a quote adds the option's
  delta per night times the package's nights (the `N` in its
  duration, so 6 for "6N / 7D"), rounded to the rupee. The pricing
  settings hold the site-wide defaults. A package can list its own stay or
  meal options; a filled-in list replaces the default list for that
  package entirely (rows are not merged by label), and an empty list uses
  the defaults. Vehicle upgrades, GST and the child rule always come from
  the pricing settings.
- Code: page layouts, the dedicated Manali, Shimla and Spiti destination
  pages, the experience icon set, the price calculation
  rules and the enquiry forms.
- Packages and destinations have drafts; only published versions appear on
  the site. Publishing revalidates the affected pages, so changes show up
  without a rebuild. Enquiries submitted on the site are stored under
  Leads as well as emailed.
- A gallery item is an image or a video (set by its **Kind**). A video
  item needs an MP4 or WebM video (up to 100 MB) and a poster image, shown
  as the thumbnail and before the video plays; it appears in the video
  section of the gallery page, which is shown only when at least one video
  item exists. Videos are stored as uploaded: they are not compressed or
  resized, so export them at web size (for example 1080p H.264 MP4) before
  uploading. Image fields elsewhere offer only images.
- An image that a package, destination (cover or gallery), gallery item or
  experience still uses (or a video or poster that a gallery item uses)
  cannot be deleted; the admin names up to five of
  the documents that use it. Replace the image there first. Drafts count
  too.
- Replacing or editing an image revalidates every page, since an image can
  appear anywhere on the site.

### Announcements

An announcement is a poster that pops up on the home page. It is
deliberately generic: an offer, a hiring notice or anything else is a
poster image, an optional link and a start and end time.

- In the admin, open **Announcements**, add one, choose the poster from
  the media library and set **Starts at** and **Ends at** (in your own
  local time). The poster is the whole message, so put the text in the
  image and describe it in the image's alt text.
- **Link** is optional: a page on this site such as `/careers` or
  `/packages`, or a full `https://` address. With a link the whole poster
  is clickable (other websites open in a new tab).
- Only one announcement can be live at a time. Saving is refused when the
  dates overlap another enabled announcement, and the message names it;
  one may start at the moment another ends. Switch **Enabled** off to
  stop an announcement without deleting it.
- It starts and stops on its dates with no further action. The home page
  asks the server (`GET /api/current-announcement`) shortly after it
  loads, so the server's clock decides and upcoming posters are not
  visible to the public before their start.
- A visitor sees the same announcement at most once a day: showing it
  sets a one-day cookie (`thc-announcement-seen`). Editing the
  announcement, or a new one going live, shows it again. On a first visit
  the popup waits until the cookie banner has been answered.
- The popup appears on the home page only.
- Limits worth knowing: the announcement itself (dates, link, name) is
  private until it is live, but its poster is an ordinary media library
  image, and the media library is publicly listable, so do not upload a
  poster that must stay secret before its start. The overlap check runs
  per save; if a bulk edit ever leaves two enabled announcements
  overlapping, the site shows the one that started last.

### Careers

- **Job openings** in the admin feed the public `/careers` page (linked
  from the footer). Each has a title, location, type, description (leave
  a blank line between paragraphs) and an optional last day to apply.
- There is no application form and nothing about applicants is stored:
  each job has **Apply by email** and **Apply on WhatsApp** buttons that
  use the email and WhatsApp number from Site settings, pre-filled with
  the job title.
- A job disappears when it is switched off (**Open**), deleted, or the
  day after its last day to apply (India time). With no open jobs the
  page says so.

### Previewing drafts

Packages and destinations can be previewed on the real site before they
are published. In the admin, open a package or destination and turn on
**Live Preview** (the eye icon next to **Save Draft**): the page renders
beside the form, exactly as visitors will see it, with Mobile, Tablet and
Desktop sizes in the toolbar. Change a field and click **Save Draft**; the
preview reloads with the draft. The published page does not change until
you click **Publish changes**.

The preview lives under `/preview/packages/<slug>` and
`/preview/destinations/<slug>`. It is shown only to someone signed in to
the admin in the same browser; everyone else gets a 404. Preview pages
are never cached, never listed in the sitemap or `llms.txt`, are
disallowed in `robots.txt` and are sent with
`X-Robots-Tag: noindex, nofollow`. A new document shows a preview once it
has a slug and has been saved. Open the admin on the same origin as
`NEXT_PUBLIC_SITE_URL` (same host, scheme and port, no `www.` variant).
From any other origin the preview does not work at all: the site sends
`X-Frame-Options: SAMEORIGIN`, so the browser blocks the frame, and the
admin login cookie belongs to the admin's host, so the preview page
answers 404.

### Branding

The admin carries the site's brand: the full logo on the login screen, the
icon logo in the navigation, the site favicon, and page titles ending in
`· The Himalayan Compass`; Payload's generated Open Graph images are off
and the site's own image is used instead.

- The name and tagline come from `src/config/site.ts`; the admin title,
  favicon and Open Graph settings are in `src/cms/config/admin.ts`.
- The logo components are `src/cms/admin/Logo.tsx` and
  `src/cms/admin/Icon.tsx` (images in `public/images/logo/`). After adding
  or renaming an admin component, run `npm run generate:importmap`.
- The colours (navy, gold, sand, for light and dark mode) are CSS
  variables in `src/app/(payload)/custom.scss`.

None of this is editable in the admin; change it in code and redeploy.

### Legal pages

The privacy policy (`/privacy`) and terms (`/terms`) are built from fixed
prose in `src/lib/legal-copy.ts` and the variable facts in the legal
settings, which only admins can change:

- **Grievance officer:** name and contact. Until it is filled in, the
  privacy page shows "Grievance officer details will be published here."
- **Data contact email:** where visitors send data and deletion requests.
  Left empty, the site email from the site settings is used.
- **Effective date** (required), **deletion window** in months (six by
  default) and the **retention statement**.

Saving the legal settings revalidates both pages. The seed fills only the
fields that are still empty and never the data contact email, so an
admin's edits are kept. Changing the prose itself is a code change.

### Notifications

The notification settings decide, separately for trip planner, contact
form and package enquiries, whether an email is sent and to whom.

- **Admins** can turn the email for a source on or off and list up to 10
  recipient addresses for it (each a valid address, no repeats). Editors
  can see the settings but not change them; visitors cannot read them.
- **Email off:** the enquiry is still stored under Enquiries and the
  visitor is told it was received; no email is sent. If storing it also
  fails, nothing was kept, so the visitor gets an error (HTTP 502) asking
  them to try again shortly.
- **No addresses listed:** the email goes to `TRIP_ENQUIRY_EMAIL` from the
  server environment, so an unconfigured screen never silently drops
  mail. If that is not set either (or the Resend settings are missing),
  the enquiry is stored, the visitor is told it was received and the
  server logs "no recipients configured" (or "mail is not configured").
  If storing it also fails, the visitor gets an error (HTTP 503) saying
  the enquiry service is being configured.
- **Email fails to send:** a stored enquiry still counts as received; if
  it was not stored either, the visitor gets an error (HTTP 502).
- Only the first 10 valid, distinct addresses are used, even if older
  saved data holds more. If the settings cannot be read, the email goes
  to `TRIP_ENQUIRY_EMAIL`.
- The Resend API key and sender address stay in the environment
  (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`); they are not editable in the
  admin.
- The seed turns email on for every source and leaves the lists empty;
  re-running it, even with `--overwrite`, never changes an admin's choices.

### Analytics and consent

The analytics settings hold a Google Analytics 4 measurement ID and a
Microsoft Clarity project ID. Both are empty by default, and while both
are empty the site loads no analytics and shows no banner.

- **Google Analytics 4:** in Google Analytics open Admin, then Data
  streams, pick (or create) the web stream for the site and copy the
  Measurement ID. It looks like `G-ABC123XYZ9`.
- **Microsoft Clarity:** in clarity.microsoft.com open the project for
  the site, then Settings, Overview, and copy the Project ID (lowercase
  letters and digits, for example `k2l9x8m7q1`).
- Only admins can change the IDs; each is checked on save and again when
  the site reads it, and an invalid stored ID is ignored.
- **The banner:** once an ID is set, visitors who have not chosen yet see
  a small banner at the bottom of the page, shortly after it loads, with
  the banner text, Accept and Decline buttons and a link to the privacy
  policy. Their choice is kept for a year in the browser (`localStorage`
  and a `thc-consent` cookie), so the banner does not return, not even
  briefly while a page loads.
- **Accept** loads the configured vendor scripts in the browser. **Decline**
  (or no choice) loads nothing; declining is remembered and the site works
  the same either way. The server-rendered pages never contain a vendor
  script; they are added on the client only after an accept.
- The privacy page names the configured vendors and lets a visitor change
  their choice. Switching from accept to decline reloads the page (and
  every other open tab that ran the scripts) so no vendor script keeps
  running, and removes the Google Analytics (`_ga*`, `_gid`, `_gat*`) and
  Clarity (`_clck`, `_clsk`) cookies the site can see; Clarity's `CLID`,
  `ANONCHK`, `MUID` and `SM` cookies belong to Clarity's own domain and
  cannot be cleared from this site.
- The site's report-only Content-Security-Policy (`src/config/headers.ts`)
  lists the Google and Clarity hosts the scripts use.
- The seed leaves both IDs empty and only fills in a missing banner text;
  `--overwrite` restores the banner text but keeps the IDs.

### Seeding

- `npm run cms:seed` is create-only: it fills collections and settings that
  are still empty with the bundled content from `src/cms/seed/` and the
  images in `public/images`, and skips anything already populated. It is
  safe to re-run and is part of every deploy.
- `npm run cms:seed -- --overwrite` resets every seeded item to the bundled
  content. **It reverts editor changes** to those items, so it prints a
  warning and asks you to type `overwrite` before it runs; use it only on a
  fresh or throwaway database, or to complete a seed that was interrupted.
  Without a terminal (CI, scripts) it refuses unless `--yes` is added:
  `npm run cms:seed -- --overwrite --yes`. It keeps the owner's analytics
  IDs, notification choices, data contact email and image upload settings.
  `scripts/deploy.sh` never passes `--overwrite`.

### Backups

Everything editors change lives in the database (`data/` for SQLite, i.e.
the file named in `DATABASE_URL`) and the media directory (`MEDIA_DIR`,
default `media/`). Neither is in git. Back up both together, for example
with a nightly copy to another machine; for SQLite, copy the database file
while the server is stopped so the copy is consistent. Stored enquiries
contain personal data. They are kept to maintain each visitor's enquiry
history, and deleted on request within the window set in the legal
settings (six months by default), as the privacy policy states.

## Enquiry pipeline

Two API routes collect enquiries: `POST /api/trip-enquiry` (sources `trip`
and `contact`) and `POST /api/package-enquiry`. Both share the pipeline in
`src/lib/enquiry/`:

1. Reject requests whose declared body exceeds 16 KB.
2. Check the request's `Origin`/`Referer` against the site URL (same-host
   requests are also allowed, for local/preview use).
3. Read and parse the JSON body, enforcing the same 16 KB cap on bytes
   actually received.
4. Answer honeypot submissions (a hidden `website` field) immediately,
   before they consume a rate-limit slot.
5. Check the Cloudflare Turnstile token (`src/lib/enquiry/captcha.ts`),
   when the CAPTCHA is enabled (see below). A failed check is answered 400.
6. Apply an in-memory rate limit of 5 requests per 10 minutes per IP
   (`src/lib/enquiry/rate-limit.ts`). The client IP is read from
   `x-forwarded-for`, then `x-real-ip`, then `cf-connecting-ip`; when none
   is present the limiter is skipped and a warning is logged.
7. Validate the payload with a Zod schema (`src/lib/enquiry/schema.ts`).
8. Recompute package pricing on the server (`src/lib/pricing.ts`), using
   the prices stored in the CMS and the package's own stay and meal
   options where it has them, rather than trusting a client-submitted
   total. A stay or meal label must be one the package offers.
9. Store the enquiry in the CMS (Leads) and send the notification email via
   Resend (`src/lib/enquiry/mail.ts`). A stored enquiry counts as success
   for the visitor even if the email fails; the failure is logged.

**CAPTCHA (Cloudflare Turnstile).** Off until both keys are set. To
enable it, add a widget in the Turnstile dashboard
(https://dash.cloudflare.com/?to=/:account/turnstile) for the site's
hostname, set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`
in the server environment, and rebuild (the site key is inlined into the
browser bundle). The three forms then show the widget and keep the submit
button disabled until it yields a token; if the widget cannot load (script
blocked, widget error, or no token or challenge within 15 seconds) they
say so and point to WhatsApp instead. The privacy policy names
Cloudflare. With either key missing there is no widget, no script and no
server check. The check fails open: when Cloudflare cannot be reached
(timeout after 5 seconds, error status, unreadable reply, or a
configuration error such as a wrong secret, which is also logged as
`captcha misconfigured: <codes>`) the enquiry is
accepted and `captcha unavailable; accepting enquiry` is logged, so an
outage never loses a real lead; only a token Cloudflare rejects, or a
missing one, is refused. The token is never stored or emailed.

## SEO, AEO and GEO

- `src/app/(frontend)/sitemap.ts` and `src/app/robots.ts` generate
  `sitemap.xml` and `robots.txt`; `robots.txt` explicitly allows common
  AI/answer-engine crawlers (GPTBot, ClaudeBot, PerplexityBot and others)
  alongside general search bots.
- `src/components/seo/JsonLd.tsx` and `src/lib/structured-data.ts` emit
  JSON-LD (organization and page-level structured data).
- `src/app/(frontend)/llms.txt/route.ts` and
  `src/app/(frontend)/llms-full.txt/route.ts` serve `/llms.txt` and
  `/llms-full.txt` for AI crawlers, built from helpers in `src/lib/llms.ts`.
- `src/app/opengraph-image.tsx` provides a default Open Graph image, used
  as a fallback on every page.
- `src/app/(frontend)/destinations/[slug]/page.tsx` and
  `src/app/(frontend)/packages/[slug]/page.tsx` use `generateStaticParams`
  to pre-render destination and package pages;
  `src/app/(frontend)/packages/page.tsx` reads search params and is
  rendered on demand rather than statically.

## Images

Images uploaded in the CMS are stored in `MEDIA_DIR` and served by the
CMS; they are not part of the build. Every JPEG, PNG, WebP or AVIF upload
is shrunk before it is stored, so a photo straight from a phone or camera
does not slow the site down:

- It is turned upright (using the orientation the camera recorded),
  scaled down to the maximum width if it is wider (never enlarged), and
  saved as WebP, so its file name ends in `.webp`.
- The card (800 px), hero (1920 px) and social-sharing (1200 × 630 px)
  sizes are then made from that file, also as WebP.
- A file that cannot be read as an image is refused with a message asking
  for a JPEG, PNG or WebP. Images over 10 MB are refused. MP4 and WebM
  videos (up to 100 MB) are accepted and stored unchanged; other file types
  are not accepted at all.
- If an image file is removed from `MEDIA_DIR` outside the admin, pages show
  a placeholder image instead of failing, and the build or server log names
  the missing file once.

Two settings under **Site settings → Uploaded images** control this
(admins only). They apply to new uploads; images already in the library
keep the size and quality they were uploaded with.

- **Image quality:** *Balanced* (the default) suits most photos. Choose
  *Sharp* if photos look soft, or *Small files* to make pages load faster
  at a slight cost in detail.
- **Maximum image width:** 2400 pixels by default, enough for full-screen
  photos; it can be set between 1200 and 4000.

The seed fills these only when they are empty and never overwrites them
(see Seeding).

The bundled images under `public/images` (about 13 MB total, WebP with capped
dimensions) are the seed source and the site's fixed artwork. Run
`npm run images:optimize` after adding or replacing images to re-encode
and resize them with `scripts/optimize-images.ts`. Size budget: hero
images (`packages/heroes/*` and `destinations/*-featured.webp`) should stay
at or under 260 KB and every other image at or under 200 KB. Enforce it with
`npm run images:optimize -- --max-kb 260 --heroes-only` and
`npm run images:optimize -- --max-kb 200`, which re-encode existing WebP files
in place (quality 80, 72, 65, then the `--quality-floor`, default 60) and never
enlarge a file or change its dimensions. At the default floor of 60 a few
wide hero images stay above 260 KB, and a handful of larger non-hero
destination and package photos stay slightly above 200 KB.

## Deployment

Production is one long-lived Node server (for example a VPS) behind a
reverse proxy that terminates HTTPS. The build reads the live database, so
it runs on the server itself.

**`scripts/deploy.sh` is the only supported way to deploy.** On the server:

1. Clone the repository and create `.env.local` from `.env.example` with
   real values. Point `DATABASE_URL` and `MEDIA_DIR` at locations outside
   the checkout (for example `file:/srv/thc/data/cms.db` and
   `/srv/thc/media`) so they survive a fresh clone and are easy to back up.
2. Back up `data/` (or wherever `DATABASE_URL` points) and the media
   directory, then run `scripts/deploy.sh` after every pull. It refuses to
   run unless `PAYLOAD_SECRET`, `DATABASE_URL` and `NEXT_PUBLIC_SITE_URL`
   are set (it reads `.env.local` first, executing it as shell, so keep it
   to plain `KEY=value` lines and writable only by the deploy user; it
   refuses to run when a value contains `$`, a backtick, or an unquoted `;`
   or `&`). It then
   runs `nvm use` when nvm is installed; for SQLite it creates the database
   directory and copies the current database to `<file>.bak-<timestamp>`
   (keeping the newest three); it creates `MEDIA_DIR` if it is missing;
   then it runs `npm ci`, `npm run payload migrate`, `npm run cms:seed`
   (fills only empty collections, creates the first admin only when there
   are no users), then builds into a fresh `.next-build` directory while
   the running site keeps serving from `.next`. Only when the build
   succeeds does it move `.next` to `.next-previous`, move `.next-build`
   to `.next`, and restart the server. If the build fails, the script
   exits with "build failed; the running site is untouched", `.next` is
   not changed and the server is not restarted. The restart follows the
   swap immediately; in that short gap the old process may serve pages
   with mismatched assets, so expect a brief disruption around the
   restart. The build cache in `.next/cache` does not carry over between
   deploys, so each build starts cold. After a build the script restores
   `tsconfig.json` and `AGENTS.md`, which Next rewrites, so the checkout
   stays clean for the next pull.

   To roll back to the previous build (kept in `.next-previous` until the
   next deploy), run `mv .next .next-failed && mv .next-previous .next`
   and restart the server with the same command the script uses
   (`systemctl --user restart thc` by default). This does not undo
   database migrations; restore the newest `<database>.bak-<timestamp>`
   copy as well if a migration must be reverted. If `package-lock.json`
   changed in the failed deploy, `npm ci` has already replaced
   `node_modules`: check out the previous commit and run `npm ci` before
   restarting, so the old build runs against the dependencies it was
   built with.
3. The restart command defaults to `systemctl --user restart thc`, i.e. a
   systemd user unit named `thc` that runs `npm start` in the checkout.
   For another process manager set `APP_RESTART_CMD`, for example
   `APP_RESTART_CMD="pm2 reload thc" scripts/deploy.sh`.

A minimal user unit, saved as `~/.config/systemd/user/thc.service` (adjust
the paths; `PATH` must contain the nvm Node version because systemd does
not load nvm):

```ini
[Unit]
Description=The Himalayan Compass

[Service]
WorkingDirectory=/srv/thc/app
EnvironmentFile=/srv/thc/app/.env.local
Environment=NODE_ENV=production
Environment=PATH=/home/deploy/.nvm/versions/node/v24.22.1/bin:/usr/bin:/bin
ExecStart=/home/deploy/.nvm/versions/node/v24.22.1/bin/npm start
Restart=on-failure

[Install]
WantedBy=default.target
```

Enable it with `systemctl --user enable --now thc`. A user unit stops when
that user logs out unless lingering is enabled once with
`loginctl enable-linger <user>`.

The reverse proxy **must set `X-Forwarded-For` to the real client
address**, overwriting any value the client sent. The rate limiter reads
`x-forwarded-for` before `x-real-ip`, so setting only `X-Real-IP` is not
enough: a client-forged `X-Forwarded-For` would pass through and defeat the
limiter. Without the header the client address is unknown and the rate limiter is
skipped entirely, so enquiries are unlimited; the proxy must set the
header for the limiter to work. For nginx:
`proxy_set_header X-Forwarded-For $remote_addr;`.

Allow large request bodies only on the media upload route. The admin
uploads images and videos (up to 100 MB) to `/api/media`, so that route
needs a body limit of a little over 100 MB; every other request is small,
so keep a low limit everywhere else. Payload reads a request body (to a
temp file) before it checks who is asking, so a high limit on every route
would let anyone make the server write up to 100 MB per request. For
nginx:

```nginx
client_max_body_size 2m;

location /api/media {
    client_max_body_size 101m;
    proxy_pass http://127.0.0.1:3000;
    # plus the same proxy_set_header lines as the main location
}
```

Uploads are streamed to `UPLOAD_TEMP_DIR` (default `thc-uploads` in the
OS temp directory) rather than held in memory. Payload deletes a media
upload's temp file when the request finishes; the server also removes
any temp file older than six hours every half hour, which covers bodies
sent to other endpoints. A temp file left behind by an interrupted upload can
stay for up to six hours.

Serve the site over HTTPS: in production the admin session cookie is `secure`.

CI must pass (`npm run lint`, `npm run typecheck`, `npm test`,
`npm run build`) before merging to the default branch.

## Switching to Postgres

Both database adapters are installed, so switching is configuration only.
The Postgres schema is built by nine migrations in
`src/cms/migrations/postgres/`. The first, `init`, was generated from the
configuration at the time and already contains every change the SQLite
history had added step by step until then (optional gallery captions, the
pricing fields, enquiries), because no Postgres database existed before
it; each later schema change has a Postgres migration of its own next to
its SQLite one.

1. Create an empty Postgres database (16 has been tested).
2. Set `DATABASE_ADAPTER=postgres` and
   `DATABASE_URL=postgres://user:password@host:5432/db` in `.env.local`.
3. Run `npm run payload migrate`.
4. Run `npm run cms:seed` once on the empty database (or simply run
   `scripts/deploy.sh`, which does both).
5. Media files are not stored in the database: keep the same `MEDIA_DIR`,
   or copy the media directory to the new location. A fresh seed uploads the
   bundled images again.

Existing SQLite content is **not** migrated automatically, and no
export/import tool is installed. After seeding, re-apply any edits made
since the original seed by hand in the admin (or keep the SQLite database
until they are re-entered). Future schema changes need a migration for
each adapter: run `npm run payload migrate:create <name>` once with each
`DATABASE_ADAPTER` against a database of that type.

## Known limitations

- The enquiry rate limiter is per server process and keeps its counters in
  memory (they reset on restart).
- The rate limiter trusts `x-forwarded-for`; the reverse proxy must set
  `X-Forwarded-For` to the real client address, overwriting any
  client-sent value (setting only `X-Real-IP` is not enough; see
  Deployment). On a bare `next start` without a proxy the header can be
  forged.
- Media files are publicly readable by URL, including images attached only
  to drafts that are not published yet (accepted by the owner).
- A failed build leaves the running site untouched (see Deployment), but
  the migrations and seed that run before the build are not reverted. To
  undo them, restore the newest `<database>.bak-<timestamp>` copy over the
  database file, `git checkout` the previous commit and run
  `scripts/deploy.sh` again.
- Experience icons are managed in code, not the CMS.
- Uploaded videos are stored and served as uploaded (no transcoding or
  compression), and the media upload route needs the larger proxy body
  limit described in Deployment.
- Visitors whose browser blocks Cloudflare cannot pass the CAPTCHA when it
  is enabled and are pointed to WhatsApp.
- Clarity's own-domain cookies cannot be cleared from the site on decline
  (see Analytics and consent).
- Media is stored on the server's disk, which suits a single server only.
- Moving from SQLite to Postgres does not copy existing content.
- The Content-Security-Policy header is sent as
  `Content-Security-Policy-Report-Only`, so it currently reports violations
  rather than blocking them.
- `/packages` renders on demand (it reads search params), unlike the
  statically generated destination and package detail pages.
- Four hero images (`destinations/destination-shimla.webp` and `packages/heroes/{dharamshala,kalpa,manali}.webp`) are still above 260 KB, and some non-hero photos slightly above 200 KB, at the quality floor of 60.
- There are no browser/E2E tests yet, only Vitest unit and integration
  tests.
