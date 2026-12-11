# Launch checklist: newmanplasticsurgery.com (Redesign v1)

Status: DRAFT for review. Tick each box as you go and write the date and initials beside it.

**Decisions (8 Dec 2026):** client creates and pays for their own Render account. Code stays in the developer's GitHub. Email and all other GoDaddy settings stay as they are. Official address is `newmanplasticsurgery.com` (no www). Target launch **Fri 11 Dec** (early morning, in person with the client), fallback Tue 15 Dec. See `docs/MIGRATION-PLAN-GODADDY.md` for the day-by-day schedule and the Thursday 5 pm go/no-go list.

**Built since the first draft:** the redirect map (`docs/REDIRECT-MAP.csv`), 301 redirects that keep `gclid` and `utm_*`, `robots.txt`, `sitemap.xml`, the indexing switch, and `www` to apex.

## 0a. Open launch blockers (11 Dec)

- [ ] **Set up Render for the client** (`docs/RENDER-SETUP-CLIENT.md`).
- [ ] **Set up Resend** (`docs/RESEND-SETUP.md`), at least the fast path.
- [ ] Merge the launch branch to `main`.

## 0. What we know about the current site

Checked from outside on 3 Dec 2026:

- The site is WordPress 6.1.17 with the Avada theme, Slider Revolution and LayerSlider, and All in One SEO.
- Visitors do not reach the real server directly. Every request goes through **Sucuri** (response header `Server: Sucuri/Cloudproxy`, IP 192.124.249.x). Sucuri is GoDaddy's website firewall.
- **Not confirmed:** whether GoDaddy is the registrar, the DNS host or the web host. Sucuri hides the real server, and name server and registrar lookups were blocked from our workspace. Step 1 settles this in about ten minutes by logging in.

## 1. Confirm who hosts what (do this first)

Ask the client for the GoDaddy login (or have them add you as a delegate under Account Settings > Delegate Access, which avoids sharing their password). Then write down the answers:

- [ ] **Registrar** (where the domain is renewed): GoDaddy? ______  Renewal date: ______  Auto-renew on? ______
- [ ] **Name servers** (My Products > Domain > DNS > Nameservers): GoDaddy, Sucuri, Cloudflare, other? ______
- [ ] **Web hosting plan** (My Products > Web Hosting): plan type and renewal date ______
- [ ] **Email**: where does info@ / staff email live (GoDaddy email, Microsoft 365, Google Workspace)? ______. *This decides which DNS records must never be touched.*
- [ ] **Sucuri**: is there a Sucuri account, and who is its login? ______
- [ ] Who else has logins (web designer, marketing agency)? Ask them before we change anything. ______

## 2. Back up the old site (so it can always be brought back)

Do this even if we never expect to need it.

- [ ] Full backup of the WordPress files and database (GoDaddy cPanel > Backup, or the Backup plugin). Keep one copy **outside GoDaddy** (client's Google Drive). ______
- [ ] Download the media library (wp-content/uploads). ______
- [ ] Screenshot every page of the old site (desktop and phone) for comparison.
- [ ] Export the old site's list of every URL (the sitemap at /sitemap.xml, plus Google Search Console > Pages). Save as `old-urls.csv`. ______
- [ ] Export any contact form entries and email addresses collected.
- [ ] Copy the old site's **tracking and verification codes**: Google Analytics ID, Google Search Console verification, Meta pixel, call tracking numbers. ______

## 3. The deployment decision (important)

The new site is not just static pages. It has an Admin, saved edits, photo uploads and a contact form, and that part is a small Node program. **GoDaddy shared or WordPress hosting cannot run it.** Two ways forward:

| | A. Keep the new site on Render, point the domain at it (recommended) | B. Put static files on GoDaddy hosting |
|---|---|---|
| Admin and Publish | Works | Does not work (it needs the server) |
| Contact form | Works, with spam protection | Needs a separate form service |
| Old site | Stays on GoDaddy, untouched | Would be overwritten |
| Rollback | Change DNS back (minutes) | Restore backup (slow) |
| Cost | Render Starter plan and disk (already running) | No extra cost, but gives up the Admin |

Option A also gives the "disconnect, don't delete" behaviour you asked for: **only the DNS records change. The old WordPress site, its hosting plan and its files stay exactly where they are**, simply no longer receiving visitors.

- [ ] Decision made: ______ (A recommended)
- [ ] Client understands GoDaddy stays as the domain registrar and (if used) the email host.

## 4. Before launch day: prepare the new site

Content and sign-off:
- [ ] Dr. Newman has read and approved every page's text (all text is still draft).
- [ ] Phone, address, hours, and insurance and financing statements verified.
- [ ] Before/after photos: confirm patient permission for each case. Breast photos stay behind the 18+ gate.
- [ ] Chad Pitt video testimonial permission confirmed.
- [ ] Publication names for the Media page added. Brilliant Connections store link and free-shipping claim verified. Skin care product descriptions completed.
- [ ] Better staff and doctor photos swapped in (current staff photos are small).
- [ ] Walk the guide at `/review/` end to end on a phone and a laptop. Open every page and every link.

Settings that must change from preview to real:
- [ ] `SITE_URL` set to `https://newmanplasticsurgery.com` (canonical links, share cards, sitemap).
- [ ] Preview password gate **turned off** (remove `PREVIEW_PASSWORD`) so visitors and Google can see the site.
- [ ] Search engines allowed. The site is indexable only when `SITE_URL` is set **and** `PREVIEW_PASSWORD` is empty. Confirm `/robots.txt` allows crawling and `/sitemap.xml` lists about 53 pages.
- [ ] Admin password changed from the preview one and stored in a password manager. Emailed sign-in code added (planned).
- [ ] Contact form: recipient address chosen, Resend (email) key added, Turnstile (spam check) keys added, a real test message received. ______
- [ ] Email deliverability records added for the form's sender (SPF, DKIM, DMARC), in a way that does not break the existing email (see step 1).
- [ ] Share-card images regenerated for the final text.
- [ ] Page edits baked into the HTML (so Google sees edited text without running scripts). *To build before launch.*

Redirects (protects Google ranking, the most common thing to get wrong):
- [x] Redirect map built: 337 old URLs in `docs/REDIRECT-MAP.csv` (292 exact, 19 hub, 16 close, 9 gap). Server support done.
- [ ] Review the 16 "close" and 9 "gap" rows with the client (after launch is fine). Decide which need a real page (skin cancer reconstruction, facial implants, acne, dermaplaning).
- [ ] Compare against `old-urls.csv` from Search Console and Analytics: any old URL with traffic that is not in the map gets added.
- [ ] Test 20+ old URLs on the live domain after launch (with `?gclid=test` on a few).

Ads and analytics:
- [ ] Google Analytics (GA4) measurement ID, Google Ads tag, Meta pixel and call-tracking script installed on the new site. *Not done: the new site has none yet.*
- [ ] Old conversions listed and rebuilt as events (form submit, click-to-call). Tested.
- [ ] Every ad final URL exported and matched with `REDIRECT-MAP.csv`. Updated to the new pages after launch.
- [x] Privacy & terms page built at `/privacy/`, linked in the footer, menu and form. The practice reads the "What this website collects" section and confirms it. Recheck after the Google tags go in.
- [x] Preview wording removed from the footer and the contact form (they said "design preview" and "this form does not send anything yet").

Domain on Render:
- [ ] Client has a Render account with billing; developer invited; service created from the Blueprint; Admin data exported and imported.
- [ ] Add `newmanplasticsurgery.com` and `www.newmanplasticsurgery.com` as custom domains in the **client's** Render dashboard. Render shows the exact DNS records to create. Leave this page open. Do not change DNS yet.
- [x] Official address decided: `newmanplasticsurgery.com`. The server redirects `www` to it automatically once live.
- [ ] `render.yaml` and the redirect work merged to `main` (Render deploys `main`).

Reliability:
- [ ] Render plan confirmed to stay always-on (no sleeping). Disk attached. Backups: Admin > Settings > Download backup weekly (it includes uploaded photos), saved to Google Drive. Restore tested 11 Dec (Admin > Settings > Restore from file).
- [ ] Uptime monitor set up (free tools such as UptimeRobot) that emails the team if the site is down.

## Old-site audit: what the old site has that the new one needs (checked 9 Dec 2026)

Checked all 383 pages of the mirror (`original/`) for legal notices, tracking, forms, documents and credentials.

**Legal and HIPAA**
- The old site has **no** HIPAA notice, Notice of Privacy Practices, accessibility statement or cookie banner. Its only legal text is the "Terms of Use & Privacy Policy" page, which is carried over unchanged onto `/privacy/`.
- The old site has **no web forms at all** (only site search, and no PDFs or patient documents). Patients phoned or emailed. The new consultation form is *new* data collection (name, email, phone, goals, saved procedures), sent through Render, Resend (email) and optionally Cloudflare Turnstile.
- [ ] Ask the practice: do they have a **Notice of Privacy Practices**? If yes, link it from `/privacy/` (the page already refers to it). If no, they need one for patients, regardless of the website.
- [ ] Ask the practice's privacy officer or counsel whether the form needs a **business associate agreement** with any of Render, Resend or Cloudflare. Reduce the exposure meanwhile: keep the "no private medical information" warning, and set Admin > Settings so the notification email leaves out the goals text.
- [ ] Optional after launch: an accessibility statement and an accessibility check.

**Tracking and ad accounts** (from the old home page; tags loaded through Google Tag Manager are not visible from outside)
- Google Tag Manager container **`GTM-NDDW9FB`** on every page. We cannot see its tags without access.
- Meta (Facebook) pixel **`910337659369383`**, hard-coded on the page.
- Two **Universal Analytics** IDs (`UA-21183065-2`, `UA-101627872-1`). Universal Analytics stopped collecting data in July 2023, so these do nothing. Check Google Analytics 4 is set up inside the GTM container.
- Two **`google-site-verification`** meta tags. If either proves Search Console (or Google Business Profile) ownership, it must stay on the new site, or verification breaks at cutover. Prefer a DNS TXT record, or add both tags to the new pages.
- Leftover share buttons (AddThis, ShareThis) and DoubleClick prefetch links. Not needed.
- [ ] Get **view access to the GTM container** and export its tag list. Simplest continuity: install the same GTM container (`GTM-NDDW9FB`) on the new site, then rebuild form-submit and click-to-call triggers.
- [ ] Confirm which Google account owns each verification tag.

**Contact details and profiles**
- [x] **Done (9 Dec).** The old contact page's details are now on the new site: `info@newmanplasticsurgery.com` and `billing@newmanplasticsurgery.com` (Location page, Insurance & financing, footer, privacy page), plus fax 407.481.9506 in the footer. Publishing the addresses was the client's decision; it makes them scrapable by spam bots (the form's spam protection no longer covers email sent straight to `info@`).
- [x] **Done (9 Dec).** Twitter (`@npsorlando`) and LinkedIn (company page) added to the footer, menu and home page social buttons, matching the old site's six links.

**Credentials**
- **Correction:** an earlier version of this audit said the new site did not state Dr. Newman's board certification. That was wrong: the Meet Dr. Newman page and the home page already say "board certified by the American Board of Plastic Surgery", and Dzi is listed as a board certified physician assistant.
- [x] **Done (9 Dec).** Added what was actually missing, using the old site's wording: "All clinical staff are board-certified in their fields, meaning they have undergone extensive training and rigorous testing to achieve this status." (Our team and Meet pages), and the home page title now reads "Board-Certified Plastic Surgeon Orlando, FL | Newman Plastic Surgery" as on the old site.

**Already known (no old-site equivalent)**
- Skin cancer reconstruction, facial implants, acne treatment and dermaplaning pages (see `docs/REDIRECT-MAP.csv`, "gap" rows).

## 5. Lower the risk window (2 days before)

- [ ] In GoDaddy DNS, **write down or screenshot every existing record** (A, CNAME, MX, TXT, anything). *This list is the rollback.* Save it in the project folder as `dns-before.txt`. ______
- [ ] Lower the TTL on the A and CNAME records to 600 seconds (10 min) so a change, or a rollback, spreads fast.
- [ ] Choose a quiet time (for example early morning Tuesday to Thursday, not a Friday or holiday) and tell the office.
- [ ] If the site is behind Sucuri: decide whether Sucuri stays in front of the new site. Simplest is to switch Sucuri off for this domain so it does not point at the old server (ask Sucuri/GoDaddy support; do not cancel the Sucuri plan yet).

## 6. Launch day (the cutover)

Change only the website records. Never touch MX, TXT, or other email records.

1. [ ] Final **Publish** in the Admin so the live data is current.
2. [ ] Last look at the preview site on phone and laptop.
3. [ ] In GoDaddy DNS: change the **A record for `@`** and the **CNAME for `www`** to the values Render gave you. Remove, rather than add beside, the old web records. (Two A records means half the visitors go to each site.)
4. [ ] Wait for Render to show the custom domain as verified and the HTTPS certificate issued (a few minutes up to an hour).
5. [ ] Open `https://newmanplasticsurgery.com` and `https://www.…` from a phone on mobile data (not Wi-Fi) as well as a laptop.

## 7. Verify right after launch (go through all of it)

- [ ] Home, every menu page, five procedure pages, Results, Reviews, Media, Our team, Your visit open correctly.
- [ ] Padlock shows (HTTPS valid), no browser warnings, no mixed content.
- [ ] The 18+ gate works on breast galleries. No before/after photos on the home page.
- [ ] Search finds procedures. Discover feed loads. Hearts / saved list works and carries into the consultation request.
- [ ] **Submit the contact form for real** and confirm the email arrives and the entry appears in the Inbox.
- [ ] Call-to-action phone links dial the right number on a phone.
- [ ] Old URL spot check: 20 of the old addresses (including pages with search traffic) land on the right new page.
- [ ] Admin sign-in works at the live address. A small edit publishes and shows.
- [ ] Email still works (send and receive on the practice's real addresses).
- [ ] Google Analytics receives hits. Search Console: add the domain, submit the new sitemap, use "URL inspection" on the home page.
- [ ] Google Business Profile, Healthgrades, ABPS and social profiles all point at the right address and phone.

## 8. First two weeks

- [ ] Check Search Console daily for crawl errors and 404s. Add redirects for any old URL that got missed.
- [ ] Keep TTL low for a few days, then restore it to the normal value.
- [ ] Keep the old GoDaddy hosting plan **paid and untouched for at least 60 to 90 days**. Put a calendar reminder for its renewal date so it does not lapse by accident.
- [ ] Keep the domain on auto-renew with a valid card on file. Losing the domain is the one thing that cannot be rolled back.
- [ ] Only after 90 quiet days: decide whether to cancel the old hosting. Take a final backup first. Cancelling the old plan is a separate decision from the launch.

## 9. Rollback (if anything goes wrong)

Takes minutes, because the old site was never touched.

1. [ ] Open `dns-before.txt` from step 5.
2. [ ] In GoDaddy DNS, put the old A and CNAME values back exactly as they were. Leave email records alone.
3. [ ] If Sucuri was switched off, switch it back on.
4. [ ] Wait the TTL (about 10 minutes), then confirm the old site loads.
5. [ ] Tell the office, note what went wrong, fix it on the Render address, and try again later.

## 10. Who does what

| Task | Owner |
|---|---|
| GoDaddy and Sucuri logins, delegate access | Client |
| Approve all text, photos, permissions | Dr. Newman |
| Redirect list, server settings, final build, verification | Developer |
| DNS change on launch day | Developer, with the client on the line |
| Calendar reminders for renewals | Client |

## Open questions for the client

1. Who is the registrar, and who is the DNS and web host? (Step 1.)
2. Where does the practice's email live?
3. Who runs the Sucuri firewall and the old site's updates, and is any agency involved?
4. Which email address should contact-form messages go to?
5. Is there a preferred launch date, and any days the office is closed?
