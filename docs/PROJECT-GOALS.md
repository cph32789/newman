# Newman Plastic Surgery — Website rebuild: project goals

These goals guide every page we build. When two goals pull in different
directions, **style and look-and-feel win** (goal 9).

## The goals

1. **Rebuild one page / section at a time.** Each page is designed, built,
   reviewed and approved before the next one starts. Home page first.
2. **Mobile first, stunning on desktop.** Every page is optimized for phones
   and looks stunning in a desktop browser. On a phone it should look and feel
   like a bespoke app (tab bar, slide-up sheets, thumb-friendly) — but we are
   **not** building a native app. **This applies to the whole site, always:**
   design the phone layout first, check every change on a phone-sized screen,
   and never let filters or controls push the content down (see `CLAUDE.md`).
3. **Every section of every page looks and feels the same.** One design
   system, a clean and concise experience. No section invents its own colors,
   type sizes, spacing or components (see `DESIGN-SYSTEM.md`).
4. **It must look like a $100k redesign and branding.** This is a very upscale
   plastic surgeon. The site is also our showcase and a launching pad for more
   client design work, so it has to look uber-professional.
5. **The admin experience is as good as the user experience.** The doctor and
   his wife will upload images and content themselves. It must be very easy to
   use and manage, with no code and no AI tools.
6. **Social is key.** Social posts link to website content, and website content
   links to social. This is considered in every page design (see "Social
   linking" below).
7. **Search is key.** Visitors can type "nose job", "breast augmentation" or any
   procedure or goal and get a very precise answer (see "Search" below).
8. **Middle-aged and peri/pre-menopausal women can "doom scroll" the site** and
   find ways to look and feel better (see "Discover feed" below).
9. **Style and look-and-feel rule all else.** Everything is elegant and
   beautiful.
10. **Images are never stretched, squished or force-filled.** Whenever an image
    is placed or replaced, the user sizes it for the space available (focus
    point, zoom, cover or whole image) and those settings are **saved** so the
    image displays exactly as they chose (see "Image rule" below).

11. **Stop bot spam.** The doctor and his wife must not be flooded with bot
    email. We use as many protections as possible, in layers (see
    `FORM-SECURITY.md`). The practice's email address is never published.

## Image rule (goal 10)

- Every image is drawn inside a frame at its true proportions. Distortion is
  not possible: the only fit modes are **cover** (crop) and **contain** (show
  the whole image).
- Each image slot stores its own saved fit: `fx`, `fy` (focus point, 0–100%),
  `zoom` (1–3), `fit` (cover/contain), and optional **phone** overrides.
- Admin shows the exact frame (desktop and phone) when an image is replaced,
  lets the user drag the focus point and set zoom, then saves it.
- Implemented in the rendering layer (`redesign-v1/data/images.js` + the
  `.fit` class). Admin's **Image Fit tool** writes the same settings.
- Automated check: a test confirms no `<img>` on the page renders with
  `object-fit: fill` at phone and desktop sizes.

## Search (goal 7)

- Understands everyday names ("nose job" → Nose surgery), goals ("droopy
  eyelids", "sweaty armpits"), topics ("menopause", "after kids") and typos
  ("rhinoplsty").
- Returns a short, precise list: **Best match** first, then **Also relevant**.
- Powered by the procedure catalog (`data/procedures.js`): every procedure has
  its alternate names and goal phrases, which Admin lets the team edit.
- Instagram-style: a **Search** button in the desktop header and a **Search** tab on phones open a dedicated search screen (not a box on the page) with **Recent**, **Suggested** and an **Explore** tile grid. Typing shows round-avatar results; recent searches are remembered and can be cleared. Also opens with the `/` key.

## Social linking (goal 6)

- **Website → social:** social buttons in the header area, footer and menu; a
  "Follow along" section; every procedure can show its related posts.
- **Social → website:** every procedure has its own shareable link
  (`#procedure/nose-surgery`), so a post can point to exactly that content.
  Share buttons on every card use the phone's native share sheet.
- **Linked content:** each social post is attached to a procedure, so the post
  and the page point to each other.
- Next: connect real feeds (Instagram, Facebook, YouTube, TikTok) and let
  Admin choose which procedure a post belongs to.

## Discover feed (goal 8) — recommendation

**Yes, build a feed.** A continuous, filterable "Discover" feed gives people a
relaxed, low-pressure way to browse everything — procedures, injectables,
rejuvenation, skin, surgical and non-surgical — the way they browse social.

- It sits on the home page and will also be its own page.
- Card types: procedure spotlights, short educational reads, goal-based guides
  ("Midlife refresh: where to begin"), patient voices and social posts.
- Filters: Face, Breast, Body, Skin & glow, Non-surgical, Surgical, Learn.
- **Save to "My list"** (heart) — saved ideas travel into the consultation
  request, turning browsing into a warm conversation starter.
- Always calm, never pushy, no medical promises; every card ends in a soft next
  step (learn more, save, share, begin a conversation).

## Spam protection (goal 11)

- Live now: no published email address, honeypot, time trap, human-activity
  check, link/junk filter, cooldown and hourly cap, and silent traps.
- Next: connect Turnstile and the form service (needs the practice's Cloudflare
  account and an email-handling decision, including HIPAA). Full plan in
  `docs/FORM-SECURITY.md`; starter code in `server/form-worker.js`.

## Procedures (one standard format)

Every procedure uses the same page format so the site stays cohesive and
before-and-after photos are managed once, in the Library. See
`PROCEDURE-PAGE.md`. Each procedure page has its own address and share card,
supporting goal 6.

## Working agreement

- One page at a time. We show it, collect feedback, then move on.
- Earlier concepts (1, 2, 3) remain online for comparison.
- All content on pages is sample/draft until approved by the client and (for
  anything medical) reviewed by Dr. Newman.

## Client preview server (Render)
`server/preview-server.js` (no dependencies) serves `redesign-v1/` behind a password and makes the
Admin real: edits save on the server as drafts, **Publish** shows them to visitors and rebuilds the
procedure pages, and the contact form lands in the Admin Inbox with server-side spam checks.
Environment: `PREVIEW_PASSWORD`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `DATA_DIR`, and optionally
`NOTIFY_TO` + `RESEND_API_KEY` (email), `TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET` (human check).
Run locally: `PREVIEW_PASSWORD=x node server/preview-server.js`.
Not on GitHub Pages: there the Admin stays a one-browser demo (sync.js and the server are absent).

## Team page and Team admin
`data/team.js` holds the staff (name, title, photo, focus point). Admin > **Team** adds, edits, reorders,
hides and deletes people and replaces photos (resized in the browser, stored on the server at `/uploads/`).
The two principals (Dr. Newman and Dzi Newman) are shown first and use the portrait slots in Pages & images.
`our-team/` and the "Our team" strip on Meet Dr. Newman are built from the saved edits when Publish runs.

## Reviews and Media
`data/reviews.js` (patient reviews; the ones marked "home" feed the Patient voices strip) and `data/media.js`
(magazine features + video library) are managed in Admin > **Reviews** and **Media** (`assets/js/admin-list.js`).
`reviews/` and `media/` are built when Publish runs. Videos are YouTube/Vimeo links (loaded only on play) or the
three small files in `assets/video/`. Publication names were not recorded on the old site: add them in Admin.

## Skin care and Special offers
`data/products.js` (brands + online-ordering box) and `data/offers.js` (offers with optional start/end dates) are managed in
Admin > **Skin care** and **Offers**. `assets/js/offers.js` shows an offer only between its dates, so an expired offer
disappears without a republish. Both pages can be switched off in Admin > Pages & images.

## Discover feed
`data/feed.js` (feed cards + social posts) is managed in Admin > **Discover**: add, edit, reorder, hide and delete cards (procedure,
insight, guide, patient voice, social post) and the Follow-along posts. Applied in the browser by `assets/js/overrides.js`, so it
needs no page rebuild. Cards with a missing procedure or post are skipped instead of breaking the home page.

## Page editor (Admin > Pages & images > Edit this page)
Any page can be edited visually: click wording to change it, change a button's words and address, replace pictures,
move sections up/down and hide them. Edits are stored per page in `nps.pageEdits` and applied in the visitor's browser by
`assets/js/pagekit.js` + `assets/js/pageedits.js` (injected by the preview server). An edit is found by
(section key, kind, number) and applied only while the original text still matches, so rebuilds do not break it.
Lists the site builds itself (feed, galleries, reviews) are skipped and have their own Admin screens.
Launch note: edits are applied in the browser. For search engines, bake them into the HTML when the page is built (same `pagekit` logic).
